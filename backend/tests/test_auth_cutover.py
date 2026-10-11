from sqlmodel import select
from app.models import OtpCode, PhoneSession


def test_legacy_auth_returns_gone_without_issuing_secrets(client,db):
    for path,payload in [('request-otp',{'phone':'9876543210'}),('verify-otp',{'phone':'9876543210','code':'123456'})]:
        r=client.post('/api/auth/'+path,json=payload)
        assert r.status_code==410,r.text
        assert 'sign in' in r.json()['detail'].lower()
        assert 'demo_code' not in r.text and 'token' not in r.json()
    assert client.get('/api/auth/session',headers={'X-Session-Token':'legacy'}).status_code==410
    assert not db.exec(select(OtpCode)).all() and not db.exec(select(PhoneSession)).all()


def test_legacy_phone_authority_cannot_access_owned_paths_or_claim(client):
    headers={'X-Session-Token':'forged','X-Phone':'9876543210'}
    for path in ['/api/workspace/overview','/api/workspace/businesses','/api/workspace/orders','/api/workspace/jobs','/api/auth/me']:
        assert client.get(path,headers=headers).status_code==401
    assert client.post('/api/businesses/1/claim',headers=headers,json={'phone':'9876543210'}).status_code==404


def test_confirmed_managed_identity_still_owns_its_workspace(as_user,user_a,business):
    row=business(user_a)
    with as_user(user_a) as client:
        assert client.get('/api/auth/me').json()['user_id']==str(user_a)
        assert client.get('/api/workspace/businesses').json()['items'][0]['id']==row.id
