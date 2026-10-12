"""SQL-scoped owned entities; account identity never changes with phone."""
from fastapi import APIRouter, Depends, Query
from sqlmodel import Session, select, func
from sqlalchemy import or_
from app.api.deps import require_user
from app.api.serializers import business_out, partner_out, page_rows
from app.core.db import get_session
from app.models import Business, TransportPartner, RFQ, Inquiry, Order, Booking
from app.services.identity import Principal
from app.services.marketplace import owned_posts

router = APIRouter(prefix='/api/workspace', tags=['workspace'])


@router.get('/businesses')
def businesses(page: int = Query(1, ge=1), page_size: int = Query(20, ge=1, le=100), principal: Principal = Depends(require_user), session: Session = Depends(get_session)):
    return page_rows(session, select(Business).where(Business.owner_id == principal.user_id).order_by(Business.created_at.desc(), Business.id.desc()), page, page_size, business_out)


@router.get('/vehicles')
def vehicles(page: int = Query(1, ge=1), page_size: int = Query(20, ge=1, le=100), principal: Principal = Depends(require_user), session: Session = Depends(get_session)):
    return page_rows(session, select(TransportPartner).where(TransportPartner.owner_id == principal.user_id).order_by(TransportPartner.created_at.desc(), TransportPartner.id.desc()), page, page_size, partner_out)


@router.get('/overview')
def overview(principal:Principal=Depends(require_user),session:Session=Depends(get_session)):
    own=select(Business.id).where(Business.owner_id==principal.user_id)
    vehicles=select(TransportPartner.id).where(TransportPartner.owner_id==principal.user_id)
    def count(model,*conditions): return session.exec(select(func.count()).select_from(model).where(*conditions)).one()
    return dict(businesses=count(Business,Business.owner_id==principal.user_id),
        pending_businesses=count(Business,Business.owner_id==principal.user_id,Business.verification_state!='verified'),
        vehicles=count(TransportPartner,TransportPartner.owner_id==principal.user_id),
        pending_vehicles=count(TransportPartner,TransportPartner.owner_id==principal.user_id,TransportPartner.verified==False),
        posts=session.exec(select(func.count()).select_from(owned_posts(principal).subquery())).one(),
        inquiries=count(Inquiry,or_(Inquiry.post_business_id.in_(own),Inquiry.responding_business_id.in_(own))),
        buy_orders=count(Order,Order.needs_review==False,Order.buyer_id.in_(own)),
        sell_orders=count(Order,Order.needs_review==False,Order.supplier_id.in_(own)),
        jobs=session.exec(select(func.count()).select_from(Booking).join(Order,Order.id==Booking.order_id).where(Booking.transport_partner_id.in_(vehicles),Booking.needs_review==False,Order.needs_review==False)).one())
