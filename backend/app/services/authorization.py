"""Entity authorization uses persisted UUID ownership, never contact metadata."""
from typing import Literal
from fastapi import HTTPException
from sqlmodel import Session
from app.models import Business, RFQ, Order
from app.services.identity import Principal


def require_owned_business(session: Session, id: int, principal: Principal) -> Business:
    row = session.get(Business, id)
    if not row or row.owner_id != principal.user_id:
        raise HTTPException(404, 'Business not found')
    return row


def require_owned_rfq(session: Session, id: int, principal: Principal) -> RFQ:
    row = session.get(RFQ, id)
    if not row or row.owner_id != principal.user_id:
        raise HTTPException(404, 'Requirement not found')
    require_owned_business(session, row.business_id or row.buyer_id, principal)
    return row


def require_order_participant(session: Session, order: Order | None, principal: Principal) -> Literal['buyer', 'supplier']:
    if order and not order.needs_review:
        buyer = session.get(Business, order.buyer_id) if order.buyer_id else None
        supplier = session.get(Business, order.supplier_id)
        if buyer and buyer.owner_id == principal.user_id:
            return 'buyer'
        if supplier and supplier.owner_id == principal.user_id:
            return 'supplier'
    raise HTTPException(404, 'Order not found')


def require_verified_business(row: Business, capability: str):
    if not row or row.verification_state != 'verified' or not row.owner_id or row.type not in {capability, 'both'}:
        raise HTTPException(409, 'This action needs a verified business with the required capability')
