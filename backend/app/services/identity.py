"""Verify managed identity; editable metadata never grants authority.

Locally verified JWTs remain valid until expiry, including after provider logout.
"""
from dataclasses import dataclass
from threading import Lock
from time import monotonic
from urllib.parse import urlsplit
from uuid import UUID

import httpx
import jwt
from fastapi import HTTPException

from app.core.config import settings


@dataclass(frozen=True)
class Principal:
    user_id: UUID
    session_id: UUID | None = None


_jwks_cache: dict[str, dict] = {}
_cache_lock = Lock()


def _issuer() -> str:
    origin = settings.supabase_url.rstrip('/')
    parsed = urlsplit(origin)
    if (not parsed.hostname or parsed.username or parsed.password or parsed.path or parsed.query or parsed.fragment
        or (parsed.scheme != 'https' and not (parsed.scheme == 'http' and parsed.hostname in {'localhost', '127.0.0.1', '::1'}))):
        raise HTTPException(503, 'Managed authentication is not configured')
    return origin + '/auth/v1'


def _signing_key(issuer: str, kid: str, algorithm: str):
    with _cache_lock:
        now = monotonic()
        entry = _jwks_cache.get(issuer)
        fresh = entry is not None and entry['expires'] > now
        key = next((key for key in entry['keys'] if key.get('kid') == kid), None) if fresh else None
        force = fresh and key is None and now - entry['forced_at'] >= 10
        if not fresh or force:
            try:
                response = httpx.get(issuer + '/.well-known/jwks.json', timeout=5, follow_redirects=False)
                response.raise_for_status()
                if len(response.content) > 65536:
                    raise ValueError('Oversize JWKS')
                keys = response.json()['keys']
                if not isinstance(keys, list) or len(keys) > 32 or not all(isinstance(k, dict) for k in keys):
                    raise ValueError('Invalid JWKS')
            except (httpx.HTTPError, ValueError, KeyError, TypeError):
                raise HTTPException(503, 'Identity provider unavailable. Retry sign-in shortly.') from None
            if len(_jwks_cache) >= 4 and issuer not in _jwks_cache:
                _jwks_cache.clear()
            entry = {'keys': keys, 'expires': now + 300, 'forced_at': now if force else 0}
            _jwks_cache[issuer] = entry
            key = next((key for key in keys if key.get('kid') == kid), None)
        if not key or key.get('alg') != algorithm or key.get('use', 'sig') != 'sig':
            raise jwt.InvalidTokenError('Unresolved signing key')
        return jwt.PyJWK.from_dict(key, algorithm=algorithm).key


def _legacy_claims(token: str, issuer: str) -> dict:
    # Unverified parsing is only an early rejection. Remote Auth provides authority.
    claims = jwt.decode(token, options={'verify_signature': False, 'verify_exp': True,
        'verify_iat': True, 'verify_nbf': True, 'verify_iss': True, 'verify_aud': True,
        'require': ['exp', 'iat', 'iss', 'aud', 'sub']},
        issuer=issuer, audience=settings.supabase_jwt_audience)
    if not settings.supabase_publishable_key:
        raise HTTPException(503, 'Managed authentication is not configured')
    try:
        response = httpx.get(issuer + '/user', headers={'apikey': settings.supabase_publishable_key,
            'Authorization': 'Bearer ' + token}, timeout=5, follow_redirects=False)
        if response.status_code in {401, 403}:
            raise jwt.InvalidTokenError('Provider rejected session')
        response.raise_for_status()
        user = response.json()
    except (httpx.HTTPError, ValueError):
        raise HTTPException(503, 'Identity provider unavailable. Retry sign-in shortly.') from None
    if (user.get('id') != claims.get('sub') or user.get('is_anonymous')
        or not (user.get('email_confirmed_at') or user.get('phone_confirmed_at'))):
        raise jwt.InvalidTokenError('Confirmed account required')
    return claims


def verify_access_token(token: str) -> Principal:
    issuer = _issuer()
    try:
        if not token or len(token) > 16384:
            raise jwt.InvalidTokenError('Invalid token size')
        header = jwt.get_unverified_header(token)
        algorithm = header.get('alg')
        if algorithm == 'HS256' and settings.supabase_allow_legacy_hs256:
            claims = _legacy_claims(token, issuer)
        elif algorithm in {'ES256', 'RS256'} and algorithm in settings.supabase_jwt_algorithms:
            kid = header.get('kid')
            if not isinstance(kid, str) or not kid or len(kid) > 200:
                raise jwt.InvalidTokenError('Missing signing key')
            key = _signing_key(issuer, kid, algorithm)
            claims = jwt.decode(token, key, algorithms=[algorithm], issuer=issuer,
                audience=settings.supabase_jwt_audience,
                options={'require': ['exp', 'iat', 'iss', 'aud', 'sub']})
        else:
            raise jwt.InvalidTokenError('Disallowed algorithm')
        if claims.get('role') != 'authenticated' or claims.get('is_anonymous'):
            raise jwt.InvalidTokenError('Managed account required')
        return Principal(UUID(claims['sub']), UUID(claims['session_id']) if claims.get('session_id') else None)
    except (jwt.PyJWTError, ValueError, TypeError, KeyError, AttributeError):
        raise HTTPException(401, 'Invalid or expired access token. Sign in again.') from None
