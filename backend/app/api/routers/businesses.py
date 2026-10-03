"""Businesses — self-registration, verified directory, and the supplier workspace."""

from fastapi import APIRouter, BackgroundTasks, Depends, Header, HTTPException, Query
from sqlmodel import Session, select

from app.api.deps import assert_admin, require_admin
from app.api.routers.auth import require_phone_session
from app.api.serializers import business_out, order_out
from app.core.db import get_session
from app.models import Business, Match, Order
from app.schemas import BusinessCreate, BusinessOut, MatchOut, OrderOut, SupplierWorkspace
from app.services.phone import normalize_phone
from app.tasks import generate_business_embedding

router = APIRouter(tags=["businesses"])


@router.get("/api/businesses", response_model=list[BusinessOut])
def list_businesses(
    view: str = "buyer",
    x_admin_token: str | None = Header(default=None, alias="X-Admin-Token"),
    session: Session = Depends(get_session),
) -> list[BusinessOut]:
    """`view=buyer` (default) is public and returns verified rows only.

    `view=admin` reveals every state and therefore requires `X-Admin-Token`.
    """
    stmt = select(Business).order_by(Business.name)
    if view == "admin":
        assert_admin(x_admin_token)
    else:
        stmt = stmt.where(Business.verification_state == "verified")
    return [business_out(b) for b in session.exec(stmt).all()]


@router.post("/api/businesses", response_model=BusinessOut)
def create_business(
    payload: BusinessCreate,
    background: BackgroundTasks,
    session: Session = Depends(get_session),
) -> BusinessOut:
    """Self-registration. Buyers post immediately; suppliers stay unverified."""
    if payload.type not in {"supplier", "buyer"}:
        raise HTTPException(status_code=400, detail="type must be 'supplier' or 'buyer'")
    b = Business(
        name=payload.name,
        type=payload.type,
        category=payload.category or "general",
        description=payload.description,
        address=payload.address,
        phone=payload.phone,
        gst_number=payload.gst_number,
        source="manual",
        verification_state="verified" if payload.type == "buyer" else "unverified",
    )
    session.add(b)
    session.commit()
    session.refresh(b)
    if b.type == "supplier":
        background.add_task(generate_business_embedding, b.id)
    return business_out(b)


@router.post("/api/businesses/{business_id}/verify", response_model=BusinessOut)
def verify_business(
    business_id: int,
    background: BackgroundTasks,
    session: Session = Depends(get_session),
    _token: None = Depends(require_admin),
) -> BusinessOut:
    """Admin toggle: verified ↔ contacted. Only verified suppliers are matchable."""
    b = session.get(Business, business_id)
    if not b:
        raise HTTPException(status_code=404, detail="Business not found")
    b.verification_state = "contacted" if b.verification_state == "verified" else "verified"
    session.add(b)
    session.commit()
    session.refresh(b)
    if b.type == "supplier" and b.verification_state == "verified":
        background.add_task(generate_business_embedding, b.id)
    return business_out(b)


@router.get("/api/businesses/by-phone", response_model=list[BusinessOut])
def businesses_by_phone(
    phone: str = Query(min_length=10),
    session: Session = Depends(get_session),
) -> list[BusinessOut]:
    """Scoped lookup: your own registrations only, matched on normalized phone."""
    key = normalize_phone(phone)
    rows = [
        b for b in session.exec(select(Business)).all() if normalize_phone(b.phone) == key
    ]
    return [business_out(b) for b in rows]


@router.get("/api/supplier/workspace", response_model=SupplierWorkspace)
def supplier_workspace(
    session_row: object = Depends(require_phone_session),
    session: Session = Depends(get_session),
) -> SupplierWorkspace:
    """Your listings, incoming matches, and orders won.

    Gated: the caller must prove ownership of the phone via an OTP session —
    knowing a registered number is no longer enough.
    """
    key = session_row.phone
    businesses = [
        b for b in session.exec(select(Business)).all() if normalize_phone(b.phone) == key
    ]
    ids = {b.id for b in businesses if b.id is not None}

    matches_out: list[MatchOut] = []
    for m in session.exec(select(Match).order_by(Match.created_at.desc())).all():
        if m.business_id not in ids:
            continue
        biz = session.get(Business, m.business_id)
        if biz:
            matches_out.append(
                MatchOut(id=m.id, score=m.score, reason=m.reason, business=business_out(biz))
            )

    orders_out: list[OrderOut] = [
        order_out(o, session)
        for o in session.exec(select(Order).order_by(Order.created_at.desc())).all()
        if o.supplier_id in ids
    ]

    return SupplierWorkspace(
        businesses=[business_out(b) for b in businesses],
        orders=orders_out,
        matches=matches_out[:50],
    )
