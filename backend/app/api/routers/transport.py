"""Owned vehicles and participant-authorized local delivery requests."""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlmodel import Session, select
from app.api.deps import require_user
from app.api.serializers import booking_out, booking_outputs, partner_out, page_rows
from app.core.config import settings
from app.core.db import get_session
from app.models import Booking, Order, TransportPartner, Business
from app.schemas import BookingQuoteRequest, BookingCreate, BookingOut, TransportPartnerCreate, TransportPartnerPatch, TransportPartnerOut, PublicTransportPartner
from app.services.identity import Principal
from app.services.authorization import require_order_participant, require_verified_business
from app.services.fares import VEHICLE_FARES, VEHICLE_TYPES, rate_text
from app.services.logistics import quote_for_order, create_booking as reserve_booking, require_booking_participant, transition_booking

router = APIRouter(tags=['transport'])


@router.get('/api/transport/vehicle-types')
def vehicle_types():
    return {'vehicle_types': list(VEHICLE_TYPES), 'base_fares': VEHICLE_FARES}


@router.get('/api/transport-partners')
def list_transport_partners(page: int = Query(1, ge=1), page_size: int = Query(20, ge=1, le=100), vehicle_type:str='', session: Session = Depends(get_session)):
    stmt = select(TransportPartner).where(TransportPartner.verified == True, TransportPartner.available == True,TransportPartner.owner_id.is_not(None)).order_by(TransportPartner.name, TransportPartner.id)
    if vehicle_type:
        if vehicle_type not in VEHICLE_TYPES: raise HTTPException(422,'Choose a supported vehicle type')
        stmt=stmt.where(TransportPartner.vehicle_type==vehicle_type)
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


@router.post('/api/bookings/quote')
def quote_booking(payload:BookingQuoteRequest,principal:Principal=Depends(require_user),session:Session=Depends(get_session)):
    _,vehicle,quote=quote_for_order(session,principal,payload)
    return dict(distance_km=format(payload.distance_km,'.2f'),rate=format(vehicle.base_fare_per_km,'.2f'),
        fare=format(quote.fare,'.2f'),commission=format(quote.commission,'.2f'),commission_rate=rate_text(settings.commission_rate),estimate=True)


@router.post('/api/bookings',response_model=BookingOut)
def create_booking(payload:BookingCreate,principal:Principal=Depends(require_user),session:Session=Depends(get_session)):
    return booking_out(reserve_booking(session,principal,payload),session,principal)


@router.get('/api/bookings/{id}',response_model=BookingOut)
def get_booking(id:int,principal:Principal=Depends(require_user),session:Session=Depends(get_session)):
    row=session.get(Booking,id);require_booking_participant(session,row,principal)
    return booking_out(row,session,principal)


def action_endpoint(action):
    def endpoint(id:int,principal:Principal=Depends(require_user),session:Session=Depends(get_session)):
        return booking_out(transition_booking(session,principal,id,action),session,principal)
    return endpoint


for action in ('accept','decline','pickup','deliver','cancel'):
    router.add_api_route('/api/bookings/{id}/'+action,action_endpoint(action),methods=['POST'],response_model=BookingOut,name='booking_'+action)


@router.get('/api/workspace/jobs')
def jobs(page:int=Query(1,ge=1),page_size:int=Query(20,ge=1,le=100),filter:str='requested',vehicle_id:int|None=None,principal:Principal=Depends(require_user),session:Session=Depends(get_session)):
    states={'requested':['requested'],'active':['accepted','picked_up'],'history':['cancelled','declined','delivered']}
    if filter not in states: raise HTTPException(422,'Choose requested, active or history')
    owned=select(TransportPartner.id).where(TransportPartner.owner_id==principal.user_id)
    statement=select(Booking).join(Order,Order.id==Booking.order_id).where(Booking.transport_partner_id.in_(owned),Booking.needs_review==False,Order.needs_review==False,Booking.status.in_(states[filter])).order_by(Booking.created_at.desc(),Booking.id.desc())
    if vehicle_id is not None: statement=statement.where(Booking.transport_partner_id==vehicle_id)
    return page_rows(session,statement,page,page_size,None,many=lambda rows:booking_outputs(rows,session,principal))
