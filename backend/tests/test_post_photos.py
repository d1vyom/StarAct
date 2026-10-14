"""Private Storage boundaries and persisted owner-photo lifecycle."""
from datetime import timedelta
from uuid import uuid4

import httpx
import pytest
from fastapi import HTTPException
from sqlmodel import select

from app.models import RFQ, PostPhotoAsset, AdmissionWindow, utcnow
from app.services.identity import Principal
from app.services.photo_processing import NormalizedPhoto

PHOTO = NormalizedPhoto(b'RIFF1234WEBPtest', 40, 30)


def provider(monkeypatch, handler):
    from app.services import photo_storage
    real_client = httpx.Client
    clients = []
    def client(**options):
        clients.append(options)
        return real_client(transport=httpx.MockTransport(handler), **options)
    monkeypatch.setattr(photo_storage.httpx, 'Client', client)
    monkeypatch.setattr(photo_storage.settings, 'supabase_url', 'http://127.0.0.1:54321')
    monkeypatch.setattr(photo_storage.settings, 'supabase_storage_key', 'private-test-server-key')
    return photo_storage, clients


def test_storage_uses_fixed_private_bucket_and_bounded_server_authority(monkeypatch):
    seen = []
    def handler(request):
        seen.append(request)
        return httpx.Response(200, content=PHOTO.data, headers={'content-type':'image/webp'})
    storage, clients = provider(monkeypatch, handler)
    key = f'posts/1/{uuid4().hex}.webp'
    storage.put_photo(key, PHOTO.data)
    assert storage.read_photo(key) == PHOTO.data
    storage.delete_photo(key)
    assert seen[0].url.path == f'/storage/v1/object/staract-post-photos/{key}'
    assert '/object/authenticated/staract-post-photos/' in seen[1].url.path
    assert seen[0].headers['authorization'] == 'Bearer private-test-server-key'
    assert seen[0].headers['content-type'] == 'image/webp'
    assert all(c['trust_env'] is False and c['follow_redirects'] is False for c in clients)
    assert clients[0]['timeout'].read == 10 and clients[0]['timeout'].connect == 3


@pytest.mark.parametrize('status', [301, 401, 500])
def test_storage_errors_are_generic_and_never_follow_redirects(monkeypatch, status):
    storage, _ = provider(monkeypatch, lambda r: httpx.Response(status, text='private-test-server-key',
        headers={'location':'https://foreign.invalid/private'}))
    with pytest.raises(HTTPException) as error:
        storage.put_photo(f'posts/1/{uuid4().hex}.webp', PHOTO.data)
    assert error.value.status_code == 503
    assert 'private-test-server-key' not in error.value.detail


def test_missing_or_foreign_storage_configuration_never_contacts_provider(monkeypatch):
    storage, _ = provider(monkeypatch, lambda r: pytest.fail('Unreviewed provider request'))
    for url, key in [('https://remote.supabase.co','private'), ('http://127.0.0.1:54321',''),
        ('http://private:secret@127.0.0.1:54321','private')]:
        monkeypatch.setattr(storage.settings, 'supabase_url', url)
        monkeypatch.setattr(storage.settings, 'supabase_storage_key', key)
        with pytest.raises(HTTPException) as error:
            storage.put_photo(f'posts/1/{uuid4().hex}.webp', PHOTO.data)
        assert error.value.status_code == 503


def test_storage_rejects_uncontrolled_keys_and_oversized_download(monkeypatch):
    storage, _ = provider(monkeypatch, lambda r: httpx.Response(200,
        content=b'x' * (2 * 1024 * 1024 + 1), headers={'content-type':'image/webp'}))
    with pytest.raises(HTTPException): storage.read_photo('../foreign/key')
    with pytest.raises(HTTPException) as error: storage.read_photo(f'posts/1/{uuid4().hex}.webp')
    assert error.value.status_code == 503


def test_storage_delete_missing_is_success(monkeypatch):
    storage, _ = provider(monkeypatch, lambda r: httpx.Response(404))
    storage.delete_photo(f'posts/1/{uuid4().hex}.webp')


