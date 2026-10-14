"""Owned supply/demand posts and bounded, retryable matching."""
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from sqlmodel import Session, select, or_
from sqlalchemy import update, delete
from app.api.deps import require_user, optional_user
from app.core.db import get_session
from app.models import Business, RFQ, Match, utcnow
from app.schemas import PostCreate, PostPatch
from app.services.identity import Principal
from app.services.authorization import require_owned_business, require_verified_business
from app.services.admission import consume_quota
from app.services.categories import CATEGORIES
from app.services.marketplace import public_posts, owned_posts, post_out, post_page, owned_post, post_business, matching_expired, current_photo
from app.tasks import generate_rfq_embedding_and_matches
from app.api.routers.rfq import matches as legacy_matches

router = APIRouter(tags=['marketplace'])


@router.get('/api/posts')
def list_posts(kind: str = '', category: str = '', locality: str = Query('',max_length=120), q: str = Query('',max_length=120), business_id: int | None = None,
    page: int = Query(1,ge=1), page_size: int = Query(20,ge=1,le=100), session: Session = Depends(get_session)):
    statement = public_posts().order_by(RFQ.created_at.desc(),RFQ.id.desc())
    if kind:
        if kind not in {'supply','demand'}: raise HTTPException(422,'Choose supply or demand')
        statement = statement.where(RFQ.kind == kind)
    if category:
        if category not in CATEGORIES: raise HTTPException(422,'Choose a supported category')
        statement = statement.where(RFQ.category == category)
    if locality: statement = statement.where(RFQ.locality.contains(locality,autoescape=True))
    if q: statement = statement.where(or_(RFQ.title.contains(q,autoescape=True),RFQ.description.contains(q,autoescape=True)))
    if business_id is not None: statement = statement.where(RFQ.business_id == business_id)
    return post_page(session,statement,page,page_size)


@router.get('/api/workspace/posts')
def own_posts(page: int = Query(1,ge=1),page_size: int = Query(20,ge=1,le=100), principal: Principal = Depends(require_user), session: Session = Depends(get_session)):
    return post_page(session,owned_posts(principal).order_by(RFQ.created_at.desc(),RFQ.id.desc()),page,page_size,True)


@router.post('/api/posts')
def create_post(payload: PostCreate, background: BackgroundTasks, principal: Principal = Depends(require_user), session: Session = Depends(get_session)):
    business = require_owned_business(session,payload.business_id,principal)
    capability = 'supplier' if payload.kind == 'supply' else 'buyer'
    if business.type not in {capability,'both'}: raise HTTPException(409,'Update your business activity before posting')
    if payload.visibility == 'public': require_verified_business(business,capability)
    consume_quota(session,principal.user_id,'post',20,3600)
    match = payload.kind == 'demand' and business.verification_state == 'verified'
    row = RFQ(**payload.model_dump(),owner_id=principal.user_id,buyer_id=business.id if payload.kind == 'demand' else None,
        buyer_name=business.name,phone=business.phone,status='matching' if match else 'draft',matching_started_at=utcnow() if match else None)
    session.add(row); session.commit(); session.refresh(row)
    if match: background.add_task(generate_rfq_embedding_and_matches,row.id)
    return post_out(row,business,True)


@router.get('/api/posts/{post_id}')
def get_post(post_id: int, principal: Principal | None = Depends(optional_user), session: Session = Depends(get_session)):
    row = session.get(RFQ,post_id)
    if principal and row and session.exec(owned_posts(principal).where(RFQ.id == post_id)).first():
        return post_out(row,session.get(Business,row.business_id or row.buyer_id),True,current_photo(session,row))
    row = session.exec(public_posts().where(RFQ.id == post_id)).first()
    if not row: raise HTTPException(404,'Post not found')
    return post_out(row,session.get(Business,row.business_id),False,current_photo(session,row))


@router.patch('/api/posts/{post_id}')
def edit_post(post_id: int, payload: PostPatch, background: BackgroundTasks, principal: Principal = Depends(require_user), session: Session = Depends(get_session)):
    row = owned_post(session,post_id,principal)
    changes = payload.model_dump(exclude_unset=True)
    if any(value is None and key != 'indicative_price' for key,value in changes.items()): raise HTTPException(422,'Post fields cannot be empty')
    if row.status == 'matching': raise HTTPException(409,'Matching is in progress. Refresh shortly.')
    if row.status == 'ordered': raise HTTPException(409,'Manage the linked order before changing this demand')
    verified = changes.get('visibility',row.visibility) == 'public' and changes.get('post_state',row.post_state) == 'open'
    business = post_business(session,row,principal,verified)
    for key,value in changes.items(): setattr(row,key,value)
    # Editing invalidates old matches; a new matching attempt is explicit and quota-bound.
    if {'description','category','quantity','unit'} & changes.keys():
        row.status='draft'; row.matching_error=None
        session.execute(delete(Match).where(Match.rfq_id == row.id))
    session.add(row); session.commit(); session.refresh(row)
    return post_out(row,business,True,current_photo(session,row))


@router.post('/api/posts/{post_id}/rematch')
def rematch(post_id: int, background: BackgroundTasks, principal: Principal = Depends(require_user), session: Session = Depends(get_session)):
    row = owned_post(session,post_id,principal); business=post_business(session,row,principal,True)
    if row.kind != 'demand' or row.post_state != 'open' or row.status == 'ordered' or (row.status == 'matching' and not matching_expired(row)): raise HTTPException(409,'This post is not ready for matching')
    consume_quota(session,principal.user_id,'rematch',10,3600)
    changed=session.execute(update(RFQ).where(RFQ.id == row.id,RFQ.status == row.status,RFQ.matching_started_at == row.matching_started_at).values(status='matching',matching_error=None,matching_started_at=utcnow()).execution_options(synchronize_session=False))
    if not changed.rowcount: raise HTTPException(409,'Matching already reserved. Refresh shortly.')
    session.commit(); session.refresh(row); background.add_task(generate_rfq_embedding_and_matches,row.id)
    return post_out(row,business,True,current_photo(session,row))


@router.get('/api/posts/{post_id}/matches')
def matches(post_id: int, principal: Principal = Depends(require_user), session: Session = Depends(get_session)):
    row=owned_post(session,post_id,principal)
    if row.kind != 'demand': raise HTTPException(409,'Only demands have supplier matches')
    return legacy_matches(post_id,principal,session)
