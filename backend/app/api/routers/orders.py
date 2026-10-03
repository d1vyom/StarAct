"""Orders — lifecycle, and the buyer confirming a supplier match.

Trade pricing stays off-platform; commission applies to the transport fee only.

Lifecycle (all transitions validated server-side):

    confirmed ──accept──▶ accepted ──booking──▶ in_transit ──deliver──▶ delivered
        │                     │
        └────cancel───────────┴───▶ cancelled        accepted ──decline──▶ declined

- `confirmed`  — buyer selected the supplier from matches (auto-created).
- `accepted`   — supplier confirmed they can fulfil (needs an OTP-proven
                 phone session matching the supplier's registered phone).
- `declined`   — supplier cannot fulfil. Terminal; RFQ returns to `matched`
                 so the buyer can pick another supplier.
- `in_transit` — set automatically when transport is booked.
- `delivered`  — buyer (or the team) confirms the goods arrived. Terminal.
- `cancelled`  — buyer cancelled before dispatch. Terminal.
"""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from app.api.routers.auth import require_phone_session
from app.api.serializers import order_out
from app.core.db import get_session
from app.models import Business, Order, RFQ
from app.schemas import OrderCreate, OrderOut, OrderStatusUpdate
from app.services.phone import normalize_phone

router = APIRouter(tags=["orders"])

# Legal transitions. Anything not listed here is a 409.
TRANSITIONS: dict[str, set[str]] = {
    "confirmed": {"accepted", "declined", "cancelled"},
    "accepted": {"in_transit", "declined", "cancelled"},
    "in_transit": {"delivered"},
    "delivered": set(),
    "declined": set(),
    "cancelled": set(),
}

STATUS_FIELDS = {
    "accepted": "accepted_at",
    "declined": "declined_at",
    "delivered": "delivered_at",
    "cancelled": "cancelled_at",
}

TERMINAL = {"delivered", "declined", "cancelled"}


def apply_transition(order: Order, target: str) -> Order:
    """Validate + apply one lifecycle move. Raises 409 on illegal transitions."""
    target = target.strip().lower()
    if target not in TRANSITIONS:
        raise HTTPException(status_code=400, detail=f"Unknown status '{target}'")
    if target == order.status:
        raise HTTPException(status_code=409, detail=f"Order is already {target}")
    if target not in TRANSITIONS.get(order.status, set()):
        raise HTTPException(
            status_code=409,
            detail=f"Cannot move an order from '{order.status}' to '{target}'",
        )
    order.status = target
    field = STATUS_FIELDS.get(target)
    if field:
        setattr(order, field, datetime.now(timezone.utc))
    return order


def _supplier_owning_phone(session: Session, order: Order, phone: str) -> Business:
    """The supplier business on this order registered with `phone` — else 403."""
    supplier = session.get(Business, order.supplier_id)
    if not supplier or normalize_phone(supplier.phone) != phone:
        raise HTTPException(
            status_code=403,
            detail="Only the supplier who owns this order can do that",
        )
    return supplier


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
    if rfq.status == "ordered":
        existing = session.exec(
            select(Order).where(Order.rfq_id == rfq.id, Order.supplier_id == supplier.id)
        ).first()
        if existing:
            raise HTTPException(status_code=409, detail="Order already exists for this match")
    order = Order(
        rfq_id=rfq.id,
        supplier_id=supplier.id,
        buyer_id=rfq.buyer_id,
        status="confirmed",
    )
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


@router.post("/api/orders/{order_id}/accept", response_model=OrderOut)
def accept_order(
    order_id: int,
    session_row: object = Depends(require_phone_session),
    session: Session = Depends(get_session),
) -> OrderOut:
    """Supplier accepts. Requires an OTP session proven for their phone."""
    order = session.get(Order, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    _supplier_owning_phone(session, order, session_row.phone)
    apply_transition(order, "accepted")
    session.add(order)
    session.commit()
    session.refresh(order)
    return order_out(order, session)


@router.post("/api/orders/{order_id}/decline", response_model=OrderOut)
def decline_order(
    order_id: int,
    session_row: object = Depends(require_phone_session),
    session: Session = Depends(get_session),
) -> OrderOut:
    """Supplier declines; the RFQ returns to `matched` for another pick."""
    order = session.get(Order, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    _supplier_owning_phone(session, order, session_row.phone)
    apply_transition(order, "declined")
    rfq = session.get(RFQ, order.rfq_id)
    if rfq and rfq.status == "ordered":
        rfq.status = "matched"
        session.add(rfq)
    session.add(order)
    session.commit()
    session.refresh(order)
    return order_out(order, session)


@router.post("/api/orders/{order_id}/deliver", response_model=OrderOut)
def deliver_order(
    order_id: int,
    session_row: object = Depends(require_phone_session),
    session: Session = Depends(get_session),
) -> OrderOut:
    """Supplier confirms delivery once the goods reach the buyer."""
    order = session.get(Order, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    _supplier_owning_phone(session, order, session_row.phone)
    apply_transition(order, "delivered")
    session.add(order)
    session.commit()
    session.refresh(order)
    return order_out(order, session)


@router.post("/api/orders/{order_id}/cancel", response_model=OrderOut)
def cancel_order(
    order_id: int,
    session_row: object = Depends(require_phone_session),
    session: Session = Depends(get_session),
) -> OrderOut:
    """Buyer cancels before dispatch — phone must match the RFQ's buyer."""
    order = session.get(Order, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    rfq = session.get(RFQ, order.rfq_id)
    buyer_phone = (rfq.phone if rfq else "") or ""
    if normalize_phone(buyer_phone) != session_row.phone:
        raise HTTPException(
            status_code=403,
            detail="Only the buyer who posted this requirement can cancel it",
        )
    apply_transition(order, "cancelled")
    if rfq and rfq.status == "ordered":
        rfq.status = "matched"
        session.add(rfq)
    session.add(order)
    session.commit()
    session.refresh(order)
    return order_out(order, session)


@router.post("/api/orders/{order_id}/status", response_model=OrderOut)
def set_order_status(
    order_id: int,
    payload: OrderStatusUpdate,
    _session_row: object = Depends(require_phone_session),
    session: Session = Depends(get_session),
) -> OrderOut:
    """Generic transition endpoint (admin/team tooling) — same validation as above."""
    order = session.get(Order, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    apply_transition(order, payload.status)
    session.add(order)
    session.commit()
    session.refresh(order)
    return order_out(order, session)
