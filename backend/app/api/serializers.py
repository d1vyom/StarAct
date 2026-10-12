"""Shared response mapping."""

from sqlmodel import Session, select

from app.models import Booking, Business, Order, TransportPartner
from app.schemas import BookingOut, BusinessOut, PublicBusiness, OrderOut, TransportPartnerOut


def business_out(b: Business) -> BusinessOut:
    return BusinessOut.model_validate(b, from_attributes=True)


def public_business_out(b: Business) -> PublicBusiness:
    values = PublicBusiness.model_validate(b, from_attributes=True)
    values.phone = b.phone if b.publish_contact else None
    values.lat = None
    values.lng = None
    return values


def page_rows(session, statement, page, page_size, serializer, many=None):
    from sqlmodel import func
    total = session.exec(select(func.count()).select_from(statement.order_by(None).subquery())).one()
    rows = session.exec(statement.offset((page - 1) * page_size).limit(page_size)).all()
    return {'items': many(rows) if many else [serializer(row) for row in rows], 'total': total, 'page': page, 'page_size': page_size}


def partner_out(p: TransportPartner) -> TransportPartnerOut:
    return TransportPartnerOut(
        id=p.id,
        name=p.name,
        phone=p.phone,
        vehicle_type=p.vehicle_type,
        service_area=p.service_area,
        verified=p.verified,
        base_fare_per_km=p.base_fare_per_km,
        owner_id=p.owner_id,
        available=p.available,
    )


def booking_out(b: Booking, session: Session, principal=None) -> BookingOut:
    from app.services.logistics import booking_actions
    from app.services.fares import rate_text
    partner = session.get(TransportPartner, b.transport_partner_id)
    return BookingOut(
        id=b.id,
        order_id=b.order_id,
        partner_name=partner.name if partner else "Unknown",
        vehicle_type=partner.vehicle_type if partner else "",
        pickup_address=b.pickup_address,
        drop_address=b.drop_address,
        distance_km=format(b.distance_km,'.2f'),
        fare=format(b.fare,'.2f'),
        commission=format(b.commission,'.2f'),commission_rate=rate_text(b.commission_rate) if b.commission_rate is not None else None,
        transport_partner_id=b.transport_partner_id,permitted_actions=booking_actions(session,b,principal),
        accepted_at=b.accepted_at,picked_up_at=b.picked_up_at,delivered_at=b.delivered_at,declined_at=b.declined_at,cancelled_at=b.cancelled_at,
        status=b.status,
        created_at=b.created_at,
    )


def order_out(order: Order, session: Session, principal=None) -> OrderOut:
    from app.models import RFQ
    from app.services.orders import permitted_actions
    from app.services.logistics import can_request_transport

    supplier = session.get(Business, order.supplier_id)
    rfq = session.get(RFQ, order.rfq_id)
    bookings = session.bookings.get(order.id, []) if isinstance(session, RelatedRows) else None
    booking = max(bookings, key=lambda b:b.id) if bookings else None
    if bookings is None: booking = session.exec(select(Booking).where(Booking.order_id == order.id).order_by(Booking.id.desc())).first()
    return OrderOut(
        id=order.id,
        rfq_id=order.rfq_id,
        buyer_id=order.buyer_id,source_supply_id=order.source_supply_id,inquiry_id=order.inquiry_id,
        agreed_amount=format(order.agreed_amount,'.2f') if order.agreed_amount is not None else None,
        agreed_quantity=order.agreed_quantity,agreed_details=order.agreed_details,
        permitted_actions=permitted_actions(session,order,principal,bookings) if principal else [],
        can_request_transport=can_request_transport(session,order,principal,bookings),
        supplier_id=order.supplier_id,
        buyer_name=rfq.buyer_name if rfq else "",
        supplier_name=supplier.name if supplier else "",
        rfq_summary=rfq.description[:120] if rfq else "",
        status=order.status,
        created_at=order.created_at,
        accepted_at=order.accepted_at,
        declined_at=order.declined_at,
        delivered_at=order.delivered_at,
        cancelled_at=order.cancelled_at,
        booking=booking_out(booking, session,principal) if booking else None,
    )


class RelatedRows:
    """Bounded read snapshot; shares authorization rules without per-row queries."""
    def __init__(self, session, orders, bookings):
        from app.models import RFQ
        self.rows={Order:{o.id:o for o in orders}}
        self.bookings={o.id:[] for o in orders}
        for b in bookings: self.bookings.setdefault(b.order_id,[]).append(b)
        ids={Business:{i for o in orders for i in (o.buyer_id,o.supplier_id) if i},
             RFQ:{o.rfq_id for o in orders},TransportPartner:{b.transport_partner_id for b in bookings}}
        for model,keys in ids.items():
            self.rows[model]={r.id:r for r in session.exec(select(model).where(model.id.in_(keys))).all()} if keys else {}

    def get(self, model, id):
        return self.rows[model].get(id)


def order_outputs(rows,session,principal=None):
    bookings=session.exec(select(Booking).where(Booking.order_id.in_([o.id for o in rows]))).all() if rows else []
    related=RelatedRows(session,rows,bookings)
    return [order_out(row,related,principal) for row in rows]


def booking_outputs(rows,session,principal=None):
    orders=session.exec(select(Order).where(Order.id.in_({b.order_id for b in rows}))).all() if rows else []
    related=RelatedRows(session,orders,rows)
    return [booking_out(row,related,principal) for row in rows]
