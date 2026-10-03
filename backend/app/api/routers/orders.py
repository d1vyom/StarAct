"""Orders — a buyer confirms a supplier match. Trade pricing stays off-platform."""

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from app.api.serializers import order_out
from app.core.db import get_session
from app.models import Business, Order, RFQ
from app.schemas import OrderCreate, OrderOut

router = APIRouter(tags=["orders"])


@router.post("/api/orders", response_model=OrderOut)
def create_order(payload: OrderCreate, session: Session = Depends(get_session)) -> OrderOut:
    rfq = session.get(RFQ, payload.rfq_id)
    if not rfq:
        raise HTTPException(status_code=404, detail="RFQ not found")
    supplier = session.get(Business, payload.business_id)
    if not supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")
    if supplier.type != "supplier":
        raise HTTPException(status_code=400, detail="Selected business is not a supplier")
    if supplier.verification_state != "verified":
        raise HTTPException(status_code=400, detail="Supplier must be verified")
    existing = session.exec(
        select(Order).where(Order.rfq_id == rfq.id, Order.supplier_id == supplier.id)
    ).first()
    if existing:
        raise HTTPException(status_code=409, detail="Order already exists for this match")
    order = Order(rfq_id=rfq.id, supplier_id=supplier.id, buyer_id=rfq.buyer_id, status="confirmed")
    rfq.status = "ordered"
    session.add(rfq)
    session.add(order)
    session.commit()
    session.refresh(order)
    return order_out(order, session)


@router.get("/api/orders", response_model=list[OrderOut])
def list_orders(session: Session = Depends(get_session)) -> list[OrderOut]:
    rows = session.exec(select(Order).order_by(Order.created_at.desc())).all()
    return [order_out(o, session) for o in rows]


@router.get("/api/orders/{order_id}", response_model=OrderOut)
def get_order(order_id: int, session: Session = Depends(get_session)) -> OrderOut:
    order = session.get(Order, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return order_out(order, session)
