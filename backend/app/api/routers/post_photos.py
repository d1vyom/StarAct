"""Photo HTTP transport; byte limits precede multipart parsing and decoding."""
import re
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request
from fastapi.responses import JSONResponse, Response
from sqlmodel import Session, select
from starlette.concurrency import run_in_threadpool
from starlette.datastructures import UploadFile
from starlette.middleware.body_limit import RequestBodyLimitMiddleware
from app.api.deps import require_user, optional_user
from app.core.db import get_session
from app.models import RFQ, PostPhotoAsset
from app.services.identity import Principal
from app.services.marketplace import public_posts, owned_posts
from app.services.photo_processing import normalize_photo, MAX_INPUT_BYTES
from app.services import post_photos, photo_storage
from app.api.routers.marketplace import get_post

router = APIRouter(tags=['marketplace'])
# Match the router's entire segment; Pydantic accepts noncanonical integer spellings.
PHOTO_PATH = re.compile(r'/api/posts/[^/]+/photo\Z')


class PhotoRequestLimits:
    """Reuse Starlette's streamed-body cap only for the photo upload route."""
    def __init__(self, app):
        self.app = app
        self.upload = RequestBodyLimitMiddleware(app, max_body_size=MAX_INPUT_BYTES+65536)

    async def __call__(self, scope, receive, send):
        if scope['type'] != 'http' or not PHOTO_PATH.fullmatch(scope['path']):
            return await self.app(scope, receive, send)
        async def private_send(message):
            if message['type'] == 'http.response.start':
                excluded = {b'cache-control', b'x-content-type-options', b'vary'}
                headers = [(k,v) for k,v in message.get('headers',[]) if k.lower() not in excluded]
                message = {**message, 'headers': headers+[(b'cache-control',b'private, no-store'),
                    (b'x-content-type-options',b'nosniff'), (b'vary',b'Authorization')]}
            await send(message)
        await (self.upload if scope['method'] == 'POST' else self.app)(scope, receive, private_send)


def photo_version(request: Request) -> str:
    value = request.headers.get('if-match')
    if value is None:
        raise HTTPException(428, 'Refresh the listing before changing its photo.')
    if value == '"none"':
        return 'none'
    try:
        if len(value) != 38 or value[0] != '"' or value[-1] != '"':
            raise ValueError()
        return str(UUID(value[1:-1]))
    except ValueError:
        raise HTTPException(422, 'Invalid photo version. Refresh the listing.') from None


@router.post('/api/posts/{post_id}/photo')
async def upload_photo(post_id: int, request: Request, background: BackgroundTasks,
    principal: Principal = Depends(require_user), session: Session = Depends(get_session)):
    version = photo_version(request)
    await run_in_threadpool(post_photos.admit_photo_upload, session, post_id, principal, version)
    if request.headers.get('content-type','').split(';')[0].strip().lower() != 'multipart/form-data':
        raise HTTPException(415, 'Choose a photo using the upload control.')
    await request.body()  # Cached only after native ASGI size validation.
    async with request.form(max_files=1, max_fields=0, max_part_size=65536) as form:
        entries = list(form.multi_items())
        if len(entries) != 1 or entries[0][0] != 'file' or not isinstance(entries[0][1], UploadFile):
            raise HTTPException(422, 'Choose exactly one photo.')
        file = entries[0][1]
        image = await run_in_threadpool(normalize_photo, await file.read(MAX_INPUT_BYTES+1), file.content_type or '')
    background.add_task(post_photos.cleanup_photos, 1)
    try:
        await run_in_threadpool(post_photos.replace_photo, session, post_id, principal, version, image)
    except HTTPException as error:
        return JSONResponse({'detail': error.detail}, status_code=error.status_code,
            headers=error.headers, background=background)
    return await run_in_threadpool(_owned_response, session, post_id, principal)


def _owned_response(session: Session, post_id: int, principal: Principal):
    data = get_post(post_id, principal, session)
    session.commit()
    return data


@router.delete('/api/posts/{post_id}/photo')
def remove_photo(post_id: int, request: Request, background: BackgroundTasks,
    principal: Principal = Depends(require_user), session: Session = Depends(get_session)):
    post_photos.remove_photo(session, post_id, principal, photo_version(request))
    data = _owned_response(session, post_id, principal)
    background.add_task(post_photos.cleanup_photos, 1)
    return data


@router.get('/api/posts/{post_id}/photo')
def read_photo(post_id: int, v: str = '', principal: Principal | None = Depends(optional_user),
    session: Session = Depends(get_session)):
    row = session.exec(owned_posts(principal).where(RFQ.id == post_id)).first() if principal else None
    if row is None:
        row = session.exec(public_posts().where(RFQ.id == post_id)).first()
    asset = session.get(PostPhotoAsset, row.photo_asset_id) if row and row.photo_asset_id else None
    if not asset or asset.state != 'active' or asset.post_id != post_id or (v and v != str(asset.id)):
        raise HTTPException(404, 'Photo not found')
    key = asset.object_key
    session.commit()
    return Response(photo_storage.read_photo(key), media_type='image/webp')
