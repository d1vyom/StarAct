from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4
import pytest
from fastapi import HTTPException
from sqlalchemy import text
from sqlmodel import Session,select
from app.models import Business,RFQ,Order,TransportPartner,Booking
from app.schemas import BookingCreate
from app.services.logistics import create_booking,transition_booking
from app.services.identity import Principal


def setup(engine):
    buyer_id,seller_id,driver_id=uuid4(),uuid4(),uuid4()
    with Session(engine) as s:
        buyer=Business(owner_id=buyer_id,name='Isolated buyer',type='buyer',verification_state='verified')
        seller=Business(owner_id=seller_id,name='Isolated seller',type='supplier',verification_state='verified')
        vehicle=TransportPartner(owner_id=driver_id,name='Isolated vehicle',verified=True,base_fare_per_km=22)
        s.add_all([buyer,seller,vehicle]);s.commit();s.refresh(buyer);s.refresh(seller);s.refresh(vehicle)
        demand=RFQ(owner_id=buyer_id,buyer_id=buyer.id,business_id=buyer.id);s.add(demand);s.commit();s.refresh(demand)
        order=Order(rfq_id=demand.id,buyer_id=buyer.id,supplier_id=seller.id,status='accepted');s.add(order);s.commit();s.refresh(order)
        return buyer_id,driver_id,BookingCreate(order_id=order.id,transport_partner_id=vehicle.id,distance_km='2.50',pickup_address='Isolated pickup',drop_address='Isolated delivery')


def test_one_active_booking_across_independent_connections(migration_db):
    engine,upgrade=migration_db;upgrade();buyer,driver,payload=setup(engine)
    def attempt(_):
        with Session(engine) as s:
            try: create_booking(s,Principal(buyer),payload);return 200
            except HTTPException as e: s.rollback();return e.status_code
    with ThreadPoolExecutor(max_workers=2) as pool: results=list(pool.map(attempt,range(2)))
    assert sorted(results)==[200,409]
    with Session(engine) as s: assert len(s.exec(select(Booking)).all())==1


def test_cancel_racing_pickup_keeps_order_and_booking_consistent(migration_db):
    engine,upgrade=migration_db;upgrade();buyer,driver,payload=setup(engine)
    with Session(engine) as s:
        row=create_booking(s,Principal(buyer),payload);id=row.id
        transition_booking(s,Principal(driver),id,'accept')
    def attempt(action):
        with Session(engine) as s:
            try: transition_booking(s,Principal(buyer if action=='cancel' else driver),id,action);return 200
            except HTTPException as e:s.rollback();return e.status_code
    with ThreadPoolExecutor(max_workers=2) as pool: results=list(pool.map(attempt,['cancel','pickup']))
    assert sorted(results)==[200,409]
    with Session(engine) as s:
        assert (s.get(Booking,id).status,s.get(Order,payload.order_id).status) in [('cancelled','accepted'),('picked_up','in_transit')]


def test_logistics_migration_refuses_unresolved_legacy_duplicates(migration_db):
    from test_migrations import legacy_rows,BASELINE
    engine,upgrade=migration_db;upgrade(BASELINE);legacy_rows(engine);upgrade('c1011a000004')
    with engine.begin() as c:
        c.execute(text("INSERT INTO booking (id,order_id,transport_partner_id,status,needs_review,created_at) VALUES (12,9,10,'legacy_booked',true,CURRENT_TIMESTAMP)"))
    with pytest.raises(RuntimeError,match='11.*12'): upgrade()
    with engine.connect() as c: assert c.scalar(text('SELECT count(*) FROM booking'))==2
