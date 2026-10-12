"""Atomic trade confirmation and role-bound lifecycle transitions."""
from fastapi import HTTPException
from sqlmodel import select
from sqlalchemy import update, or_
from sqlalchemy.exc import IntegrityError
from app.models import Business, RFQ, Match, Order, Inquiry, Booking, AdminAudit, utcnow
from app.services.authorization import require_owned_business, require_verified_business, require_order_participant
from app.services.marketplace import public_posts

TERMINAL={'cancelled','declined','delivered'}
TRANSITIONS={'confirmed':{'accepted','declined','cancelled'},'accepted':{'in_transit','declined','cancelled'},'in_transit':{'delivered'}}


def team_transition(session, order_id, target, reason):
    row=session.exec(select(Order).where(Order.id==order_id).with_for_update().execution_options(populate_existing=True)).first()
    if not row: raise HTTPException(404,'Order not found')
    if row.needs_review or target not in {'accepted','declined','cancelled'} or target not in TRANSITIONS.get(row.status,set()):
        raise HTTPException(409,'Use participant delivery actions or legacy evidence review')
    bookings=session.exec(select(Booking).where(Booking.order_id==row.id).with_for_update().execution_options(populate_existing=True)).all()
    if any(b.needs_review or b.status=='legacy_booked' or b.picked_up_at or b.status in {'picked_up','delivered'} for b in bookings):
        raise HTTPException(409,'Recorded or unresolved delivery requires evidence review')
    if target=='accepted':
        buyer=session.get(Business,row.buyer_id);supplier=session.get(Business,row.supplier_id)
        require_verified_business(buyer,'buyer');require_verified_business(supplier,'supplier')
        if buyer.owner_id==supplier.owner_id: raise HTTPException(409,'Distinct business owners are required')
    if target=='declined' and any(b.accepted_at or b.status=='accepted' for b in bookings):
        raise HTTPException(409,'An accepted delivery prevents supplier decline')
    now=utcnow();row.status=target;setattr(row,{'accepted':'accepted_at','declined':'declined_at','cancelled':'cancelled_at'}[target],now)
    if target in {'cancelled','declined'}:
        for booking in bookings:
            if booking.status in {'requested','accepted'}:
                booking.status='cancelled';booking.cancelled_at=now;booking.cancelled_by=None
                session.add(booking);session.add(AdminAudit(action='order_status',entity_type='booking',entity_id=booking.id,reason=reason))
        demand=session.get(RFQ,row.rfq_id)
        if demand: demand.status='matched';session.add(demand)
    session.add(row);session.add(AdminAudit(action='order_status',entity_type='order',entity_id=row.id,reason=reason))
    session.commit();session.refresh(row)
    return row


def active_order(session,demand_id=None,inquiry_id=None):
    statement=select(Order).where(Order.status.not_in(TERMINAL))
    if demand_id is not None: statement=statement.where(Order.rfq_id==demand_id)
    if inquiry_id is not None: statement=statement.where(Order.inquiry_id==inquiry_id)
    return session.exec(statement).first()


def save_trade(session,row,demand):
    demand.status='ordered';session.add(demand);session.add(row)
    try: session.commit();session.refresh(row)
    except IntegrityError:
        session.rollback();raise HTTPException(409,'An active order already exists. Refresh the conversation.')
    return row


def create_demand_order(session,principal,demand_id:int,supplier_id:int,**terms)->Order:
    demand=session.exec(select(RFQ).where(RFQ.id==demand_id,RFQ.owner_id==principal.user_id).with_for_update().execution_options(populate_existing=True)).first()
    if not demand: raise HTTPException(404,'Demand not found')
    buyer=require_owned_business(session,demand.business_id or demand.buyer_id,principal)
    supplier=session.get(Business,supplier_id)
    if not supplier: raise HTTPException(404,'Business not found')
    require_verified_business(buyer,'buyer');require_verified_business(supplier,'supplier')
    if buyer.owner_id==supplier.owner_id: raise HTTPException(409,'You cannot trade with your own business')
    if demand.kind!='demand' or demand.post_state!='open' or demand.status=='matching': raise HTTPException(409,'Demand is not ready for an order')
    thread=session.exec(select(Inquiry).where(Inquiry.post_id==demand.id,Inquiry.responding_business_id==supplier.id)).first()
    if not thread and not session.exec(select(Match.id).where(Match.rfq_id==demand.id,Match.business_id==supplier.id)).first(): raise HTTPException(409,'Select a current supplier match or inquiry')
    if active_order(session,demand_id=demand.id): raise HTTPException(409,'An active order already exists')
    row=Order(rfq_id=demand.id,buyer_id=buyer.id,supplier_id=supplier.id,inquiry_id=thread.id if thread else None,
        agreed_quantity=terms.pop('agreed_quantity','') or demand.quantity,**terms,status='confirmed')
    return save_trade(session,row,demand)