def test_legacy_storage_missing_envelope_is_not_a_provider_outage(monkeypatch):
    storage,_=provider(monkeypatch,lambda r:httpx.Response(400,json={'statusCode':'404','code':'NoSuchKey','error':'Object not found','message':'Object not found'}))
    with pytest.raises(HTTPException) as error:storage.read_photo(f'posts/1/{uuid4().hex}.webp')
    assert error.value.status_code==404


def test_arbitrary_storage_400_is_not_treated_as_missing(monkeypatch):
    storage,_=provider(monkeypatch,lambda r:httpx.Response(400,json={'code':'InvalidRequest','statusCode':'400'}))
    with pytest.raises(HTTPException) as error:storage.read_photo(f'posts/1/{uuid4().hex}.webp')
    assert error.value.status_code==503


def test_upload_and_delete_do_not_buffer_provider_response_bodies(monkeypatch):
    class UnexpectedBody(httpx.SyncByteStream):
        def __iter__(self):
            pytest.fail('Ignored provider response body was buffered')
            yield b''
    storage,_=provider(monkeypatch,lambda r:httpx.Response(200,stream=UnexpectedBody()))
    key=f'posts/1/{uuid4().hex}.webp'
    storage.put_photo(key,PHOTO.data)
    storage.delete_photo(key)


def test_slow_stream_has_an_overall_download_deadline(monkeypatch):
    from app.services import photo_storage
    ticks=iter([0,0,11,12,13])
    monkeypatch.setattr(photo_storage,'monotonic',lambda:next(ticks),raising=False)
    class SlowBody(httpx.SyncByteStream):
        def __iter__(self):
            yield PHOTO.data
            yield b'end'
    storage,_=provider(monkeypatch,lambda r:httpx.Response(200,stream=SlowBody(),headers={'content-type':'image/webp'}))
    with pytest.raises(HTTPException) as error:
        storage.read_photo(f'posts/1/{uuid4().hex}.webp')
    assert error.value.status_code==503


def test_replacement_is_atomic_and_failed_upload_preserves_old_cover(db, business, post, user_a, monkeypatch):
    from app.services import post_photos
    owner=business(user_a); row=post(user_a, owner); principal=Principal(user_a)
    uploads=[]
    def put(key, data):
        assert not db.in_transaction(), 'Provider call held a DB transaction'
        uploads.append(key)
    monkeypatch.setattr(post_photos.storage, 'put_photo', put)
    post_photos.admit_photo_upload(db,row.id,principal,'none')
    first=post_photos.replace_photo(db,row.id,principal,'none',PHOTO); first_id=first.id
    def unavailable(*args): raise HTTPException(503, 'Photo storage unavailable')
    monkeypatch.setattr(post_photos.storage,'put_photo',unavailable)
    post_photos.admit_photo_upload(db,row.id,principal,str(first_id))
    with pytest.raises(HTTPException): post_photos.replace_photo(db,row.id,principal,str(first_id),PHOTO)
    db.expire_all()
    assert db.get(RFQ,row.id).photo_asset_id == first_id
    assets=db.exec(select(PostPhotoAsset)).all()
    assert sorted(a.state for a in assets) == ['active','cleanup']
    assert uploads[0].startswith(f'posts/{row.id}/') and str(user_a) not in uploads[0]


def test_photo_admission_obeys_ownership_order_status_and_committed_quota(db,business,post,user_a,user_b):
    from app.services import post_photos
    owner=business(user_a); row=post(user_a,owner)
    with pytest.raises(HTTPException) as error: post_photos.admit_photo_upload(db,row.id,Principal(user_b),'none')
    assert error.value.status_code == 404; db.rollback()
    row.status='ordered';db.add(row);db.commit()
    with pytest.raises(HTTPException) as error: post_photos.admit_photo_upload(db,row.id,Principal(user_a),'none')
    assert error.value.status_code == 409;db.rollback()
    row.status='matching';db.add(row);db.commit()
    for _ in range(20): post_photos.admit_photo_upload(db,row.id,Principal(user_a),'none')
    db.rollback()
    assert db.exec(select(AdmissionWindow).where(AdmissionWindow.action=='photo')).one().count == 20
    with pytest.raises(HTTPException) as error: post_photos.admit_photo_upload(db,row.id,Principal(user_a),'none')
    assert error.value.status_code == 429


