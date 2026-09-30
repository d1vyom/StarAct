"""StarAct API — FastAPI application entrypoint."""
import random

from fastapi import BackgroundTasks, Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlmodel import Session, select

from app import tasks
from app.config import settings
from app.db import create_db_and_tables, get_session
from app.embeddings import deserialize
from app.models import Booking, Business, Match, Order, RFQ, TransportPartner
from app.schemas import (
    AdminOverview,
    BookingCreate,
    BookingOut,
    BusinessClaim,
    BusinessCreate,
    BusinessOut,
    MatchOut,
    OrderCreate,
    OrderOut,
    OTPRequest,
    OTPVerify,
    RFQCreate,
    RFQOut,
    SessionInfo,
    TransportPartnerOut,
)
from app.seed import seed

app = FastAPI(title="StarAct API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin, "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup() -> None:
    create_db_and_tables()
    seed()  # no-op if already seeded


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok"}


# ---------------- Auth (simulated OTP — Onboarding.md flow, demo mode) ----------------

_otp_store: dict[str, str] = {}


@app.post("/api/auth/request-otp", response_model=dict)
def request_otp(payload: OTPRequest) -> dict:
    code = f"{random.randint(100000, 999999)}"
    _otp_store[payload.phone] = code
    # Demo mode: return the code in the response instead of sending an SMS.
    return {"message": "OTP generated (demo mode)", "demo_code": code}


@app.post("/api/auth/verify-otp", response_model=SessionInfo)
def verify_otp(payload: OTPVerify) -> SessionInfo:
    expected = _otp_store.get(payload.phone)
    if not expected or expected != payload.code:
        raise HTTPException(status_code=400, detail="Invalid or expired OTP")
    del _otp_store[payload.phone]
    role = "admin" if payload.phone.endswith("0000") else "buyer"
    return SessionInfo(phone=payload.phone, role=role)


# ---------------- Businesses ----------------


def _business_out(b: Business) -> BusinessOut:
    return BusinessOut(
        id=b.id, name=b.name, type=b.type, category=b.category, description=b.description,
        address=b.address, phone=b.phone, verification_state=b.verification_state,
        source=b.source, gst_number=b.gst_number, created_at=b.created_at,
    )


@app.get("/api/businesses", response_model=list[BusinessOut])
def list_businesses(view: str = "buyer", session: Session = Depends(get_session)) -> list[BusinessOut]:
    """view=buyer → verified only (Data.md); view=admin → all states."""
    stmt = select(Business).order_by(Business.name)
    if view != "admin":
        stmt = stmt.where(Business.verification_state == "verified")
    return [_business_out(b) for b in session.exec(stmt).all()]


@app.post("/api/businesses", response_model=BusinessOut)
def create_business(payload: BusinessCreate, session: Session = Depends(get_session)) -> BusinessOut:
    b = Business(
        name=payload.name, type=payload.type, category=payload.category,
        description=payload.description, address=payload.address, phone=payload.phone,
        gst_number=payload.gst_number, source="manual",
        verification_state="verified" if payload.type == "buyer" else "unverified",
    )
    session.add(b)
    session.commit()
    session.refresh(b)
    if b.type == "supplier":
        # Embed listing at creation time (Data.md step 3)
        tasks.generate_rfq_embedding_and_matches  # noqa: B018 — matching happens on RFQ; listing embed below
        from app.embeddings import embed, serialize
        b.embedding = serialize(embed(f"{b.category} supplier Meerut. {b.description} {b.name}"))
        session.add(b)
        session.commit()
    return _business_out(b)


@app.post("/api/businesses/{business_id}/claim", response_model=BusinessOut)
def claim_business(business_id: int, payload: BusinessClaim, session: Session = Depends(get_session)) -> BusinessOut:
    """Claim a seeded listing via phone verification (Onboarding.md step 3-5)."""
    b = session.get(Business, business_id)
    if not b:
        raise HTTPException(status_code=404, detail="Business not found")
    # Demo claim check: last 4 digits of stored phone must match provided phone
    if b.phone.replace(" ", "")[-4:] != payload.phone.replace(" ", "")[-4:]:
        raise HTTPException(status_code=403, detail="Phone does not match listing records")
    if payload.category:
        b.category = payload.category
    if payload.description:
        b.description = payload.description
    if payload.gst_number:
        b.gst_number = payload.gst_number
    b.verification_state = "verified"  # claimed + phone-verified → matchable
    from app.embeddings import embed, serialize
    b.embedding = serialize(embed(f"{b.category} supplier Meerut. {b.description} {b.name}"))
    session.add(b)
    session.commit()
    session.refresh(b)
    return _business_out(b)


@app.post("/api/businesses/{business_id}/verify", response_model=BusinessOut)
def verify_business(business_id: int, session: Session = Depends(get_session)) -> BusinessOut:
    """Admin action: mark a listing verified (or cycle contacted for outreach log)."""
    b = session.get(Business, business_id)
    if not b:
        raise HTTPException(status_code=404, detail="Business not found")
    b.verification_state = "verified" if b.verification_state != "verified" else "contacted"
    session.add(b)
    session.commit()
    session.refresh(b)
    return _business_out(b)


# ---------------- RFQ + matching (the centerpiece) ----------------


@app.post("/api/rfq", response_model=RFQOut)
def submit_rfq(payload: RFQCreate, background: BackgroundTasks, session: Session = Depends(get_session)) -> RFQOut:
    """Responds immediately; embedding + matching run in background (Data.md step 1-2)."""
    rfq = RFQ(
        description=payload.description, quantity=payload.quantity, category=payload.category,
        buyer_name=payload.buyer_name or "Guest Buyer", status="pending",
    )
    session.add(rfq)
    session.commit()
    session.refresh(rfq)
    background.add_task(tasks.generate_rfq_embedding_and_matches, rfq.id)
    return RFQOut(
        id=rfq.id, description=rfq.description, quantity=rfq.quantity, category=rfq.category,
        buyer_name=rfq.buyer_name, status=rfq.status, created_at=rfq.created_at,
    )


@app.get("/api/rfq/{rfq_id}/matches", response_model=list[MatchOut])
def get_matches(rfq_id: int, session: Session = Depends(get_session)) -> list[MatchOut]:
    rfq = session.get(RFQ, rfq_id)
    if not rfq:
        raise HTTPException(status_code=404, detail="RFQ not found")
    rows = session.exec(
        select(Match).where(Match.rfq_id == rfq_id).order_by(Match.score.desc())
    ).all()
    out: list[MatchOut] = []
    for m in rows[:10]:
        b = session.get(Business, m.business_id)
        if not b:
            continue
        out.append(MatchOut(
            id=m.id, score=m.score, reason=m.reason, business=_business_out(b),
        ))
    return out


@app.get("/api/rfq/{rfq_id}", response_model=RFQOut)
def get_rfq(rfq_id: int, session: Session = Depends(get_session)) -> RFQOut:
    rfq = session.get(RFQ, rfq_id)
    if not rfq:
        raise HTTPException(status_code=404, detail="RFQ not found")
    return RFQOut(
        id=rfq.id, description=rfq.description, quantity=rfq.quantity, category=rfq.category,
        buyer_name=rfq.buyer_name, status=rfq.status, created_at=rfq.created_at,
    )


# ---------------- Orders ----------------


@app.post("/api/orders", response_model=OrderOut)
def create_order(payload: OrderCreate, session: Session = Depends(get_session)) -> OrderOut:
    rfq = session.get(RFQ, payload.rfq_id)
    if not rfq:
        raise HTTPException(status_code=404, detail="RFQ not found")
    supplier = session.get(Business, payload.business_id)
    if not supplier or supplier.verification_state != "verified":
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
    return OrderOut(
        id=order.id, rfq_id=order.rfq_id, supplier_id=order.supplier_id,
        buyer_name=rfq.buyer_name, supplier_name=supplier.name, rfq_summary=rfq.description[:120],
        status=order.status, created_at=order.created_at, booking=None,
    )


@app.get("/api/orders/{order_id}", response_model=OrderOut)
def get_order(order_id: int, session: Session = Depends(get_session)) -> OrderOut:
    order = session.get(Order, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    supplier = session.get(Business, order.supplier_id)
    rfq = session.get(RFQ, order.rfq_id)
    booking = session.exec(select(Booking).where(Booking.order_id == order.id)).first()
    return OrderOut(
        id=order.id, rfq_id=order.rfq_id, supplier_id=order.supplier_id,
        buyer_name=rfq.buyer_name if rfq else "", supplier_name=supplier.name if supplier else "",
        rfq_summary=rfq.description[:120] if rfq else "", status=order.status,
        created_at=order.created_at,
        booking=_booking_out(booking, session) if booking else None,
    )


@app.get("/api/orders", response_model=list[OrderOut])
def list_orders(session: Session = Depends(get_session)) -> list[OrderOut]:
    out: list[OrderOut] = []
    for o in session.exec(select(Order).order_by(Order.created_at.desc())).all():
        supplier = session.get(Business, o.supplier_id)
        rfq = session.get(RFQ, o.rfq_id)
        booking = session.exec(select(Booking).where(Booking.order_id == o.id)).first()
        out.append(OrderOut(
            id=o.id, rfq_id=o.rfq_id, supplier_id=o.supplier_id,
            buyer_name=rfq.buyer_name if rfq else "", supplier_name=supplier.name if supplier else "",
            rfq_summary=rfq.description[:120] if rfq else "", status=o.status, created_at=o.created_at,
            booking=_booking_out(booking, session) if booking else None,
        ))
    return out


# ---------------- Transport bookings (simulated, Phase 0) ----------------


@app.get("/api/transport-partners", response_model=list[TransportPartnerOut])
def list_transport_partners(session: Session = Depends(get_session)) -> list[TransportPartnerOut]:
    return [TransportPartnerOut(**p.model_dump()) for p in session.exec(select(TransportPartner)).all()]


def _booking_out(b: Booking, session: Session) -> BookingOut:
    partner = session.get(TransportPartner, b.transport_partner_id)
    return BookingOut(
        id=b.id, order_id=b.order_id,
        partner_name=partner.name if partner else "Unknown",
        vehicle_type=partner.vehicle_type if partner else "",
        pickup_address=b.pickup_address, drop_address=b.drop_address,
        distance_km=b.distance_km, fare=b.fare, commission=b.commission,
        status=b.status, created_at=b.created_at,
    )


@app.post("/api/bookings", response_model=BookingOut)
def create_booking(payload: BookingCreate, session: Session = Depends(get_session)) -> BookingOut:
    order = session.get(Order, payload.order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if session.exec(select(Booking).where(Booking.order_id == order.id)).first():
        raise HTTPException(status_code=409, detail="Booking already exists for this order")
    partner = session.get(TransportPartner, payload.transport_partner_id)
    if not partner or not partner.verified:
        raise HTTPException(status_code=400, detail="Transport partner not available")
    fare = round(payload.distance_km * partner.base_fare_per_km, 2)
    commission = round(fare * settings.commission_rate, 2)  # transport fee only (Brain.md)
    booking = Booking(
        order_id=order.id, transport_partner_id=partner.id,
        pickup_address=payload.pickup_address, drop_address=payload.drop_address,
        distance_km=payload.distance_km, fare=fare, commission=commission, status="booked",
    )
    order.status = "in_transit"
    session.add(booking)
    session.add(order)
    session.commit()
    session.refresh(booking)
    return _booking_out(booking, session)


# ---------------- Admin ----------------


@app.get("/api/admin/overview", response_model=AdminOverview)
def admin_overview(session: Session = Depends(get_session)) -> AdminOverview:
    businesses = session.exec(select(Business)).all()
    bookings = session.exec(select(Booking)).all()
    return AdminOverview(
        total_businesses=len(businesses),
        verified=sum(1 for b in businesses if b.verification_state == "verified"),
        unverified=sum(1 for b in businesses if b.verification_state == "unverified"),
        total_rfqs=len(session.exec(select(RFQ)).all()),
        total_orders=len(session.exec(select(Order)).all()),
        total_bookings=len(bookings),
        total_commission=round(sum(b.commission for b in bookings), 2),
    )
