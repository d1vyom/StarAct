"""Owned business setup and verified, privacy-aware public discovery."""
from fastapi import APIRouter, BackgroundTasks, Depends, Header, HTTPException, Query
from pydantic import ValidationError
from sqlmodel import Session, select, or_
from app.api.deps import assert_admin, require_admin, require_user
from app.api.serializers import business_out, public_business_out, page_rows, order_out
from app.core.db import get_session
from app.models import Business, Order
from app.schemas import BusinessCreate, BusinessPatch, BusinessOut, PublicBusiness
from app.services.authorization import require_owned_business
from app.services.categories import CATEGORIES
from app.services.identity import Principal
from app.tasks import generate_business_embedding

router = APIRouter(tags=['businesses'])


@router.get('/api/categories')
def categories():
    return [{'key': key, 'label': label} for key, label in CATEGORIES.items()]


@router.get('/api/businesses', response_model=None)
def list_businesses(view: str = 'buyer', q: str = Query('', max_length=120), category: str = '',
    locality: str = Query('', max_length=120), capability: str = '', page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100), x_admin_token: str | None = Header(None), session: Session = Depends(get_session)):
    stmt = select(Business).order_by(Business.name, Business.id)
    if view == 'admin':
        assert_admin(x_admin_token)
        serialize = business_out
    elif view == 'buyer':
        stmt = stmt.where(Business.verification_state == 'verified')
        serialize = public_business_out
    else:
        raise HTTPException(422, 'Unknown directory view')
    if category:
        if category not in CATEGORIES: raise HTTPException(422, 'Choose a supported category')
        stmt = stmt.where(Business.category == category)
    if capability:
        if capability not in {'buyer', 'supplier', 'both'}: raise HTTPException(422, 'Unknown capability')
        stmt = stmt.where(Business.type.in_([capability, 'both']))
    if q: stmt = stmt.where(or_(Business.name.contains(q, autoescape=True), Business.description.contains(q, autoescape=True)))
    if locality: stmt = stmt.where(Business.locality.contains(locality, autoescape=True))
    return page_rows(session, stmt, page, page_size, serialize)


@router.get('/api/businesses/by-phone')
def retired_phone_lookup():
    raise HTTPException(410, 'Phone lookup is retired. Sign in to view your businesses.')


@router.get('/api/businesses/{business_id}', response_model=PublicBusiness)
def get_business(business_id: int, session: Session = Depends(get_session)):
    row = session.get(Business, business_id)
    if not row or row.verification_state != 'verified': raise HTTPException(404, 'Business not found')
    return public_business_out(row)


@router.post('/api/businesses', response_model=BusinessOut)
def create_business(payload: BusinessCreate, background: BackgroundTasks, principal: Principal = Depends(require_user), session: Session = Depends(get_session)):
    row = Business(**payload.model_dump(), owner_id=principal.user_id, verification_state='unverified', source='manual')
    session.add(row); session.commit(); session.refresh(row)
    if row.type in {'supplier', 'both'}: background.add_task(generate_business_embedding, row.id)
    return business_out(row)


@router.patch('/api/businesses/{business_id}', response_model=BusinessOut)
def edit_business(business_id: int, payload: BusinessPatch, background: BackgroundTasks, principal: Principal = Depends(require_user), session: Session = Depends(get_session)):
    row = require_owned_business(session, business_id, principal)
    changes = payload.model_dump(exclude_unset=True)
    try:
        BusinessCreate.model_validate({**{name: getattr(row, name) for name in BusinessCreate.model_fields}, **changes})
    except ValidationError:
        raise HTTPException(422, 'Check the business fields and paired coordinates') from None
    material = {'name', 'phone', 'address', 'locality', 'gst_number', 'category', 'type', 'lat', 'lng'}
    if any(name in material and getattr(row, name) != value for name, value in changes.items()): row.verification_state = 'unverified'
    for name, value in changes.items(): setattr(row, name, value)
    session.add(row); session.commit(); session.refresh(row)
    if row.type in {'supplier', 'both'}: background.add_task(generate_business_embedding, row.id)
    return business_out(row)


@router.post('/api/businesses/{business_id}/verify', response_model=BusinessOut, dependencies=[Depends(require_admin)])
def verify_business(business_id: int, background: BackgroundTasks, session: Session = Depends(get_session)):
    row = session.get(Business, business_id)
    if not row: raise HTTPException(404, 'Business not found')
    row.verification_state = 'contacted' if row.verification_state == 'verified' else 'verified'
    session.add(row); session.commit(); session.refresh(row)
    if row.type in {'supplier', 'both'} and row.verification_state == 'verified': background.add_task(generate_business_embedding, row.id)
    return business_out(row)


@router.get('/api/supplier/workspace')
def legacy_workspace(principal: Principal = Depends(require_user), session: Session = Depends(get_session)):
    rows = session.exec(select(Business).where(Business.owner_id == principal.user_id).order_by(Business.id).limit(100)).all()
    ids = [row.id for row in rows]
    orders = session.exec(select(Order).where(Order.supplier_id.in_(ids), Order.needs_review == False).order_by(Order.created_at.desc()).limit(20)).all()
    return {'businesses': [business_out(row) for row in rows], 'orders': [order_out(row, session) for row in orders], 'matches': []}
