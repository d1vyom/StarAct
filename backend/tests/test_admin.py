from sqlmodel import select
from app.models import Order, Booking, AdminAudit, TransportPartner


def test_verification_requires_reason_preserves_owner_and_records_audit(client,db,business,user_a,admin_headers):
    b=business(user_a)
    url=f'/api/admin/businesses/{b.id}/verify'
    assert client.post(url,json={'verified':True,'reason':'Reviewed identity'},headers={}).status_code==401
    assert client.post(url,json={'verified':True},headers=admin_headers).status_code==422
    r=client.post(url,json={'verified':True,'reason':'Reviewed identity'},headers=admin_headers);assert r.status_code==200,r.text
    db.refresh(b);assert b.owner_id==user_a and b.verification_state=='verified'
    assert db.exec(select(AdminAudit).where(AdminAudit.action=='verify')).one().entity_id==b.id


def test_legacy_reconciliation_is_explicit_preserves_history_and_audits(client,db,business,post,admin_headers):
    b=business(None);p=post(None,b)
    order=Order(rfq_id=p.id,buyer_id=b.id,supplier_id=b.id,needs_review=True,status='in_transit');db.add(order)
    vehicle=TransportPartner(name='Legacy vehicle',vehicle_type='tempo');db.add(vehicle);db.commit();db.refresh(order);db.refresh(vehicle)
    job=Booking(order_id=order.id,transport_partner_id=vehicle.id,needs_review=True,status='legacy_booked',fare=22,commission=2.2);db.add(job);db.commit();db.refresh(job)
    assert client.get('/api/admin/legacy').status_code==401
    r=client.get('/api/admin/legacy',headers=admin_headers);assert r.status_code==200,r.text
    assert r.json()['orders']['total']==1 and r.json()['bookings']['total']==1
    url=f'/api/admin/legacy/bookings/{job.id}'
    assert client.post(url,json={'status':'delivered'},headers=admin_headers).status_code==422
    # Reconciliation cannot fabricate a pickup/delivery actor or timestamp.
    assert client.post(url,json={'status':'picked_up','reason':'Reviewed field history'},headers=admin_headers).status_code==422
    assert client.post(url,json={'status':'cancelled','reason':'Duplicate legacy booking reviewed'},headers=admin_headers).status_code==200
    db.refresh(job);assert job.fare==22 and job.picked_up_at is None and not job.needs_review
    assert db.exec(select(AdminAudit).where(AdminAudit.action=='reconcile')).one().entity_id==job.id
    assert client.post(url,json={'status':'cancelled','reason':'Repeat reconciliation'},headers=admin_headers).status_code==409


def test_reconciling_cancelled_order_retires_unpicked_jobs(client,db,business,post,admin_headers):
    b=business(None);p=post(None,b);o=Order(rfq_id=p.id,supplier_id=b.id,needs_review=True,status='confirmed');db.add(o)
    v=TransportPartner(name='Legacy vehicle');db.add(v);db.commit();db.refresh(o);db.refresh(v)
    j=Booking(order_id=o.id,transport_partner_id=v.id,status='legacy_booked',needs_review=True,fare=22,commission=2.2);db.add(j);db.commit();db.refresh(j)
    r=client.post(f'/api/admin/legacy/orders/{o.id}',headers=admin_headers,json={'status':'cancelled','reason':'Legacy order cancelled after review'})
    assert r.status_code==200,r.text
    db.refresh(j);assert j.status=='cancelled' and j.fare==22 and j.picked_up_at is None
