"""Fixed local private-bucket REST calls; storage authority never leaves this module."""
import re
import json
from time import monotonic
from urllib.parse import urlsplit

import httpx
from fastapi import HTTPException
from app.core.config import settings
from app.services.photo_processing import MAX_OUTPUT_BYTES

BUCKET = 'staract-post-photos'
TIMEOUT = httpx.Timeout(connect=3, read=10, write=10, pool=3)
KEY = re.compile(r'posts/[1-9][0-9]*/[0-9a-f]{32}\.webp\Z')


def storage_config() -> tuple[str, dict[str, str]]:
    try:
        url = urlsplit(settings.supabase_url)
        valid = (url.scheme in {'http', 'https'} and url.hostname in {'localhost', '127.0.0.1', '::1'}
            and not url.username and not url.password and url.path in {'', '/'} and not url.query and not url.fragment)
        if not valid or not settings.supabase_storage_key or (url.port is not None and url.port < 1):
            raise ValueError()
    except ValueError:
        raise HTTPException(503, 'Local photo storage is not configured.') from None
    key = settings.supabase_storage_key
    return settings.supabase_url.rstrip('/') + '/storage/v1', {'apikey': key, 'Authorization': f'Bearer {key}'}


def _key(key: str) -> str:
    if not KEY.fullmatch(key):
        raise HTTPException(404, 'Photo not found')
    return key


def _client():
    return httpx.Client(timeout=TIMEOUT, follow_redirects=False, trust_env=False)


def is_missing(response: httpx.Response, codes: set[str]) -> bool:
    """Storage's legacy REST envelope can carry semantic 404 inside HTTP 400."""
    if response.status_code == 404:
        return True
    if response.status_code != 400:
        return False
    data=bytearray();deadline=monotonic()+10
    for chunk in response.iter_bytes():
        if len(data)+len(chunk)>65536 or monotonic()>deadline:
            return False
        data.extend(chunk)
    try:
        value=json.loads(data)
        legacy={'NoSuchBucket':'Bucket not found','NoSuchKey':'Object not found'}
        return isinstance(value,dict) and (value.get('code') in codes or
            (str(value.get('statusCode'))=='404' and value.get('error') in {legacy[c] for c in codes}))
    except (ValueError,TypeError):
        return False


def put_photo(key: str, data: bytes) -> None:
    key = _key(key)
    base, headers = storage_config()
    if not data or len(data) > MAX_OUTPUT_BYTES:
        raise HTTPException(422, 'Choose a smaller photo.')
    try:
        with _client() as client, client.stream('POST', f'{base}/object/{BUCKET}/{key}', content=data,
                headers={**headers, 'Content-Type': 'image/webp', 'x-upsert': 'false'}) as response:
            response.raise_for_status()
    except httpx.HTTPError:
        raise HTTPException(503, 'Photo storage is unavailable. Your existing photo is preserved.') from None


def read_photo(key: str) -> bytes:
    key = _key(key)
    base, headers = storage_config()
    deadline = monotonic() + 10
    try:
        with _client() as client, client.stream('GET', f'{base}/object/authenticated/{BUCKET}/{key}',
                headers={**headers, 'Accept-Encoding': 'identity'}) as response:
            if is_missing(response, {'NoSuchKey','NoSuchBucket'}):
                raise HTTPException(404, 'Photo not found')
            response.raise_for_status()
            if (response.headers.get('content-type', '').split(';')[0] != 'image/webp'
                or response.headers.get('content-encoding', 'identity') != 'identity'):
                raise HTTPException(503, 'Photo unavailable. Retry shortly.')
            content = bytearray()
            for chunk in response.iter_bytes():
                if monotonic() > deadline or len(content) + len(chunk) > MAX_OUTPUT_BYTES:
                    raise HTTPException(503, 'Photo unavailable. Retry shortly.')
                content.extend(chunk)
            if content[:4] != b'RIFF' or content[8:12] != b'WEBP':
                raise HTTPException(503, 'Photo unavailable. Retry shortly.')
            return bytes(content)
    except httpx.HTTPError:
        raise HTTPException(503, 'Photo unavailable. Retry shortly.') from None


def delete_photo(key: str) -> None:
    key = _key(key)
    base, headers = storage_config()
    try:
        with _client() as client, client.stream('DELETE', f'{base}/object/{BUCKET}',
                json={'prefixes': [key]}, headers=headers) as response:
            if not is_missing(response, {'NoSuchKey','NoSuchBucket'}):
                response.raise_for_status()
    except httpx.HTTPError:
        raise HTTPException(503, 'Photo cleanup unavailable. Retry locally.') from None
