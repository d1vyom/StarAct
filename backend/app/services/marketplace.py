"""Post visibility and owner responses share one source of truth."""
from fastapi import HTTPException
from sqlmodel import Session, select
from app.models import Business, RFQ, PostPhotoAsset
from app.schemas import PhotoDescriptor
from app.api.serializers import public_business_out
from app.services.authorization import require_owned_business, require_verified_business
from sqlalchemy import func
from datetime import datetime, timezone, timedelta


def matching_expired(row):
    start=row.matching_started_at or row.created_at
    return row.status == 'matching' and start.replace(tzinfo=timezone.utc) < datetime.now(timezone.utc)-timedelta(minutes=5)


def public_posts():
    return select(RFQ).join(Business, Business.id == RFQ.business_id).where(
        RFQ.visibility == 'public', RFQ.post_state == 'open', Business.verification_state == 'verified',
        Business.owner_id.is_not(None), RFQ.owner_id == Business.owner_id)


def owned_posts(principal):
    return select(RFQ).join(Business, Business.id == func.coalesce(RFQ.business_id, RFQ.buyer_id)).where(
        RFQ.owner_id == principal.user_id, Business.owner_id == principal.user_id)


def owned_post(session, post_id, principal):
    row = session.exec(select(RFQ).where(RFQ.id == post_id, RFQ.owner_id == principal.user_id).with_for_update()).first()
    if not row: raise HTTPException(404, 'Post not found')
    require_owned_business(session, row.business_id or row.buyer_id, principal)
    return row


def post_business(session: Session, row: RFQ, principal, verified=False):
    business = require_owned_business(session, row.business_id or row.buyer_id, principal)
    if verified: require_verified_business(business, 'supplier' if row.kind == 'supply' else 'buyer')
    return business


def current_photo(session, row):
    return session.get(PostPhotoAsset, row.photo_asset_id) if row.photo_asset_id else None


def post_out(row, business, owner=False, photo_asset=None):
    data = {key: getattr(row,key) for key in ['id','kind','title','description','quantity','unit','category','visibility','locality','indicative_price','availability','post_state','created_at']}
    data['title'] = row.title or row.description[:160] or 'Business requirement'
    data['indicative_price'] = format(row.indicative_price, '.2f') if row.indicative_price is not None else None
    data['business'] = public_business_out(business) if business else None
    data['photo'] = None
    if photo_asset and photo_asset.id == row.photo_asset_id and photo_asset.post_id == row.id and photo_asset.state == 'active':
        data['photo'] = PhotoDescriptor(version=str(photo_asset.id),
            url=f'/api/backend/posts/{row.id}/photo?v={photo_asset.id}', width=photo_asset.width, height=photo_asset.height,
            alt=f"{data['title']} — photo provided by the business").model_dump()
    if owner:
        data.update(owner_id=row.owner_id, business_id=row.business_id or row.buyer_id, status=row.status, matching_error=row.matching_error)
        if matching_expired(row): data.update(status='failed', matching_error='Matching was interrupted. Retry to find suppliers.')
    return data


def post_page(session, statement, page, page_size, owner=False):
    total = session.scalar(select(func.count()).select_from(statement.order_by(None).subquery()))
    rows = session.exec(statement.offset((page-1)*page_size).limit(page_size)).all()
    ids = {row.business_id or row.buyer_id for row in rows}
    businesses = {b.id: b for b in session.exec(select(Business).where(Business.id.in_(ids))).all()} if ids else {}
    photo_ids = {row.photo_asset_id for row in rows if row.photo_asset_id}
    photos = {p.id: p for p in session.exec(select(PostPhotoAsset).where(PostPhotoAsset.id.in_(photo_ids))).all()} if photo_ids else {}
    return dict(items=[post_out(row,businesses.get(row.business_id or row.buyer_id),owner,photos.get(row.photo_asset_id)) for row in rows],total=total,page=page,page_size=page_size)
