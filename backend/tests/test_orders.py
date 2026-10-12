from app.models import Match, Order, Booking, TransportPartner, RFQ, AdminAudit
from sqlmodel import select


def trade(user_a,user_b,business,post,db):
    buyer=business(user_a,verified=True,type='buyer');seller=business(user_b,verified=True,type='supplier')
    demand=post(user_a,buyer,title='Local business demand',quantity='20 boxes')
    db.add(Match(rfq_id=demand.id,business_id=seller.id));db.commit()
    return buyer,seller,demand


def test_order_records_agreement_and_roles(as_user,user_a,user_b,user_c,business,post,db):
    buyer,seller,demand=trade(user_a,user_b,business,post,db)
    with as_user(user_a) as c:
        result=c.post('/api/orders',json={'rfq_id':demand.id,'business_id':seller.id,'agreed_amount':'123.40','agreed_quantity':'20 boxes','agreed_details':'Collection tomorrow'})
        assert result.status_code == 200;row=result.json();id=row['id']
        assert row['agreed_amount'] == '123.40' and row['permitted_actions'] == ['cancel']
        assert c.post(f'/api/orders/{id}/accept').status_code == 403
        assert c.post('/api/orders',json={'rfq_id':demand.id,'business_id':seller.id}).status_code == 409
    with as_user(user_b) as c:
        assert c.post(f'/api/orders/{id}/cancel').status_code == 403
        assert c.get(f'/api/orders/{id}').json()['permitted_actions'] == ['accept','decline']
        accepted=c.post(f'/api/orders/{id}/accept');assert accepted.status_code == 200 and accepted.json()['accepted_at']
        assert c.post(f'/api/orders/{id}/accept').status_code == 409
    with as_user(user_c) as c:
        assert c.get('/api/workspace/orders').json()['items'] == []
        assert c.get(f'/api/orders/{id}').status_code == 404
    seller.verification_state='unverified';db.add(seller);db.commit()
    with as_user(user_b) as c: assert c.get(f'/api/orders/{id}').status_code == 200


def test_decline_and_cancel_respect_transporter_acceptance(as_user,user_a,user_b,user_c,business,post,db):
    buyer,seller,demand=trade(user_a,user_b,business,post,db)
    order=Order(rfq_id=demand.id,buyer_id=buyer.id,supplier_id=seller.id,status='accepted')
    vehicle=TransportPartner(owner_id=user_c,name='Isolated driver',verified=True)
    db.add_all([order,vehicle]);db.commit();db.refresh(order);db.refresh(vehicle)
    booking=Booking(order_id=order.id,transport_partner_id=vehicle.id,status='accepted',requester_id=user_a)
    db.add(booking);db.commit();db.refresh(booking)
    with as_user(user_b) as c: assert c.post(f'/api/orders/{order.id}/decline').status_code == 409
    with as_user(user_a) as c: assert c.post(f'/api/orders/{order.id}/cancel').status_code == 200
    db.expire_all();assert db.get(Booking,booking.id).status == 'cancelled'
    assert db.get(RFQ,demand.id).status == 'matched'
    with as_user(user_a) as c: assert c.post('/api/orders',json={'rfq_id':demand.id,'business_id':seller.id}).status_code == 200


def test_supply_confirmation_creates_one_private_demand_atomically(as_user,user_a,user_b,business,post,db):
    seller=business(user_a,verified=True,type='supplier');buyer=business(user_b,verified=True,type='buyer')
    supply=post(user_a,seller,kind='supply',visibility='public',title='Available wholesale stock')
    with as_user(user_b) as c:
        thread=c.post('/api/inquiries',json={'post_id':supply.id,'business_id':buyer.id}).json()
        payload={'supply_id':supply.id,'buyer_business_id':buyer.id,'agreed_quantity':'25 cartons','agreed_amount':'499.99'}
        response=c.post('/api/orders/from-supply',json=payload)
        assert response.status_code == 200;row=response.json()
        assert row['source_supply_id'] == supply.id and row['inquiry_id'] == thread['id']
        assert c.post('/api/orders/from-supply',json=payload).status_code == 409
    demands=db.exec(select(RFQ).where(RFQ.kind=='demand')).all()
    assert len(demands)==1 and demands[0].visibility=='private' and demands[0].owner_id==user_b
    assert db.get(RFQ,supply.id).post_state == 'open'