def test_stale_precondition_never_uploads(db,business,post,user_a,monkeypatch):
    from app.services import post_photos
    owner=business(user_a);row=post(user_a,owner)
    monkeypatch.setattr(post_photos.storage,'put_photo',lambda *_:pytest.fail('Stale request uploaded'))
    with pytest.raises(HTTPException) as error:
        post_photos.replace_photo(db,row.id,Principal(user_a),str(uuid4()),PHOTO)
    assert error.value.status_code == 409


def test_remove_detaches_and_cleanup_never_deletes_active_photo(db,business,post,user_a,monkeypatch):
    from app.services import post_photos
    owner=business(user_a);row=post(user_a,owner);principal=Principal(user_a)
    monkeypatch.setattr(post_photos.storage,'put_photo',lambda *_:None)
    first=post_photos.replace_photo(db,row.id,principal,'none',PHOTO);first_id=first.id
    second=post_photos.replace_photo(db,row.id,principal,str(first_id),PHOTO);second_id=second.id
    deleted=[]
    monkeypatch.setattr(post_photos.storage,'delete_photo',lambda key:deleted.append(key))
    post_photos.cleanup_photos()
    db.expire_all()
    assert db.get(PostPhotoAsset,first_id) is None
    current=db.get(PostPhotoAsset,second_id)
    assert current.object_key not in deleted
    post_photos.remove_photo(db,row.id,principal,str(second_id))
    assert db.get(RFQ,row.id).photo_asset_id is None
    post_photos.cleanup_photos();db.expire_all()
    assert db.get(PostPhotoAsset,second_id) is None and len(deleted)==2


def test_abandoned_reservations_and_cleanup_failures_are_bounded(db,business,post,user_a,monkeypatch):
    from app.services import post_photos
    owner=business(user_a);row=post(user_a,owner)
    expired=PostPhotoAsset(post_id=row.id,object_key=f'posts/{row.id}/{uuid4().hex}.webp',
        width=1,height=1,byte_size=10,lease_until=utcnow()-timedelta(minutes=1))
    db.add(expired);db.commit();asset_id=expired.id
    calls=[]
    def unavailable(key):calls.append(key);raise HTTPException(503,'Unavailable')
    monkeypatch.setattr(post_photos.storage,'delete_photo',unavailable)
    for attempt in range(5):
        post_photos.cleanup_photos();db.expire_all();asset=db.get(PostPhotoAsset,asset_id)
        assert asset.cleanup_attempts==attempt+1
        if attempt<4: asset.next_attempt_at=utcnow()-timedelta(seconds=1);db.add(asset);db.commit()
    assert asset.state=='failed' and len(calls)==5
    post_photos.cleanup_photos();assert len(calls)==5
    monkeypatch.setattr(post_photos.storage,'delete_photo',lambda *_:None)
    post_photos.cleanup_photos(retry_failed=True);db.expire_all()
    assert db.get(PostPhotoAsset,asset_id) is None


def test_cleanup_repairs_stale_claim_without_deleting_referenced_asset(db,business,post,user_a,monkeypatch):
    from app.services import post_photos
    owner=business(user_a);row=post(user_a,owner)
    asset=PostPhotoAsset(post_id=row.id,object_key=f'posts/{row.id}/{uuid4().hex}.webp',width=1,height=1,
        byte_size=10,state='cleanup',lease_until=utcnow(),cleanup_started_at=utcnow()-timedelta(minutes=2))
    db.add(asset);db.commit();row.photo_asset_id=asset.id;db.add(row);db.commit()
    monkeypatch.setattr(post_photos.storage,'delete_photo',lambda *_:pytest.fail('Referenced asset deleted'))
    post_photos.cleanup_photos();db.expire_all()
    assert db.get(PostPhotoAsset,asset.id).state=='active'
