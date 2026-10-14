"""Owner-only cover changes with durable staging, optimistic versions and fenced cleanup."""
from datetime import timedelta, timezone
from uuid import UUID, uuid4

from fastapi import HTTPException
from sqlalchemy import and_, or_, update, delete, exists
from sqlalchemy.exc import SQLAlchemyError
from sqlmodel import Session, select
from app.core.db import _get_engine
from app.models import RFQ, Business, PostPhotoAsset, utcnow
from app.services.identity import Principal
from app.services.authorization import require_verified_business
from app.services.admission import consume_quota
from app.services.photo_processing import NormalizedPhoto
from app.services import photo_storage as storage


def _current(session: Session, post_id: int, principal: Principal, expected_version: str) -> RFQ:
    row = session.exec(select(RFQ).where(RFQ.id == post_id, RFQ.owner_id == principal.user_id)
        .with_for_update().execution_options(populate_existing=True)).first()
    if not row:
        raise HTTPException(404, 'Post not found')
    business = session.exec(select(Business).where(Business.id == (row.business_id or row.buyer_id),
        Business.owner_id == principal.user_id).with_for_update().execution_options(populate_existing=True)).first()
    if not business:
        raise HTTPException(404, 'Post not found')
    if row.kind == 'demand' and row.status == 'ordered':
        raise HTTPException(409, 'Manage the linked order before changing this photo.')
    if row.visibility == 'public' and row.post_state == 'open':
        require_verified_business(business, 'supplier' if row.kind == 'supply' else 'buyer')
    if str(row.photo_asset_id or 'none') != expected_version:
        raise HTTPException(409, 'The photo changed. Refresh this listing before trying again.')
    return row


def admit_photo_upload(session: Session, post_id: int, principal: Principal, expected_version: str) -> None:
    try:
        _current(session, post_id, principal, expected_version)
        consume_quota(session, principal.user_id, 'photo', 20, 3600)
        session.commit()
    except Exception:
        session.rollback()
        raise


def _queue_cleanup(session: Session, asset_id: UUID, values: dict | None = None) -> None:
    """Do not erase an activation whose commit succeeded before an ambiguous failure."""
    session.rollback()
    try:
        asset = session.exec(select(PostPhotoAsset).where(PostPhotoAsset.id == asset_id)
            .with_for_update().execution_options(populate_existing=True)).first()
        if session.exec(select(RFQ.id).where(RFQ.photo_asset_id == asset_id)).first() is not None:
            session.rollback()
            return
        if asset is None and values:
            asset = PostPhotoAsset(**values)
        if asset:
            asset.state = 'cleanup'; asset.next_attempt_at = utcnow()
            asset.cleanup_started_at = None; session.add(asset)
        session.commit()
    except SQLAlchemyError:
        # The original committed staging row is recoverable when DB service returns.
        session.rollback()


def replace_photo(session: Session, post_id: int, principal: Principal, expected_version: str,
    image: NormalizedPhoto) -> PostPhotoAsset:
    try:
        _current(session, post_id, principal, expected_version)
        asset_id = uuid4()
        values = dict(id=asset_id, post_id=post_id, object_key=f'posts/{post_id}/{asset_id.hex}.webp',
            width=image.width, height=image.height, byte_size=len(image.data), lease_until=utcnow()+timedelta(minutes=15))
        session.add(PostPhotoAsset(**values)); session.commit()
    except Exception:
        session.rollback()
        raise
    try:
        storage.put_photo(values['object_key'], image.data)
        row = _current(session, post_id, principal, expected_version)
        asset = session.exec(select(PostPhotoAsset).where(PostPhotoAsset.id == asset_id)
            .with_for_update().execution_options(populate_existing=True)).first()
        if not asset or asset.state != 'staged' or asset.lease_until.replace(tzinfo=timezone.utc) <= utcnow():
            raise HTTPException(409, 'This upload expired. Refresh the listing and try again.')
        previous = row.photo_asset_id
        row.photo_asset_id = asset_id; asset.state = 'active'
        session.add(row); session.add(asset)
        if previous:
            session.execute(update(PostPhotoAsset).where(PostPhotoAsset.id == previous).values(
                state='cleanup', next_attempt_at=utcnow(), cleanup_started_at=None))
        session.commit(); session.refresh(asset)
        return asset
    except Exception as error:
        _queue_cleanup(session, asset_id, values)
        if isinstance(error, SQLAlchemyError):
            raise HTTPException(503, 'Could not finish the photo update. Refresh the listing before retrying.') from None
        raise


def remove_photo(session: Session, post_id: int, principal: Principal, expected_version: str) -> None:
    try:
        row = _current(session, post_id, principal, expected_version)
        previous = row.photo_asset_id
        row.photo_asset_id = None; session.add(row)
        if previous:
            session.execute(update(PostPhotoAsset).where(PostPhotoAsset.id == previous).values(
                state='cleanup', next_attempt_at=utcnow(), cleanup_started_at=None))
        session.commit()
    except Exception:
        session.rollback()
        raise


def cleanup_photos(limit: int = 20, retry_failed: bool = False) -> dict[str, int]:
    if not 1 <= limit <= 20:
        raise ValueError('Photo cleanup limit must be between 1 and 20')
    result = {'processed': 0, 'deleted': 0, 'failed': 0}
    for _ in range(limit):
        now = utcnow()
        with Session(_get_engine()) as session:
            due = or_(and_(PostPhotoAsset.state == 'staged', PostPhotoAsset.lease_until <= now),
                and_(PostPhotoAsset.state == 'cleanup',
                    or_(PostPhotoAsset.next_attempt_at.is_(None), PostPhotoAsset.next_attempt_at <= now),
                    or_(PostPhotoAsset.cleanup_started_at.is_(None), PostPhotoAsset.cleanup_started_at < now-timedelta(seconds=60))))
            if retry_failed:
                due = or_(due, PostPhotoAsset.state == 'failed')
            asset = session.exec(select(PostPhotoAsset).where(due).order_by(PostPhotoAsset.created_at, PostPhotoAsset.id)
                .limit(1).with_for_update(skip_locked=True)).first()
            if not asset:
                break
            result['processed'] += 1
            if session.exec(select(RFQ.id).where(RFQ.photo_asset_id == asset.id)).first() is not None:
                asset.state='active'; asset.cleanup_started_at=None; session.add(asset); session.commit()
                continue
            attempt = 1 if asset.state == 'failed' else asset.cleanup_attempts+1
            asset.state='cleanup'; asset.cleanup_attempts=attempt; asset.cleanup_started_at=now; asset.error=None
            asset_id, key = asset.id, asset.object_key
            session.add(asset); session.commit()
        failed = False
        try:
            storage.delete_photo(key)
        except Exception:
            failed = True
        with Session(_get_engine()) as session:
            fence = (PostPhotoAsset.id == asset_id, PostPhotoAsset.state == 'cleanup', PostPhotoAsset.cleanup_started_at == now,
                ~exists(select(RFQ.id).where(RFQ.photo_asset_id == asset_id)))
            if failed:
                changed=session.execute(update(PostPhotoAsset).where(*fence).values(
                    state='failed' if attempt >= 5 else 'cleanup', cleanup_started_at=None,
                    next_attempt_at=utcnow()+timedelta(seconds=60*2**(attempt-1)),
                    error='Photo cleanup unavailable. Retry locally.'))
                result['failed'] += changed.rowcount
            else:
                changed=session.execute(delete(PostPhotoAsset).where(*fence))
                result['deleted'] += changed.rowcount
            session.commit()
    return result
