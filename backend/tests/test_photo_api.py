"""Photo HTTP/DTO boundaries use actual normalization with isolated storage bytes."""
from io import BytesIO
from uuid import UUID
import pytest
from PIL import Image
from sqlmodel import select
from app.models import PostPhotoAsset,AdmissionWindow


def png():
    out=BytesIO();Image.new('RGB',(40,30),'orange').save(out,format='PNG');return out.getvalue()


@pytest.fixture
def objects(monkeypatch):
    from app.services import photo_storage
    data={}
    monkeypatch.setattr(photo_storage,'put_photo',lambda key,value:data.__setitem__(key,value))
    monkeypatch.setattr(photo_storage,'read_photo',lambda key:data[key])
    monkeypatch.setattr(photo_storage,'delete_photo',lambda key:data.pop(key,None))
    return data


def upload(client,id,version='none',data=None):
    return client.post(f'/api/posts/{id}/photo',headers={'If-Match':f'"{version}"'},
        files={'file':('owner.png',png() if data is None else data,'image/png')})


def test_pending_owner_photo_is_private_and_public_descriptor_contains_no_storage_authority(objects,as_user,client,db,business,post,user_a,user_b):
    owner=business(user_a);row=post(user_a,owner,title='Owner-provided product',unit='pieces',quantity='10')
    with as_user(user_a) as c:
        response=upload(c,row.id);assert response.status_code==200,response.text
        photo=response.json()['photo'];assert photo['width']==40 and photo['height']==30
        image=c.get(photo['url'].replace('/api/backend','/api'))
        assert image.status_code==200 and image.content[:4]==b'RIFF'
        assert image.headers['content-type']=='image/webp'
        assert image.headers['cache-control']=='private, no-store'
        assert image.headers['x-content-type-options']=='nosniff'
        assert c.patch(f'/api/posts/{row.id}',json={'title':'Updated owner product'}).json()['photo']['version']==photo['version']
    assert client.get(f'/api/posts/{row.id}/photo').status_code==404
    with as_user(user_b) as c:assert c.get(f'/api/posts/{row.id}/photo').status_code==404
    owner.verification_state='verified';db.add(owner);db.commit()
    with as_user(user_a) as c:assert c.patch(f'/api/posts/{row.id}',json={'visibility':'public'}).status_code==200
    public=client.get('/api/posts').json()['items'][0]
    assert public['photo']['version']==photo['version']
    assert 'owner_id' not in public
    assert str(user_a) not in str(public['photo'])
    assert not set(public['photo']) & {'object_key','service_key','signed_url'}
    assert client.get(f'/api/posts/{row.id}/photo?v={photo["version"]}').status_code==200


@pytest.mark.parametrize('change',['private','closed','verification','owner'])
def test_public_photo_rechecks_live_post_authority(objects,as_user,client,db,business,post,user_a,user_b,change):
    owner=business(user_a,verified=True);row=post(user_a,owner,visibility='public')
    with as_user(user_a) as c:photo=upload(c,row.id).json()['photo']
    if change=='private':row.visibility='private';db.add(row)
    elif change=='closed':row.post_state='closed';db.add(row)
    elif change=='verification':owner.verification_state='unverified';db.add(owner)
    else:owner.owner_id=user_b;db.add(owner)
    db.commit()
    assert client.get(f'/api/posts/{row.id}/photo?v={photo["version"]}').status_code==404
    if change=='owner':
        with as_user(user_a) as c:assert c.get(f'/api/posts/{row.id}/photo').status_code==404
        with as_user(user_b) as c:assert c.get(f'/api/posts/{row.id}/photo').status_code==404