def test_current_verification_and_unsafe_terms(as_user,user_a,user_b,business,post,db):
    buyer,seller,demand=trade(user_a,user_b,business,post,db)
    with as_user(user_a) as c:
        for extra in [{'agreed_amount':'0.001'},{'agreed_amount':'-1'},{'agreed_quantity':'x'*121},{'buyer_id':buyer.id}]:
            assert c.post('/api/orders',json={'rfq_id':demand.id,'business_id':seller.id,**extra}).status_code == 422
        seller.verification_state='unverified';db.add(seller);db.commit()
        assert c.post('/api/orders',json={'rfq_id':demand.id,'business_id':seller.id}).status_code == 409


def test_team_override_requires_a_reason_and_is_audited(client,admin_headers,user_a,user_b,business,post,db):
    buyer,seller,demand=trade(user_a,user_b,business,post,db)
    order=Order(rfq_id=demand.id,buyer_id=buyer.id,supplier_id=seller.id,status='confirmed');db.add(order);db.commit();db.refresh(order)
    assert client.post(f'/api/orders/{order.id}/status',headers=admin_headers,json={'status':'cancelled'}).status_code == 422
    result=client.post(f'/api/orders/{order.id}/status',headers=admin_headers,json={'status':'cancelled','reason':'Manually verified cancellation evidence'})
    assert result.status_code == 200
    assert db.exec(select(AdminAudit)).one().reason == 'Manually verified cancellation evidence'


def test_team_cancellation_retires_active_booking_and_reopens_demand(client,admin_headers,user_a,user_b,user_c,business,post,db):
    buyer,seller,demand=trade(user_a,user_b,business,post,db)
    demand.status='ordered'
    order=Order(rfq_id=demand.id,buyer_id=buyer.id,supplier_id=seller.id,status='accepted')
    vehicle=TransportPartner(owner_id=user_c,name='Isolated driver',verified=True)
    db.add_all([demand,order,vehicle]);db.commit();db.refresh(order);db.refresh(vehicle)
    booking=Booking(order_id=order.id,transport_partner_id=vehicle.id,status='accepted',requester_id=user_a)
    db.add(booking);db.commit();db.refresh(booking)
    result=client.post(f'/api/orders/{order.id}/status',headers=admin_headers,json={'status':'cancelled','reason':'Reviewed cancellation before pickup'})
    assert result.status_code == 200
    db.expire_all()
    assert db.get(Booking,booking.id).status == 'cancelled'
    assert db.get(Booking,booking.id).cancelled_at is not None
    assert db.get(Booking,booking.id).cancelled_by is None
    assert db.get(RFQ,demand.id).status == 'matched'
    assert {(a.entity_type,a.entity_id) for a in db.exec(select(AdminAudit)).all()} == {('order',order.id),('booking',booking.id)}


