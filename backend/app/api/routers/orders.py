"""Participant-only legacy orders; managed fulfillment replaces direct delivery."""
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlmodel import Session, select
from app.api.deps import require_user, require_admin
from app.api.serializers import order_out, order_outputs, page_rows
from app.core.db import get_session
from app.models import Business, Order, RFQ, Inquiry, AdminAudit
from app.schemas import OrderCreate, SupplyOrderCreate, InquiryOrderCreate, OrderOut, OrderStatusUpdate
from app.services.identity import Principal
from app.services.authorization import require_order_participant

from app.services.orders import create_demand_order, create_supply_order, transition_order, TRANSITIONS
from app.services.inquiries import require_thread_participant

router = APIRouter(tags=['orders'])


def apply_transition(order: Order, target: str) -> Order:
    if target not in TRANSITIONS.get(order.status, set()): raise HTTPException(409, 'Invalid order transition')
    order.status = target
    field = {'accepted': 'accepted_at', 'declined': 'declined_at', 'cancelled': 'cancelled_at', 'delivered': 'delivered_at'}.get(target)
    if field: setattr(order, field, datetime.now(timezone.utc))
    return order


@router.post('/api/orders', response_model=OrderOut)
def create_order(payload: OrderCreate, principal: Principal=Depends(require_user), session: Session=Depends(get_session)):
    row=create_demand_order(session,principal,payload.rfq_id,payload.business_id,**payload.model_dump(exclude={'rfq_id','business_id'}))
    return order_out(row,session,principal)


@router.post('/api/orders/from-supply', response_model=OrderOut)
def from_supply(payload: SupplyOrderCreate, principal: Principal=Depends(require_user), session: Session=Depends(get_session)):
    row=create_supply_order(session,principal,payload.supply_id,payload.buyer_business_id,payload.agreed_quantity,
        agreed_amount=payload.agreed_amount,agreed_details=payload.agreed_details)
    return order_out(row,session,principal)


@router.post('/api/inquiries/{id}/orders', response_model=OrderOut)
def from_inquiry(id:int,payload:InquiryOrderCreate,principal:Principal=Depends(require_user),session:Session=Depends(get_session)):
    thread=session.get(Inquiry,id);actor=require_thread_participant(session,thread,principal)
    post=session.get(RFQ,thread.post_id)
    buyer_id=thread.responding_business_id if post.kind=='supply' else thread.post_business_id
    if actor.id!=buyer_id: raise HTTPException(403,'The buying business confirms the trade')
    terms=payload.model_dump()
    if post.kind=='supply':
        row=create_supply_order(session,principal,post.id,buyer_id,terms.pop('agreed_quantity'),**terms)
    else:
        row=create_demand_order(session,principal,post.id,thread.responding_business_id,**terms)
    return order_out(row,session,principal)


@router.get('/api/inquiries/{id}/orders')
def inquiry_orders(id:int,principal:Principal=Depends(require_user),session:Session=Depends(get_session)):
    require_thread_participant(session,session.get(Inquiry,id),principal)
    rows=session.exec(select(Order).where(Order.inquiry_id==id,Order.needs_review==False).order_by(Order.id.desc()).limit(20)).all()
    return [order_out(row,session,principal) for row in rows]


@router.get('/api/workspace/orders')
def participant_orders(role:str=Query('all',pattern='^(all|buy|sell)$'),page:int=Query(1,ge=1),page_size:int=Query(20,ge=1,le=100),principal:Principal=Depends(require_user),session:Session=Depends(get_session)):
    from sqlalchemy import or_
    owned=select(Business.id).where(Business.owner_id==principal.user_id)
    statement=select(Order).where(Order.needs_review==False,or_(Order.buyer_id.in_(owned),Order.supplier_id.in_(owned))).order_by(Order.created_at.desc(),Order.id.desc())
    if role!='all': statement=statement.where((Order.buyer_id if role=='buy' else Order.supplier_id).in_(owned))
    return page_rows(session,statement,page,page_size,None,many=lambda rows:order_outputs(rows,session,principal))


@router.get('/api/orders', dependencies=[Depends(require_admin)])
def list_orders(page: int = Query(1, ge=1), page_size: int = Query(20, ge=1, le=100), session: Session = Depends(get_session)):
    return page_rows(session, select(Order).order_by(Order.created_at.desc(), Order.id.desc()), page, page_size, None, many=lambda rows:order_outputs(rows,session))


@router.get('/api/orders/{order_id}', response_model=OrderOut)
def get_order(order_id: int, principal: Principal = Depends(require_user), session: Session = Depends(get_session)):
    row = session.get(Order, order_id); require_order_participant(session, row, principal)
    return order_out(row, session,principal)


@router.post('/api/orders/{order_id}/accept', response_model=OrderOut)
def accept_order(order_id: int, principal: Principal = Depends(require_user), session: Session = Depends(get_session)):
    return order_out(transition_order(session,principal,order_id,'accept'),session,principal)


@router.post('/api/orders/{order_id}/decline', response_model=OrderOut)
def decline_order(order_id: int, principal: Principal = Depends(require_user), session: Session = Depends(get_session)):
    return order_out(transition_order(session,principal,order_id,'decline'),session,principal)


@router.post('/api/orders/{order_id}/cancel', response_model=OrderOut)
def cancel_order(order_id: int, principal: Principal = Depends(require_user), session: Session = Depends(get_session)):
    return order_out(transition_order(session,principal,order_id,'cancel'),session,principal)


@router.post('/api/orders/{order_id}/deliver')
def retired_delivery(order_id: int, principal: Principal = Depends(require_user), session: Session = Depends(get_session)):
    require_order_participant(session, session.get(Order, order_id), principal)
    raise HTTPException(409, 'The assigned transporter records pickup and delivery')


@router.post('/api/orders/{order_id}/status', response_model=OrderOut, dependencies=[Depends(require_admin)])
def team_status(order_id: int, payload: OrderStatusUpdate, session: Session = Depends(get_session)):
    row = session.exec(select(Order).where(Order.id == order_id).with_for_update()).first()
    if not row: raise HTTPException(404, 'Order not found')
    apply_transition(row, payload.status)
    session.add(row); session.add(AdminAudit(action='order_status', entity_type='order', entity_id=row.id, reason=payload.reason))
    session.commit(); session.refresh(row)
    return order_out(row, session)