def create_supply_order(session,principal,supply_id:int,buyer_business_id:int,quantity:str,**terms)->Order:
    buyer=require_owned_business(session,buyer_business_id,principal);require_verified_business(buyer,'buyer')
    supply=session.exec(public_posts().where(RFQ.id==supply_id).with_for_update()).first()
    if not supply or supply.kind!='supply': raise HTTPException(404,'Supply post not found')
    seller=session.get(Business,supply.business_id);require_verified_business(seller,'supplier')
    if seller.owner_id==buyer.owner_id: raise HTTPException(409,'You cannot trade with your own business')
    thread=session.exec(select(Inquiry).where(Inquiry.post_id==supply.id,Inquiry.responding_business_id==buyer.id)).first()
    if not thread: raise HTTPException(409,'Start a private inquiry to agree terms first')
    if active_order(session,inquiry_id=thread.id): raise HTTPException(409,'An active order already exists for this inquiry')
    demand=RFQ(owner_id=principal.user_id,buyer_id=buyer.id,business_id=buyer.id,buyer_name=buyer.name,
        kind='demand',visibility='private',title=supply.title,description=terms.get('agreed_details') or supply.description,
        quantity=quantity,unit=supply.unit,category=supply.category,locality=buyer.locality,status='ordered')
    session.add(demand);session.flush()
    row=Order(rfq_id=demand.id,buyer_id=buyer.id,supplier_id=seller.id,source_supply_id=supply.id,inquiry_id=thread.id,
        agreed_quantity=quantity,**terms,status='confirmed')
    return save_trade(session,row,demand)


def permitted_actions(session,row,principal,bookings=None):
    role=require_order_participant(session,row,principal)
    if row.status not in {'confirmed','accepted'}: return []
    if role=='buyer':
        picked_up=any(b.picked_up_at or b.status in {'picked_up','delivered'} for b in bookings) if bookings is not None else session.exec(select(Booking.id).where(Booking.order_id==row.id,or_(Booking.picked_up_at.is_not(None),Booking.status.in_(['picked_up','delivered'])))).first()
        return [] if picked_up else ['cancel']
    actions=[]
    supplier=session.get(Business,row.supplier_id)
    buyer=session.get(Business,row.buyer_id)
    if row.status=='confirmed' and supplier.verification_state=='verified' and supplier.type in {'supplier','both'} and buyer and buyer.verification_state=='verified' and buyer.type in {'buyer','both'}: actions.append('accept')
    accepted=any(b.accepted_at or b.status in {'accepted','picked_up','delivered'} for b in bookings) if bookings is not None else session.exec(select(Booking.id).where(Booking.order_id==row.id,or_(Booking.accepted_at.is_not(None),Booking.status.in_(['accepted','picked_up','delivered'])))).first()
    if not accepted: actions.append('decline')
    return actions


def transition_order(session,principal,order_id:int,action:str)->Order:
    row=session.exec(select(Order).where(Order.id==order_id).with_for_update().execution_options(populate_existing=True)).first()
    role=require_order_participant(session,row,principal)
    if role!=('buyer' if action=='cancel' else 'supplier'): raise HTTPException(403,'This action belongs to the other participant')
    if action not in permitted_actions(session,row,principal): raise HTTPException(409,'Order changed or delivery has progressed. Refresh to see available actions.')
    target={'accept':'accepted','decline':'declined','cancel':'cancelled'}[action]
    now=utcnow();values={'status':target,{'accept':'accepted_at','decline':'declined_at','cancel':'cancelled_at'}[action]:now}
    result=session.execute(update(Order).where(Order.id==row.id,Order.status==row.status).values(**values).execution_options(synchronize_session=False))
    if not result.rowcount: session.rollback();raise HTTPException(409,'Order changed. Refresh to continue.')
    if action in {'decline','cancel'}:
        bookings=session.exec(select(Booking).where(Booking.order_id==row.id,Booking.status.in_(['requested','accepted'])).with_for_update()).all()
        for booking in bookings:
            booking.status='cancelled';booking.cancelled_at=now;booking.cancelled_by=principal.user_id;session.add(booking)
        demand=session.get(RFQ,row.rfq_id)
        if demand: demand.status='matched';session.add(demand)
    session.commit();session.refresh(row)
    return row
