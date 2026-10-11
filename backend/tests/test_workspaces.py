from uuid import uuid4
from sqlalchemy import event
from app.models import Order, Booking, TransportPartner, Inquiry


def test_overview_is_owned_private_and_refreshable(client,as_user,business,post,db):
    a,b=uuid4(),uuid4()
    mine=business(a);other=business(b,verified=True)
    own=post(a,mine);foreign=post(b,other)
    db.add(Inquiry(post_id=foreign.id,post_business_id=other.id,responding_business_id=mine.id))
    db.add(Order(rfq_id=foreign.id,buyer_id=other.id,supplier_id=mine.id,status='confirmed'))
    db.commit()
    assert client.get('/api/workspace/overview').status_code==401
    with as_user(a):
        r=client.get('/api/workspace/overview');assert r.status_code==200,r.text
        assert r.json()==dict(businesses=1,vehicles=0,posts=1,inquiries=1,buy_orders=0,sell_orders=1,jobs=0,pending_businesses=1,pending_vehicles=0)
        assert client.get('/api/workspace/orders?role=buy').json()['total']==0
        assert client.get('/api/workspace/orders?role=sell').json()['total']==1
        assert client.get('/api/workspace/orders?role=invalid').status_code==422
        post(a,mine)
        assert client.get('/api/workspace/overview').json()['posts']==2
        assert 'Private exact address' not in r.text
    assert client.get('/api/workspace/overview').status_code==401


def test_order_and_job_related_loading_is_bounded(client,as_user,business,post,db):
    a,driver=uuid4(),uuid4()
    buyer=business(a,verified=True)
    for n in range(12):
        supplier=business(uuid4(),verified=True,name=f'Supplier {n}')
        demand=post(a,buyer)
        order=Order(rfq_id=demand.id,buyer_id=buyer.id,supplier_id=supplier.id,status='accepted');db.add(order);db.commit();db.refresh(order)
        vehicle=TransportPartner(owner_id=driver,name=f'Vehicle {n}',phone='9876543210',vehicle_type='tempo',verified=True);db.add(vehicle);db.commit();db.refresh(vehicle)
        db.add(Booking(order_id=order.id,transport_partner_id=vehicle.id,requester_id=a,status='requested',pickup_address=f'Private pickup {n}',drop_address='Private destination',distance_km=2,fare=44,commission=4.4));db.commit()
    statements=[]
    def record(*args): statements.append(args[2])
    event.listen(db.bind,'before_cursor_execute',record)
    try:
        for user,path in [(a,'orders'),(driver,'jobs')]:
            counts=[]
            for size in [1,12]:
                db.expunge_all();statements.clear()
                with as_user(user):
                    r=client.get(f'/api/workspace/{path}?page_size={size}');assert r.status_code==200,r.text
                    assert len(r.json()['items'])==size
                counts.append(len(statements))
            assert counts[1]<=counts[0]+1,(path,counts)
            assert counts[1]<=9,(path,counts)
        with as_user(uuid4()):
            assert client.get('/api/workspace/jobs').json()['items']==[]
    finally: event.remove(db.bind,'before_cursor_execute',record)
