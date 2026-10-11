"""Owned vehicles and participant-authorized local delivery requests."""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlmodel import Session, select
from app.api.deps import require_user
from app.api.serializers import booking_out, partner_out, page_rows
from app.core.config import settings
from app.core.db import get_session
from app.models import Booking, Order, TransportPartner, Business
from app.schemas import BookingCreate, BookingOut, TransportPartnerCreate, TransportPartnerPatch, TransportPartnerOut, PublicTransportPartner
from app.services.identity import Principal
from app.services.authorization import require_order_participant, require_verified_business
from app.services.fares import VEHICLE_FARES, VEHICLE_TYPES

router = APIRouter(tags=['transport'])


@router.get('/api/transport/vehicle-types')
def vehicle_types():
    return {'vehicle_types': list(VEHICLE_TYPES), 'base_fares': VEHICLE_FARES}


@router.get('/api/transport-partners')
def list_transport_partners(page: int = Query(1, ge=1), page_size: int = Query(20, ge=1, le=100), session: Session = Depends(get_session)):
    stmt = select(TransportPartner).where(TransportPartner.verified == True, TransportPartner.available == True).order_by(TransportPartner.name, TransportPartner.id)
    return page_rows(session, stmt, page, page_size, lambda row: PublicTransportPartner.model_validate(row, from_attributes=True))


@router.post('/api/transport-partners', response_model=TransportPartnerOut)
def register_partner(payload: TransportPartnerCreate, principal: Principal = Depends(require_user), session: Session = Depends(get_session)):
    if payload.vehicle_type not in VEHICLE_TYPES: raise HTTPException(422, 'Choose a supported vehicle type')
    row = TransportPartner(**payload.model_dump(), owner_id=principal.user_id, verified=False, base_fare_per_km=VEHICLE_FARES[payload.vehicle_type])
    session.add(row); session.commit(); session.refresh(row)
    return partner_out(row)


@router.patch('/api/transport-partners/{partner_id}', response_model=TransportPartnerOut)
def edit_partner(partner_id: int, payload: TransportPartnerPatch, principal: Principal = Depends(require_user), session: Session = Depends(get_session)):
    row = session.get(TransportPartner, partner_id)
    if not row or row.owner_id != principal.user_id: raise HTTPException(404, 'Vehicle not found')
    changes = payload.model_dump(exclude_unset=True)
    if any(value is None for value in changes.values()): raise HTTPException(422, 'Vehicle fields cannot be null')
    if changes.get('vehicle_type', row.vehicle_type) not in VEHICLE_TYPES: raise HTTPException(422, 'Choose a supported vehicle type')
    if any(name != 'available' and getattr(row, name) != value for name, value in changes.items()): row.verified = False
    for name, value in changes.items(): setattr(row, name, value)
    row.base_fare_per_km = VEHICLE_FARES[row.vehicle_type]
    session.add(row); session.commit(); session.refresh(row)
    return partner_out(row)


@router.get('/api/transport/workspace')
def legacy_workspace(principal: Principal = Depends(require_user), session: Session = Depends(get_session)):
    partners = session.exec(select(TransportPartner).where(TransportPartner.owner_id == principal.user_id).order_by(TransportPartner.id).limit(100)).all()
    ids = [row.id for row in partners]
    bookings = session.exec(select(Booking).where(Booking.transport_partner_id.in_(ids), Booking.needs_review == False).order_by(Booking.created_at.desc()).limit(20)).all()
    return {'partners': [partner_out(row) for row in partners], 'bookings': [booking_out(row, session) for row in bookings]}


@router.post('/api/bookings', response_model=BookingOut)
def create_booking(payload: BookingCreate, principal: Principal = Depends(require_user), session: Session = Depends(get_session)):
    order = session.exec(select(Order).where(Order.id == payload.order_id).with_for_update()).first()
    require_order_participant(session, order, principal)
    require_verified_business(session.get(Business, order.buyer_id), 'buyer')
    require_verified_business(session.get(Business, order.supplier_id), 'supplier')
    if order.status != 'accepted': raise HTTPException(409, 'Supplier acceptance is required before requesting transport')
    if session.exec(select(Booking).where(Booking.order_id == order.id, Booking.status.not_in(['cancelled', 'declined']))).first(): raise HTTPException(409, 'An active delivery request exists')
    partner = session.get(TransportPartner, payload.transport_partner_id)
    if not partner or not partner.verified or not partner.available or not partner.owner_id: raise HTTPException(409, 'A verified available vehicle is required')
    fare = round(payload.distance_km * partner.base_fare_per_km, 2)
    row = Booking(**payload.model_dump(), requester_id=principal.user_id, fare=fare, commission=round(fare * settings.commission_rate, 2), status='requested')
    session.add(row); session.commit(); session.refresh(row)
    return booking_out(row, session)