def test_team_cannot_bypass_assigned_transporter_or_recorded_pickup(client,admin_headers,user_a,user_b,user_c,business,post,db):
    from app.models import utcnow
    buyer,seller,demand=trade(user_a,user_b,business,post,db)
    order=Order(rfq_id=demand.id,buyer_id=buyer.id,supplier_id=seller.id,status='accepted')
    vehicle=TransportPartner(owner_id=user_c,name='Isolated driver',verified=True)
    db.add_all([order,vehicle]);db.commit();db.refresh(order);db.refresh(vehicle)
    booking=Booking(order_id=order.id,transport_partner_id=vehicle.id,status='picked_up',picked_up_at=utcnow())
    db.add(booking);db.commit();db.refresh(booking)
    url=f'/api/orders/{order.id}/status'
    for target in ['cancelled','declined','in_transit']:
        assert client.post(url,headers=admin_headers,json={'status':target,'reason':'Reviewed operator evidence'}).status_code == 409
    order.status='in_transit';db.add(order);db.commit()
    assert client.post(url,headers=admin_headers,json={'status':'delivered','reason':'Reviewed operator evidence'}).status_code == 409
    db.expire_all()
    assert db.get(Order,order.id).status == 'in_transit'
    assert db.get(Booking,booking.id).status == 'picked_up'
    assert db.get(Booking,booking.id).delivered_at is None
    assert not db.exec(select(AdminAudit)).all()


def test_decline_stays_blocked_after_an_accepted_job_is_cancelled(as_user,user_a,user_b,user_c,business,post,db):
    from app.models import utcnow
    buyer,seller,demand=trade(user_a,user_b,business,post,db)
    order=Order(rfq_id=demand.id,buyer_id=buyer.id,supplier_id=seller.id,status='accepted')
    vehicle=TransportPartner(owner_id=user_c,name='Isolated vehicle',verified=True)
    db.add_all([order,vehicle]);db.commit();db.refresh(order);db.refresh(vehicle)
    db.add(Booking(order_id=order.id,transport_partner_id=vehicle.id,status='cancelled',accepted_at=utcnow()));db.commit()
    with as_user(user_b) as c: assert c.post(f'/api/orders/{order.id}/decline').status_code == 409


def test_acceptance_rechecks_buyer_verification(as_user,user_a,user_b,business,post,db):
    buyer,seller,demand=trade(user_a,user_b,business,post,db)
    row=Order(rfq_id=demand.id,buyer_id=buyer.id,supplier_id=seller.id);db.add(row);db.commit();db.refresh(row)
    buyer.verification_state='unverified';db.add(buyer);db.commit()
    with as_user(user_b) as c: assert c.post(f'/api/orders/{row.id}/accept').status_code == 409


def test_buyer_cannot_cancel_a_job_with_recorded_pickup(as_user,user_a,user_b,user_c,business,post,db):
    from app.models import utcnow
    buyer,seller,demand=trade(user_a,user_b,business,post,db)
    order=Order(rfq_id=demand.id,buyer_id=buyer.id,supplier_id=seller.id,status='accepted')
    vehicle=TransportPartner(owner_id=user_c,name='Isolated vehicle',verified=True)
    db.add_all([order,vehicle]);db.commit();db.refresh(order);db.refresh(vehicle)
    db.add(Booking(order_id=order.id,transport_partner_id=vehicle.id,status='picked_up',picked_up_at=utcnow()));db.commit()
    with as_user(user_a) as c: assert c.post(f'/api/orders/{order.id}/cancel').status_code == 409


def test_inquiry_trade_confirmation_derives_buyer_and_seller(as_user,user_a,user_b,user_c,business,post):
    buyer=business(user_a,verified=True,type='buyer');seller=business(user_b,verified=True,type='supplier')
    demand=post(user_a,buyer,visibility='public')
    terms={'agreed_quantity':'Agreed twenty cartons','agreed_amount':'250.00'}
    with as_user(user_b) as c:
        id=c.post('/api/inquiries',json={'post_id':demand.id,'business_id':seller.id}).json()['id']
        assert c.post(f'/api/inquiries/{id}/orders',json=terms).status_code==403
    with as_user(user_c) as c: assert c.post(f'/api/inquiries/{id}/orders',json=terms).status_code==404
    with as_user(user_a) as c:
        assert c.post(f'/api/inquiries/{id}/orders',json={**terms,'buyer_id':seller.id}).status_code==422
        row=c.post(f'/api/inquiries/{id}/orders',json=terms).json()
        assert row['buyer_id']==buyer.id and row['supplier_id']==seller.id and row['inquiry_id']==id
