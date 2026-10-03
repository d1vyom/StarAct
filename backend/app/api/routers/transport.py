"""Local transport — verified fleet list, booking, and the transporter workspace.

Commission is computed here and applies to the transport fee only.
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlmodel import Session, select

from app.api.routers.auth import require_phone_session
from app.api.serializers import booking_out, partner_out
from app.core.config import settings
from app.core.db import get_session
from app.models import Booking, Order, TransportPartner
from app.schemas import (
    BookingCreate,
    BookingOut,
    TransportPartnerCreate,
    TransportPartnerOut,
    TransportWorkspace,
)
from app.services.fares import VEHICLE_FARES, VEHICLE_TYPES
from app.services.phone import normalize_phone

router = APIRouter(tags=["transport"])


@router.get("/api/transport/vehicle-types")
def vehicle_types() -> dict:
    return {"vehicle_types": list(VEHICLE_TYPES), "base_fares": VEHICLE_FARES}


@router.get("/api/transport-partners", response_model=list[TransportPartnerOut])
def list_transport_partners(session: Session = Depends(get_session)) -> list[TransportPartnerOut]:
    """Bookable fleet only — unverified partners never reach the booking screen."""
    rows = session.exec(
        select(TransportPartner).where(TransportPartner.verified == True).order_by(TransportPartner.name)  # noqa: E712
    ).all()
    return [partner_out(p) for p in rows]


@router.post("/api/transport-partners", response_model=TransportPartnerOut)
def register_transport_partner(
    payload: TransportPartnerCreate, session: Session = Depends(get_session)
) -> TransportPartnerOut:
    if payload.vehicle_type not in VEHICLE_TYPES:
        raise HTTPException(
            status_code=400, detail=f"vehicle_type must be one of {list(VEHICLE_TYPES)}"
        )
    p = TransportPartner(
        name=payload.name,
        phone=payload.phone,
        vehicle_type=payload.vehicle_type,
        service_area=payload.service_area,
        verified=False,
        base_fare_per_km=VEHICLE_FARES[payload.vehicle_type],
    )
    session.add(p)
    session.commit()
    session.refresh(p)
    return partner_out(p)


@router.get("/api/transport/workspace", response_model=TransportWorkspace)
def transport_workspace(
    session_row: object = Depends(require_phone_session),
    session: Session = Depends(get_session),
) -> TransportWorkspace:
    """Your vehicles and bookings — gated behind an OTP-proven phone session."""
    key = session_row.phone
    partners = [
        p for p in session.exec(select(TransportPartner)).all() if normalize_phone(p.phone) == key
    ]
    ids = {p.id for p in partners if p.id is not None}
    bookings_out = [
        booking_out(b, session)
        for b in session.exec(select(Booking).order_by(Booking.created_at.desc())).all()
        if b.transport_partner_id in ids
    ]
    return TransportWorkspace(
        partners=[partner_out(p) for p in partners],
        bookings=bookings_out,
    )


@router.post("/api/bookings", response_model=BookingOut)
def create_booking(
    payload: BookingCreate, session: Session = Depends(get_session)
) -> BookingOut:
    order = session.get(Order, payload.order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    # Transport is dispatched only for supplier-accepted orders. A merely
    # "confirmed" order is still awaiting the supplier's decision.
    if order.status not in {"accepted"}:
        raise HTTPException(
            status_code=409,
            detail=(
                f"This order is {order.status} — transport can be booked once "
                "the supplier accepts it"
            ),
        )
    if session.exec(select(Booking).where(Booking.order_id == order.id)).first():
        raise HTTPException(status_code=409, detail="Booking already exists for this order")
    partner = session.get(TransportPartner, payload.transport_partner_id)
    if not partner:
        raise HTTPException(status_code=404, detail="Transport partner not found")
    if not partner.verified:
        raise HTTPException(status_code=400, detail="Transport partner not available")
    fare = round(payload.distance_km * partner.base_fare_per_km, 2)
    commission = round(fare * settings.commission_rate, 2)
    booking = Booking(
        order_id=order.id,
        transport_partner_id=partner.id,
        pickup_address=payload.pickup_address,
        drop_address=payload.drop_address,
        distance_km=payload.distance_km,
        fare=fare,
        commission=commission,
        status="booked",
    )
    order.status = "in_transit"
    session.add(booking)
    session.add(order)
    session.commit()
    session.refresh(booking)
    return booking_out(booking, session)
