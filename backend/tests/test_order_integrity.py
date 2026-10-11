from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4
import pytest
from fastapi import HTTPException
from sqlalchemy import text
from sqlmodel import Session,select
from app.models import Business,RFQ,Match,Order
from app.services.orders import create_demand_order
from app.services.identity import Principal


def test_order_migration_refuses_to_delete_active_duplicates(migration_db):
    from test_migrations import legacy_rows
    engine,upgrade=migration_db;upgrade('c1011a000003');legacy_rows(engine)
    with engine.begin() as c:
        c.execute(text('INSERT INTO "order" (id,rfq_id,supplier_id,status,created_at,needs_review) VALUES (12,8,7,\'confirmed\',CURRENT_TIMESTAMP,false)'))
    with pytest.raises(RuntimeError,match='9.*12'): upgrade()
    with engine.connect() as c: assert c.scalar(text('SELECT count(*) FROM "order"'))==2


def test_one_active_demand_order_across_independent_connections(migration_db):
    engine,upgrade=migration_db;upgrade();buyer_user=uuid4();seller_user=uuid4()
    with Session(engine) as s:
        buyer=Business(owner_id=buyer_user,name='Isolated buyer',type='buyer',verification_state='verified')
        sellers=[Business(owner_id=seller_user,name=f'Isolated seller {n}',type='supplier',verification_state='verified') for n in range(2)]
        s.add_all([buyer,*sellers]);s.commit();s.refresh(buyer)
        demand=RFQ(owner_id=buyer_user,buyer_id=buyer.id,business_id=buyer.id,status='matched')
        s.add(demand);s.commit();s.refresh(demand);demand_id=demand.id
        ids=[]
        for seller in sellers: s.refresh(seller);ids.append(seller.id);s.add(Match(rfq_id=demand.id,business_id=seller.id))
        s.commit()
    def attempt(id):
        with Session(engine) as s:
            try: create_demand_order(s,Principal(buyer_user),demand_id,id);return 200
            except HTTPException as e: s.rollback();return e.status_code
    with ThreadPoolExecutor(max_workers=2) as pool: results=list(pool.map(attempt,ids))
    assert sorted(results)==[200,409]
    with Session(engine) as s: assert len(s.exec(select(Order)).all())==1
