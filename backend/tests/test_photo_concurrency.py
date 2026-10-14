"""Independent PostgreSQL connections prove upload fencing and fresh authority."""
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier, Event, local
from uuid import uuid4

import pytest
from fastapi import HTTPException
from sqlmodel import Session,select
from app.models import Business,RFQ,PostPhotoAsset
from app.services.identity import Principal
from app.services.photo_processing import NormalizedPhoto

PHOTO=NormalizedPhoto(b'RIFF1234WEBPtest',1,1)


def setup(migration_db,monkeypatch):
    engine,upgrade=migration_db
    if engine.dialect.name!='postgresql':pytest.skip('Independent PostgreSQL row-lock semantics')
    upgrade()
    import app.core.db as database
    monkeypatch.setattr(database,'engine',engine)
    owner=uuid4()
    with Session(engine) as s:
        b=Business(owner_id=owner,name='Disposable photo owner',type='both')
        s.add(b);s.commit();s.refresh(b)
        row=RFQ(owner_id=owner,business_id=b.id,status='draft')
        s.add(row);s.commit();s.refresh(row)
        return engine,Principal(owner),row.id,b.id


def test_replacement_loser_cannot_delete_winning_cover(migration_db,monkeypatch):
    from app.services import post_photos
    engine,principal,post_id,_=setup(migration_db,monkeypatch)
    barrier=Barrier(2);thread=local();deleted=[]
    def put(*_):
        assert not thread.session.in_transaction()
        barrier.wait(timeout=10)
    monkeypatch.setattr(post_photos.storage,'put_photo',put)
    monkeypatch.setattr(post_photos.storage,'delete_photo',lambda key:deleted.append(key))
    def attempt(_):
        with Session(engine) as s:
            thread.session=s
            post_photos.admit_photo_upload(s,post_id,principal,'none')
            try:return (200,post_photos.replace_photo(s,post_id,principal,'none',PHOTO).id)
            except HTTPException as error:return(error.status_code,None)
    with ThreadPoolExecutor(max_workers=2) as pool:results=list(pool.map(attempt,range(2)))
    assert sorted(status for status,_ in results)==[200,409]
    winner_id=next(id for status,id in results if status==200)
    post_photos.cleanup_photos()
    with Session(engine) as s:
        assert s.get(RFQ,post_id).photo_asset_id==winner_id
        assert s.get(PostPhotoAsset,winner_id).object_key not in deleted
        assert len(s.exec(select(PostPhotoAsset)).all())==1


@pytest.mark.parametrize('change,expected', [('owner',404),('order',409),('remove',409)])
def test_upload_rechecks_authority_order_and_removal_after_provider_wait(migration_db,monkeypatch,change,expected):
    from app.services import post_photos
    engine,principal,post_id,business_id=setup(migration_db,monkeypatch)
    monkeypatch.setattr(post_photos.storage,'put_photo',lambda *_:None)
    with Session(engine) as s:first=post_photos.replace_photo(s,post_id,principal,'none',PHOTO);first_id=first.id
    entered=Event();resume=Event()
    def put(*_):entered.set();assert resume.wait(timeout=10)
    monkeypatch.setattr(post_photos.storage,'put_photo',put)
    def attempt():
        with Session(engine) as s:
            try:return post_photos.replace_photo(s,post_id,principal,str(first_id),PHOTO)
            except HTTPException as error:return error.status_code
    with ThreadPoolExecutor(max_workers=1) as pool:
        future=pool.submit(attempt);assert entered.wait(timeout=10)
        try:
            with Session(engine) as s:
                if change=='owner':
                    b=s.get(Business,business_id);b.owner_id=uuid4();s.add(b);s.commit()
                elif change=='order':
                    row=s.get(RFQ,post_id);row.status='ordered';s.add(row);s.commit()
                else:post_photos.remove_photo(s,post_id,principal,str(first_id))
        finally:resume.set()
        assert future.result(timeout=10)==expected
    with Session(engine) as s:
        assert s.get(RFQ,post_id).photo_asset_id==(None if change=='remove' else first_id)
        assert len(s.exec(select(PostPhotoAsset).where(PostPhotoAsset.state=='cleanup')).all())>=1
