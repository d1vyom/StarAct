"""StarAct API — FastAPI entrypoint (Supabase Postgres)."""

import random
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone

from fastapi import BackgroundTasks, Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlmodel import Session, select

from app import tasks
from app.config import VEHICLE_FARES, VEHICLE_TYPES, settings
from app.db import _get_engine, create_db_and_tables, get_session
from app.models import Booking, Business, Match, OtpCode, Order, RFQ, TransportPartner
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
    TransportPartnerCreate,
    TransportPartnerOut,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    create_db_and_tables()
    yield


app = FastAPI(title="StarAct API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin, "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok"}


# ---------------- Auth (phone OTP, persisted) ----------------


def _infer_role(phone: str) -> str:
    return "admin" if phone.replace(" ", "").endswith("0000") else "buyer"


@app.post("/api/auth/request-otp")
def request_otp(payload: OTPRequest, session: Session = Depends(get_session)) -> dict:
    code = f"{random.randint(100000, 999999)}"
    session.add(
        OtpCode(
            phone=payload.phone,
            code=code,
            expires_at=datetime.now(timezone.utc) + timedelta(minutes=10),
        )
    )
    session.commit()
    if settings.demo_auth:
        return {"message": "OTP generated (dev mode)", "demo_code": code}
    # Production: send via SMS provider here; never return the code.
    return {"message": "OTP sent"}


@app.post("/api/auth/verify-otp", response_model=SessionInfo)
def verify_otp(payload: OTPVerify, session: Session = Depends(get_session)) -> SessionInfo:
    row = session.exec(
        select(OtpCode)
        .where(OtpCode.phone == payload.phone)
        .order_by(OtpCode.created_at.desc())
    ).first()
    now = datetime.now(timezone.utc)
    if not row or row.code != payload.code or row.expires_at.replace(tzinfo=timezone.utc) < now:
        raise HTTPException(status_code=400, detail="Invalid or expired OTP")
    session.delete(row)
    session.commit()
    return SessionInfo(phone=payload.phone, role=_infer_role(payload.phone))


# ---------------- Businesses ----------------


def _business_out(b: Business) -> BusinessOut:
    return BusinessOut(
        id=b.id, name=b.name, type=b.type, category=b.category, description=b.description,
        address=b.address, phone=b.phone, verification_state=b.verification_state,
        source=b.source, gst_number=b.gst_number, created_at=b.created_at,
    )


@app.get("/api/businesses", response_model=list[BusinessOut])
def list_businesses(view: str = "buyer", session: Session = Depends(get_session)) -> list[BusinessOut]:
    """view=buyer → verified only; view=admin → all states."""
    stmt = select(Business).order_by(Business.name)
    if view != "admin":
        stmt = stmt.where(Business.verification_state == "verified")
    return [_business_out(b) for b in session.exec(stmt).all()]


@app.post("/api/businesses", response_model=BusinessOut)
def create_business(payload: BusinessCreate, session: Session = Depends(get_session)) -> BusinessOut:
    from app.embeddings import embed, serialize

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
        b.embedding = serialize(embed(f"{b.category} supplier Meerut. {b.description} {b.name}"))
        session.add(b)
        session.commit()
        session.refresh(b)
    return _business_out(b)


@app.post("/api/businesses/{business_id}/claim", response_model=BusinessOut)
def claim_business(business_id: int, payload: BusinessClaim, session: Session = Depends(get_session)) -> BusinessOut:
    from app.embeddings import embed, serialize

    b = session.get(Business, business_id)
    if not b:
        raise HTTPException(status_code=404, detail="Business not found")
    if b.phone.replace(" ", "")[-4:] != payload.phone.replace(" ", "")[-4:]:
        raise HTTPException(status_code=403, detail="Phone does not match listing records")
    if payload.category:
        b.category = payload.category
    if payload.description:
        b.description = payload.description
    if payload.gst_number:
        b.gst_number = payload.gst_number
    b.verification_state = "verified"
    b.embedding = serialize(embed(f"{b.category} supplier Meerut. {b.description} {b.name}"))
    session.add(b)
    session.commit()
    session.refresh(b)
    return _business_out(b)


@app.post("/api/businesses/{business_id}/verify", response_model=BusinessOut)
def verify_business(business_id: int, session: Session = Depends(get_session)) -> BusinessOut:
    b = session.get(Business, business_id)
    if not b:
        raise HTTPException(status_code=404, detail="Business not found")
    b.verification_state = "verified" if b.verification_state != "verified" else "contacted"
    session.add(b)
    session.commit()
    session.refresh(b)
    return _business_out(b)


# ---------------- RFQ + matching ----------------


@app.post("/api/rfq", response_model=RFQOut)
def submit_rfq(payload: RFQCreate, background: BackgroundTasks, session: Session = Depends(get_session)) -> RFQOut:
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
    if not session.get(RFQ, rfq_id):
        raise HTTPException(status_code=404, detail="RFQ not found")
    rows = session.exec(
        select(Match).where(Match.rfq_id == rfq_id).order_by(Match.score.desc())
    ).all()
    out: list[MatchOut] = []
    for m in rows[:10]:
        b = session.get(Business, m.business_id)
        if b:
            out.append(MatchOut(id=m.id, score=m.score, reason=m.reason, business=_business_out(b)))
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
    if session.exec(select(Order).where(Order.rfq_id == rfq.id, Order.supplier_id == supplier.id)).first():
        raise HTTPException(status_code=409, detail="Order already exists for this match")
    order = Order(rfq_id=rfq.id, supplier_id=supplier.id, buyer_id=rfq.buyer_id, status="confirmed")
    rfq.status = "ordered"
    session.add(rfq)
    session.add(order)
    session.commit()
    session.refresh(order)
    return _order_out(order, session)


def _order_out(order: Order, session: Session) -> OrderOut:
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


@app.get("/api/orders/{order_id}", response_model=OrderOut)
def get_order(order_id: int, session: Session = Depends(get_session)) -> OrderOut:
    order = session.get(Order, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return _order_out(order, session)


@app.get("/api/orders", response_model=list[OrderOut])
def list_orders(session: Session = Depends(get_session)) -> list[OrderOut]:
    return [
        _order_out(o, session)
        for o in session.exec(select(Order).order_by(Order.created_at.desc())).all()
    ]


# ---------------- Transport ----------------


@app.get("/api/transport-partners", response_model=list[TransportPartnerOut])
def list_transport_partners(session: Session = Depends(get_session)) -> list[TransportPartnerOut]:
    return [TransportPartnerOut(**p.model_dump()) for p in session.exec(select(TransportPartner)).all()]


@app.get("/api/transport/vehicle-types")
def vehicle_types() -> dict:
    return {"vehicle_types": list(VEHICLE_TYPES), "base_fares": VEHICLE_FARES}


@app.post("/api/transport-partners", response_model=TransportPartnerOut)
def register_transport_partner(payload: TransportPartnerCreate, session: Session = Depends(get_session)) -> TransportPartnerOut:
    if payload.vehicle_type not in VEHICLE_TYPES:
        raise HTTPException(status_code=400, detail=f"vehicle_type must be one of {list(VEHICLE_TYPES)}")
    p = TransportPartner(
        name=payload.name, phone=payload.phone, vehicle_type=payload.vehicle_type,
        service_area=payload.service_area, verified=False,
        base_fare_per_km=VEHICLE_FARES[payload.vehicle_type],
    )
    session.add(p)
    session.commit()
    session.refresh(p)
    return TransportPartnerOut(**p.model_dump())


@app.post("/api/transport-partners/{partner_id}/verify", response_model=TransportPartnerOut)
def verify_transport_partner(partner_id: int, session: Session = Depends(get_session)) -> TransportPartnerOut:
    """Admin action: mark a transport partner verified so it becomes bookable."""
    p = session.get(TransportPartner, partner_id)
    if not p:
        raise HTTPException(status_code=404, detail="Transport partner not found")
    p.verified = not p.verified
    session.add(p)
    session.commit()
    session.refresh(p)
    return TransportPartnerOut(**p.model_dump())


def _booking_out(b: Booking, session: Session):
    from app.schemas import BookingOut as BO

    partner = session.get(TransportPartner, b.transport_partner_id)
    return BO(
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
    commission = round(fare * settings.commission_rate, 2)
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