def test_photo_mutations_need_identity_current_owner_and_version(objects,as_user,client,business,post,user_a,user_b):
    owner=business(user_a);row=post(user_a,owner)
    assert upload(client,row.id).status_code==401
    with as_user(user_b) as c:assert upload(c,row.id).status_code==404
    with as_user(user_a) as c:
        assert c.post(f'/api/posts/{row.id}/photo',files={'file':('x.png',png(),'image/png')}).status_code==428
        assert c.post(f'/api/posts/{row.id}/photo',headers={'If-Match':'*'},files={'file':('x.png',png(),'image/png')}).status_code==422
        first=upload(c,row.id).json()['photo']
        assert upload(c,row.id).status_code==409
        second=upload(c,row.id,first['version']).json()['photo']
        assert c.get(f'/api/posts/{row.id}/photo?v={first["version"]}').status_code==404
        assert c.delete(f'/api/posts/{row.id}/photo',headers={'If-Match':f'"{first["version"]}"'}).status_code==409
        removed=c.delete(f'/api/posts/{row.id}/photo',headers={'If-Match':f'"{second["version"]}"'})
        assert removed.status_code==200 and removed.json()['photo'] is None
        assert c.get(f'/api/posts/{row.id}/photo').status_code==404


def test_photo_only_updates_allow_matching_but_deny_ordered_demands(objects,as_user,db,business,post,user_a):
    owner=business(user_a);row=post(user_a,owner,status='matching')
    with as_user(user_a) as c:
        photo=upload(c,row.id).json()['photo']
        db.refresh(row);assert row.status=='matching'
        row.status='ordered';db.add(row);db.commit()
        assert upload(c,row.id,photo['version']).status_code==409
        assert c.delete(f'/api/posts/{row.id}/photo',headers={'If-Match':f'"{photo["version"]}"'}).status_code==409


@pytest.mark.parametrize('spelling',['{id}','+{id}','%20{id}%20','{id}.0'])
def test_raw_photo_body_is_bounded_before_form_parsing_without_content_length(objects,as_user,business,post,user_a,spelling):
    owner=business(user_a);row=post(user_a,owner)
    with as_user(user_a) as c:
        response=c.post('/api/posts/'+spelling.format(id=row.id)+'/photo',headers={'If-Match':'"none"','Content-Type':'multipart/form-data; boundary=x'},
            content=(b'x'*65536 for _ in range(82)))
        assert response.status_code==413


def test_extra_files_fields_and_invalid_image_are_rejected_and_attempts_count(objects,as_user,db,business,post,user_a):
    owner=business(user_a);row=post(user_a,owner)
    with as_user(user_a) as c:
        result=c.post(f'/api/posts/{row.id}/photo',headers={'If-Match':'"none"'},
            files=[('file',('x.png',png(),'image/png')),('file',('y.png',png(),'image/png'))])
        assert result.status_code in {400,422}
        assert c.post(f'/api/posts/{row.id}/photo',headers={'If-Match':'"none"'},data={'path':'../foreign'},files={'file':('x.png',png(),'image/png')}).status_code in {400,422}
        for _ in range(18):assert upload(c,row.id,data=b'corrupt').status_code==422
        response=upload(c,row.id)
        assert response.status_code==429 and int(response.headers['retry-after'])>0
    assert db.exec(select(AdmissionWindow).where(AdmissionWindow.action=='photo')).one().count==20
    assert len(db.exec(select(PostPhotoAsset)).all())==0


def test_mismatched_asset_association_is_not_serialized_or_served(objects,as_user,db,business,post,user_a):
    owner=business(user_a,verified=True)
    first=post(user_a,owner,visibility='public');second=post(user_a,owner,visibility='public')
    with as_user(user_a) as c:photo=upload(c,second.id).json()['photo']
    first.photo_asset_id=UUID(photo['version'])
    db.add(first);db.commit()
    with as_user(user_a) as c:
        assert c.get(f'/api/posts/{first.id}').json()['photo'] is None
        assert c.get(f'/api/posts/{first.id}/photo').status_code==404
        listed=c.get('/api/posts').json()['items']
    assert next(item for item in listed if item['id']==first.id)['photo'] is None
