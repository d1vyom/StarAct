import json
import time
from types import SimpleNamespace
from uuid import uuid4

import httpx
import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi import HTTPException

from app.core.config import settings
from app.services import identity


@pytest.fixture
def tokens(monkeypatch):
    monkeypatch.setattr(settings, 'supabase_url', 'https://project.invalid')
    monkeypatch.setattr(settings, 'supabase_publishable_key', 'public-test-key')
    private = ec.generate_private_key(ec.SECP256R1())
    key = json.loads(jwt.algorithms.ECAlgorithm.to_jwk(private.public_key()))
    key.update(kid='first', alg='ES256', use='sig')
    keys = [key]
    calls = []
    subject = uuid4()
    def get(url, **kwargs):
        calls.append(url)
        assert url == 'https://project.invalid/auth/v1/.well-known/jwks.json'
        return httpx.Response(200, json={'keys': keys}, request=httpx.Request('GET', url))
    monkeypatch.setattr(httpx, 'get', get)
    if hasattr(identity, '_jwks_cache'):
        identity._jwks_cache.clear()
    def issue(**claims):
        payload = {'iss': 'https://project.invalid/auth/v1', 'aud': 'authenticated', 'sub': str(subject), 'exp': int(time.time()) + 300, 'iat': int(time.time()), 'role': 'authenticated', 'session_id': str(uuid4())}
        payload.update(claims)
        return jwt.encode(payload, private, algorithm='ES256', headers={'kid': 'first'})
    return SimpleNamespace(issue=issue, subject=subject, key=key, keys=keys, calls=calls, private=private)


def test_missing_bearer_is_rejected(client):
    response = client.get('/api/auth/me')
    assert response.status_code == 401
    assert response.json()['detail']


def test_valid_subject_authenticates(tokens, client):
    response = client.get('/api/auth/me', headers={'Authorization': 'Bearer ' + tokens.issue()})
    assert response.status_code == 200
    assert response.json() == {'user_id': str(tokens.subject)}


@pytest.mark.parametrize('claims', [
    {'exp': 1}, {'iss': 'https://wrong.invalid/auth/v1'}, {'aud': 'service_role'},
    {'sub': 'not-a-uuid'}, {'session_id': 'malformed'}, {'role': 'service_role'},
    {'is_anonymous': True}, {'iat': int(time.time()) + 3600},
])
def test_invalid_claims_rejected(tokens, claims):
    with pytest.raises(HTTPException) as error:
        identity.verify_access_token(tokens.issue(**claims))
    assert error.value.status_code == 401


def test_editable_metadata_never_grants_authority(tokens):
    result = identity.verify_access_token(tokens.issue(user_metadata={'owner_id': str(uuid4()), 'role': 'admin'}))
    assert result.user_id == tokens.subject
    assert not hasattr(result, 'role')


def test_unknown_kid_and_forged_signature_rejected(tokens):
    for key, kid in [(ec.generate_private_key(ec.SECP256R1()), 'first'), (tokens.private, 'unknown')]:
        payload = jwt.decode(tokens.issue(), options={'verify_signature': False})
        forged = jwt.encode(payload, key, algorithm='ES256', headers={'kid': kid})
        with pytest.raises(HTTPException) as error:
            identity.verify_access_token(forged)
        assert error.value.status_code == 401


def test_hs256_and_none_not_accepted_as_asymmetric(tokens):
    claims = jwt.decode(tokens.issue(), options={'verify_signature': False})
    for algorithm, key in [('HS256', 'test-only-secret-at-least-32-bytes'), ('none', None)]:
        with pytest.raises(HTTPException) as error:
            identity.verify_access_token(jwt.encode(claims, key, algorithm=algorithm))
        assert error.value.status_code == 401


def test_missing_required_claim_rejected(tokens):
    claims = jwt.decode(tokens.issue(), options={'verify_signature': False})
    del claims['exp']
    token = jwt.encode(claims, tokens.private, algorithm='ES256', headers={'kid': 'first'})
    with pytest.raises(HTTPException):
        identity.verify_access_token(token)


def test_key_cache_and_rotation(tokens):
    identity.verify_access_token(tokens.issue())
    identity.verify_access_token(tokens.issue())
    assert len(tokens.calls) == 1
    rotated = ec.generate_private_key(ec.SECP256R1())
    jwk = json.loads(jwt.algorithms.ECAlgorithm.to_jwk(rotated.public_key()))
    jwk.update(kid='rotated', alg='ES256', use='sig')
    tokens.keys.append(jwk)
    claims = jwt.decode(tokens.issue(), options={'verify_signature': False})
    token = jwt.encode(claims, rotated, algorithm='ES256', headers={'kid': 'rotated'})
    assert identity.verify_access_token(token).user_id == tokens.subject
    assert len(tokens.calls) == 2


def test_provider_timeout_is_controlled(tokens, monkeypatch):
    def unavailable(*_, **__):
        raise httpx.TimeoutException('test provider timeout')
    monkeypatch.setattr(httpx, 'get', unavailable)
    with pytest.raises(HTTPException) as error:
        identity.verify_access_token(tokens.issue())
    assert error.value.status_code == 503


def test_missing_configuration_has_no_demo_fallback(tokens, monkeypatch):
    monkeypatch.setattr(settings, 'supabase_url', '')
    with pytest.raises(HTTPException) as error:
        identity.verify_access_token(tokens.issue())
    assert error.value.status_code == 503 and 'configured' in error.value.detail


def test_rsa_signature_is_verified(tokens):
    from cryptography.hazmat.primitives.asymmetric import rsa
    private = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    key = json.loads(jwt.algorithms.RSAAlgorithm.to_jwk(private.public_key()))
    key.update(kid='rsa', alg='RS256', use='sig')
    tokens.keys.append(key)
    claims = jwt.decode(tokens.issue(), options={'verify_signature': False})
    token = jwt.encode(claims, private, algorithm='RS256', headers={'kid': 'rsa'})
    assert identity.verify_access_token(token).user_id == tokens.subject


def test_legacy_hs256_requires_remote_confirmed_identity(tokens, monkeypatch):
    monkeypatch.setattr(settings, 'supabase_allow_legacy_hs256', True)
    calls = []
    def remote(url, **kwargs):
        calls.append(url)
        assert kwargs['headers']['apikey'] == 'public-test-key'
        return httpx.Response(200, json={'id': str(tokens.subject), 'email_confirmed_at': 'confirmed'}, request=httpx.Request('GET', url))
    monkeypatch.setattr(httpx, 'get', remote)
    claims = jwt.decode(tokens.issue(), options={'verify_signature': False})
    token = jwt.encode(claims, 'test-provider-secret-at-least-32-bytes', algorithm='HS256')
    assert identity.verify_access_token(token).user_id == tokens.subject
    assert calls == ['https://project.invalid/auth/v1/user']
    monkeypatch.setattr(httpx, 'get', lambda url, **_: httpx.Response(401, request=httpx.Request('GET', url)))
    with pytest.raises(HTTPException) as error:
        identity.verify_access_token(token)
    assert error.value.status_code == 401


def test_malformed_public_key_fails_closed(tokens):
    tokens.key['x'] = 'malformed'
    with pytest.raises(HTTPException) as error:
        identity.verify_access_token(tokens.issue())
    assert error.value.status_code in {401, 503}
