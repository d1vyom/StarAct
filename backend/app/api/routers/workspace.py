"""SQL-scoped owned entities; account identity never changes with phone."""
from fastapi import APIRouter, Depends, Query
from sqlmodel import Session, select
from app.api.deps import require_user
from app.api.serializers import business_out, partner_out, page_rows
from app.core.db import get_session
from app.models import Business, TransportPartner
from app.services.identity import Principal

router = APIRouter(prefix='/api/workspace', tags=['workspace'])


@router.get('/businesses')
def businesses(page: int = Query(1, ge=1), page_size: int = Query(20, ge=1, le=100), principal: Principal = Depends(require_user), session: Session = Depends(get_session)):
    return page_rows(session, select(Business).where(Business.owner_id == principal.user_id).order_by(Business.created_at.desc(), Business.id.desc()), page, page_size, business_out)


@router.get('/vehicles')
def vehicles(page: int = Query(1, ge=1), page_size: int = Query(20, ge=1, le=100), principal: Principal = Depends(require_user), session: Session = Depends(get_session)):
    return page_rows(session, select(TransportPartner).where(TransportPartner.owner_id == principal.user_id).order_by(TransportPartner.created_at.desc(), TransportPartner.id.desc()), page, page_size, partner_out)
