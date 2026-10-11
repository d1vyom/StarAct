from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4
from fastapi import HTTPException, BackgroundTasks
from sqlmodel import Session, select
from app.models import Business, RFQ, AdmissionWindow
from app.services.admission import consume_quota
from app.services.identity import Principal
from app.api.routers.marketplace import rematch


def test_quota_is_atomic_across_independent_connections(migration_db):
    engine,upgrade=migration_db; upgrade(); user=uuid4()
    def attempt(_):
        with Session(engine) as session:
            try: consume_quota(session,user,'isolated-test',1,3600); session.commit(); return 200
            except HTTPException as e: session.rollback(); return e.status_code
    with ThreadPoolExecutor(max_workers=2) as pool: results=list(pool.map(attempt,range(2)))
    assert sorted(results) == [200,429]
    with Session(engine) as session:
        assert session.exec(select(AdmissionWindow)).one().count == 1


def test_matching_reservation_is_atomic_across_connections(migration_db):
    engine,upgrade=migration_db; upgrade(); user=uuid4()
    with Session(engine) as session:
        business=Business(owner_id=user,name='Isolated owner',type='buyer',verification_state='verified')
        session.add(business); session.commit(); session.refresh(business)
        row=RFQ(owner_id=user,buyer_id=business.id,business_id=business.id,status='matched')
        session.add(row); session.commit(); session.refresh(row); post_id=row.id
    def attempt(_):
        with Session(engine) as session:
            try: rematch(post_id,BackgroundTasks(),Principal(user),session); return 200
            except HTTPException as e: session.rollback(); return e.status_code
    with ThreadPoolExecutor(max_workers=2) as pool: results=list(pool.map(attempt,range(2)))
    assert sorted(results) == [200,409]
    with Session(engine) as session:
        assert session.exec(select(AdmissionWindow)).one().count == 1
        assert session.get(RFQ,post_id).status == 'matching'
