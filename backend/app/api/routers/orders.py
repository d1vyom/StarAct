"""Participant-only legacy orders; managed fulfillment replaces direct delivery."""
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlmodel import Session, select
from app.api.deps import require_user, require_admin
from app.api.serializers import order_out, page_rows
from app.core.db import get_session
from app.models import Business, Order, RFQ, Match, Booking, AdminAudit
from app.schemas import OrderCreate, OrderOut, OrderStatusUpdate
from app.services.identity import Principal
from app.services.authorization import require_owned_rfq, require_owned_business, require_order_participant, require_verified_business

router = APIRouter(tags=['orders'])
TRANSITIONS = {'confirmed': {'accepted', 'declined', 'cancelled'}, 'accepted': {'in_transit', 'declined', 'cancelled'}, 'in_transit': {'delivered'}, 'delivered': set(), 'declined': set(), 'cancelled': set()}
TERMINAL = {'delivered', 'declined', 'cancelled'}


def apply_transition(order: Order, target: str) -> Order:
    if target not in TRANSITIONS.get(order.status, set()): raise HTTPException(409, 'Invalid order transition')
    order.status = target
    field = {'accepted': 'accepted_at', 'declined': 'declined_at', 'cancelled': 'cancelled_at', 'delivered': 'delivered_at'}.get(target)
    if field: setattr(order, field, datetime.now(timezone.utc))
    return order


@router.post('/api/orders', response_model=OrderOut)
def create_order(payload: OrderCreate, principal: Principal = Depends(require_user), session: Session = Depends(get_session)):
    rfq = require_owned_rfq(session, payload.rfq_id, principal)
    buyer = require_owned_business(session, rfq.buyer_id, principal)
    supplier = session.get(Business, payload.business_id)
    if not supplier: raise HTTPException(404, 'Business not found')
    require_verified_business(buyer, 'buyer'); require_verified_business(supplier, 'supplier')
    if buyer.owner_id == supplier.owner_id: raise HTTPException(409, 'You cannot trade with your own business')
    if not session.exec(select(Match).where(Match.rfq_id == rfq.id, Match.business_id == supplier.id)).first(): raise HTTPException(409, 'Select a current verified match')
    if session.exec(select(Order).where(Order.rfq_id == rfq.id, Order.supplier_id == supplier.id, Order.status.not_in(TERMINAL))).first(): raise HTTPException(409, 'An active order already exists')
    row = Order(rfq_id=rfq.id, supplier_id=supplier.id, buyer_id=buyer.id, status='confirmed')
    rfq.status = 'ordered'; session.add(rfq); session.add(row); session.commit(); session.refresh(row)
    return order_out(row, session)


@router.get('/api/orders', dependencies=[Depends(require_admin)])
def list_orders(page: int = Query(1, ge=1), page_size: int = Query(20, ge=1, le=100), session: Session = Depends(get_session)):
    return page_rows(session, select(Order).order_by(Order.created_at.desc(), Order.id.desc()), page, page_size, lambda row: order_out(row, session))


@router.get('/api/orders/{order_id}', response_model=OrderOut)
def get_order(order_id: int, principal: Principal = Depends(require_user), session: Session = Depends(get_session)):
    row = session.get(Order, order_id); require_order_participant(session, row, principal)
    return order_out(row, session)


def participant_transition(session, order_id, principal, target, role):
    row = session.exec(select(Order).where(Order.id == order_id).with_for_update()).first()
    actual = require_order_participant(session, row, principal)
    if actual != role: raise HTTPException(403, 'This action belongs to the other participant')
    if target == 'accepted': require_verified_business(session.get(Business, row.supplier_id), 'supplier')
    apply_transition(row, target)
    if target in {'declined', 'cancelled'}:
        bookings = session.exec(select(Booking).where(Booking.order_id == row.id, Booking.status.in_(['requested', 'accepted']))).all()
        for booking in bookings:
            booking.status = 'cancelled'; booking.cancelled_at = datetime.now(timezone.utc); booking.cancelled_by = principal.user_id; session.add(booking)
        rfq = session.get(RFQ, row.rfq_id)
        if rfq: rfq.status = 'matched'; session.add(rfq)
    session.add(row); session.commit(); session.refresh(row)
    return order_out(row, session)


@router.post('/api/orders/{order_id}/accept', response_model=OrderOut)
def accept_order(order_id: int, principal: Principal = Depends(require_user), session: Session = Depends(get_session)):
    return participant_transition(session, order_id, principal, 'accepted', 'supplier')


@router.post('/api/orders/{order_id}/decline', response_model=OrderOut)
def decline_order(order_id: int, principal: Principal = Depends(require_user), session: Session = Depends(get_session)):
    return participant_transition(session, order_id, principal, 'declined', 'supplier')


@router.post('/api/orders/{order_id}/cancel', response_model=OrderOut)
def cancel_order(order_id: int, principal: Principal = Depends(require_user), session: Session = Depends(get_session)):
    return participant_transition(session, order_id, principal, 'cancelled', 'buyer')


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
