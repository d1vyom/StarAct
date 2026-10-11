from decimal import Decimal
import pytest
from sqlmodel import select
from app.models import Order,RFQ,Booking,TransportPartner


def delivery(user_a,user_b,user_c,business,post,db):
    buyer=business(user_a,verified=True,type='buyer');seller=business(user_b,verified=True,type='supplier')
    demand=post(user_a,buyer);order=Order(rfq_id=demand.id,buyer_id=buyer.id,supplier_id=seller.id,status='accepted')
    vehicle=TransportPartner(owner_id=user_c,name='Isolated tempo',verified=True,vehicle_type='tempo',base_fare_per_km=22)
    db.add_all([order,vehicle]);db.commit();db.refresh(order);db.refresh(vehicle)
    payload=dict(order_id=order.id,transport_partner_id=vehicle.id,distance_km='2.50',pickup_address='Supplier private pickup address',drop_address='Buyer private delivery address')
    return buyer,seller,order,vehicle,payload


def test_commission_applies_only_to_transport_and_rounds_half_up():
    from app.services.fares import quote_fare
    quote=quote_fare(Decimal('2.50'),Decimal('22'),Decimal('0.10'))
    assert quote.fare==Decimal('55.00') and quote.commission==Decimal('5.50')
    assert quote_fare(Decimal('1.005'),Decimal('1'),Decimal('0.10')).fare==Decimal('1.01')
    assert quote_fare(Decimal('0.05'),Decimal('1'),Decimal('0.10')).commission==Decimal('0.01')
    with pytest.raises(TypeError): quote_fare(Decimal('2'),Decimal('22'),Decimal('0.10'),trade_value=1000)
    for value in ['0','501','NaN','Infinity']:
        with pytest.raises(ValueError): quote_fare(Decimal(value),Decimal('22'),Decimal('0.10'))


def test_server_quote_booking_privacy_and_actor_rules(as_user,user_a,user_b,user_c,business,post,db):
    buyer,seller,order,vehicle,payload=delivery(user_a,user_b,user_c,business,post,db)
    with as_user(user_a) as c:
        assert c.get(f'/api/orders/{order.id}').json()['can_request_transport']
        quote=c.post('/api/bookings/quote',json={k:payload[k] for k in ['order_id','transport_partner_id','distance_km']})
        assert quote.status_code==200 and quote.json()['fare']=='55.00' and quote.json()['commission']=='5.50' and quote.json()['estimate']
        result=c.post('/api/bookings',json=payload);assert result.status_code==200;job=result.json();id=job['id']
        assert job['status']=='requested' and job['fare']=='55.00' and job['commission_rate']=='0.10'
        assert c.post(f'/api/bookings/{id}/accept').status_code==403
        assert c.post('/api/bookings',json=payload).status_code==409
        assert not c.get(f'/api/orders/{order.id}').json()['can_request_transport']
    outsider=__import__('uuid').uuid4()
    with as_user(outsider) as c:
        assert c.get(f'/api/bookings/{id}').status_code==404
        assert c.get('/api/workspace/jobs').json()['items']==[]
        assert c.post('/api/bookings',json=payload).status_code==404
    with as_user(user_b) as c: assert c.get(f'/api/bookings/{id}').json()['pickup_address']==payload['pickup_address']
    with as_user(user_c) as c:
        assert c.get('/api/workspace/jobs').json()['items'][0]['id']==id
        assert c.post(f'/api/bookings/{id}/deliver').status_code==409
        assert c.post(f'/api/bookings/{id}/accept').status_code==200
        assert c.post(f'/api/bookings/{id}/pickup').status_code==200
        assert c.post(f'/api/bookings/{id}/deliver').status_code==200
        assert c.post(f'/api/bookings/{id}/deliver').status_code==409
    db.expire_all();stored=db.get(Booking,id)
    assert stored.accepted_by==user_c and stored.picked_up_by==user_c and stored.delivered_by==user_c
    assert stored.picked_up_at and stored.delivered_at and db.get(Order,order.id).status=='delivered'


def test_revocation_blocks_new_actions_but_delivery_can_finish(as_user,user_a,user_b,user_c,business,post,db):
    buyer,seller,order,vehicle,payload=delivery(user_a,user_b,user_c,business,post,db)
    with as_user(user_a) as c: id=c.post('/api/bookings',json=payload).json()['id']
    vehicle.verified=False;db.add(vehicle);db.commit()
    with as_user(user_c) as c: assert c.post(f'/api/bookings/{id}/accept').status_code==409
    vehicle.verified=True;db.add(vehicle);db.commit()
    with as_user(user_c) as c: assert c.post(f'/api/bookings/{id}/accept').status_code==200
    buyer.verification_state='unverified';db.add(buyer);db.commit()
    with as_user(user_c) as c: assert c.post(f'/api/bookings/{id}/pickup').status_code==409
    buyer.verification_state='verified';db.add(buyer);db.commit()
    with as_user(user_c) as c: assert c.post(f'/api/bookings/{id}/pickup').status_code==200
    vehicle.verified=False;db.add(vehicle);db.commit()
    with as_user(user_c) as c: assert c.post(f'/api/bookings/{id}/deliver').status_code==200


def test_decline_cancel_and_rebooking(as_user,user_a,user_b,user_c,business,post,db):
    buyer,seller,order,vehicle,payload=delivery(user_a,user_b,user_c,business,post,db)
    with as_user(user_a) as c: first=c.post('/api/bookings',json=payload).json()['id']
    with as_user(user_c) as c: assert c.post(f'/api/bookings/{first}/decline').status_code==200
    with as_user(user_a) as c:
        second=c.post('/api/bookings',json=payload).json()['id']
        assert c.post(f'/api/bookings/{second}/cancel').status_code==200
        third=c.post('/api/bookings',json=payload).json()['id']
    with as_user(user_c) as c:
        assert c.post(f'/api/bookings/{third}/accept').status_code==200
        assert c.post(f'/api/bookings/{third}/pickup').status_code==200
    with as_user(user_a) as c: assert c.post(f'/api/bookings/{third}/cancel').status_code==409


def test_distance_validation_and_fleet_safety(as_user,user_a,user_b,user_c,business,post,db,client):
    buyer,seller,order,vehicle,payload=delivery(user_a,user_b,user_c,business,post,db)
    assert client.post('/api/bookings',json=payload).status_code==401
    fleet=client.get('/api/transport-partners').json()['items'][0]
    assert not {'owner_id','phone','pickup_address','drop_address'} & fleet.keys()
    with as_user(user_a) as c:
        for distance in ['0','501','NaN','Infinity','2.555']:
            assert c.post('/api/bookings',json={**payload,'distance_km':distance}).status_code==422
        assert c.post('/api/bookings',json={**payload,'fare':'0.01'}).status_code==422
        vehicle.available=False;db.add(vehicle);db.commit()
        assert c.post('/api/bookings',json=payload).status_code==409
    assert db.exec(select(Booking)).all()==[]


def test_historical_requester_must_still_own_a_trade_business_to_cancel(as_user,user_a,user_b,user_c,business,post,db):
    buyer,seller,order,vehicle,payload=delivery(user_a,user_b,user_c,business,post,db)
    vehicle.owner_id=user_a;db.add(vehicle);db.commit()
    with as_user(user_a) as c: id=c.post('/api/bookings',json=payload).json()['id']
    buyer.owner_id=user_b;db.add(buyer);db.commit()
    with as_user(user_a) as c: assert c.post(f'/api/bookings/{id}/cancel').status_code==404
