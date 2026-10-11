from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4
from sqlmodel import Session, select
from app.models import Business, RFQ, Inquiry, AdmissionWindow
from app.schemas import InquiryCreate
from app.api.routers.inquiries import create_inquiry
from app.services.identity import Principal


def test_parallel_inquiry_start_returns_one_persisted_thread(migration_db):
    engine,upgrade=migration_db;upgrade();seller_id=uuid4();buyer_id=uuid4()
    with Session(engine) as s:
        seller=Business(owner_id=seller_id,name='Isolated seller',type='supplier',verification_state='verified')
        buyer=Business(owner_id=buyer_id,name='Isolated buyer',type='buyer',verification_state='verified')
        s.add_all([seller,buyer]);s.commit();s.refresh(seller);s.refresh(buyer)
        post=RFQ(owner_id=seller_id,business_id=seller.id,kind='supply',visibility='public')
        s.add(post);s.commit();s.refresh(post)
        payload=InquiryCreate(post_id=post.id,business_id=buyer.id)
    def attempt(_):
        with Session(engine) as s: return create_inquiry(payload,Principal(buyer_id),s)['id']
    with ThreadPoolExecutor(max_workers=2) as pool: ids=list(pool.map(attempt,range(2)))
    assert ids[0] == ids[1]
    with Session(engine) as s:
        assert len(s.exec(select(Inquiry)).all()) == 1
        assert s.exec(select(AdmissionWindow)).one().count == 1
