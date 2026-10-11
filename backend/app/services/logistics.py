"""Delivery authorization and transactions. Always lock the order before its booking."""
from fastapi import HTTPException
from sqlalchemy import update
from sqlalchemy.exc import IntegrityError
from sqlmodel import select
from app.models import Booking,Order,Business,TransportPartner,RFQ,utcnow
from app.services.authorization import require_order_participant,require_verified_business
from app.services.fares import quote_fare
from app.core.config import settings

ACTIVE=['requested','accepted','picked_up','legacy_booked']


def verified_trade(session,order,vehicle,available=False):
    require_verified_business(session.get(Business,order.buyer_id),'buyer')
    require_verified_business(session.get(Business,order.supplier_id),'supplier')
    if not vehicle or not vehicle.owner_id or not vehicle.verified or (available and not vehicle.available):
        raise HTTPException(409,'A verified available vehicle and verified trade participants are required. Ask the team to review.')


def quote_for_order(session,principal,payload):
    order=session.exec(select(Order).where(Order.id==payload.order_id).with_for_update().execution_options(populate_existing=True)).first()
    require_order_participant(session,order,principal)
    if order.status!='accepted': raise HTTPException(409,'Supplier acceptance is required before requesting transport')
    vehicle=session.get(TransportPartner,payload.transport_partner_id)
    verified_trade(session,order,vehicle,True)
    return order,vehicle,quote_fare(payload.distance_km,vehicle.base_fare_per_km,settings.commission_rate)


def create_booking(session,principal,payload):
    order,vehicle,quote=quote_for_order(session,principal,payload)
    if session.exec(select(Booking.id).where(Booking.order_id==order.id,Booking.status.in_(ACTIVE))).first(): raise HTTPException(409,'An active delivery request already exists')
    if len(payload.pickup_address.strip())<5 or len(payload.drop_address.strip())<5: raise HTTPException(422,'Provide precise pickup and delivery addresses')
    row=Booking(**payload.model_dump(),requester_id=principal.user_id,fare=quote.fare,commission=quote.commission,commission_rate=settings.commission_rate,status='requested')
    session.add(row)
    try: session.commit();session.refresh(row)
    except IntegrityError:
        session.rollback();raise HTTPException(409,'An active delivery request already exists. Refresh the order.')
    return row


def require_booking_participant(session,row,principal):
    if not row or row.needs_review: raise HTTPException(404,'Delivery request not found')
    order=session.get(Order,row.order_id)
    if not order or order.needs_review: raise HTTPException(404,'Delivery request not found')
    vehicle=session.get(TransportPartner,row.transport_partner_id)
    if vehicle and vehicle.owner_id==principal.user_id: return 'driver'
    require_order_participant(session,session.get(Order,row.order_id),principal)
    return 'business'


def booking_actions(session,row,principal):
    if not principal or row.needs_review: return []
    vehicle=session.get(TransportPartner,row.transport_partner_id)
    actions=[]
    if row.requester_id==principal.user_id and row.status in {'requested','accepted'} and not row.picked_up_at:
        try: require_order_participant(session,session.get(Order,row.order_id),principal);actions.append('cancel')
        except HTTPException: pass
    if vehicle and vehicle.owner_id==principal.user_id:
        ready=False
        if row.status in {'requested','accepted'}:
            order=session.get(Order,row.order_id)
            if order and not order.needs_review and order.status=='accepted':
                try: verified_trade(session,order,vehicle,row.status=='requested');ready=True
                except HTTPException: pass
        if row.status=='requested': actions+=(['accept'] if ready else [])+['decline']
        elif row.status=='accepted' and ready: actions.append('pickup')
        elif row.status=='picked_up': actions.append('deliver')
    return actions


def can_request_transport(session,order,principal,bookings=None):
    if not principal or order.needs_review or order.status!='accepted': return False
    require_order_participant(session,order,principal)
    try:
        require_verified_business(session.get(Business,order.buyer_id),'buyer')
        require_verified_business(session.get(Business,order.supplier_id),'supplier')
    except HTTPException: return False
    return not any(b.status in ACTIVE for b in bookings) if bookings is not None else not session.exec(select(Booking.id).where(Booking.order_id==order.id,Booking.status.in_(ACTIVE))).first()


def transition_booking(session,principal,id,action):
    initial=session.get(Booking,id)
    require_booking_participant(session,initial,principal)
    order=session.exec(select(Order).where(Order.id==initial.order_id).with_for_update().execution_options(populate_existing=True)).first()
    row=session.exec(select(Booking).where(Booking.id==id).with_for_update().execution_options(populate_existing=True)).one()
    role=require_booking_participant(session,row,principal)
    if action=='cancel':
        require_order_participant(session,order,principal)
        if row.requester_id!=principal.user_id: raise HTTPException(403,'Only the requesting business can cancel this delivery')
    elif role!='driver': raise HTTPException(403,'Only the assigned vehicle owner can record this action')
    if action not in booking_actions(session,row,principal): raise HTTPException(409,'Delivery changed. Refresh to see available actions.')
    if action in {'accept','pickup'}:
        if order.status!='accepted': raise HTTPException(409,'The order is not awaiting transport')
        verified_trade(session,order,session.get(TransportPartner,row.transport_partner_id),action=='accept')
    if action=='deliver' and order.status!='in_transit': raise HTTPException(409,'Pickup must be recorded before delivery')
    if action=='cancel' and order.status not in {'confirmed','accepted'}: raise HTTPException(409,'Pickup has already progressed')
    target={'accept':'accepted','decline':'declined','pickup':'picked_up','deliver':'delivered','cancel':'cancelled'}[action]
    time_field={'accept':'accepted','decline':'declined','pickup':'picked_up','deliver':'delivered','cancel':'cancelled'}[action]
    now=utcnow()
    result=session.execute(update(Booking).where(Booking.id==id,Booking.status==row.status).values(status=target,**{time_field+'_at':now,time_field+'_by':principal.user_id}).execution_options(synchronize_session=False))
    if not result.rowcount: session.rollback();raise HTTPException(409,'Delivery changed. Refresh to continue.')
    if action=='pickup': order.status='in_transit';session.add(order)
    elif action=='deliver':
        order.status='delivered';order.delivered_at=now;session.add(order)
        demand=session.get(RFQ,order.rfq_id)
        if demand: demand.post_state='closed';session.add(demand)
    session.commit();session.refresh(row)
    return row
