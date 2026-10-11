"""Participant-only, quota-bound business negotiation."""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlmodel import Session, select
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from app.core.db import get_session
from app.api.deps import require_user, require_admin
from app.models import Inquiry, Message, Business, RFQ, Match
from app.schemas import InquiryCreate, MessageCreate
from app.services.identity import Principal
from app.services.authorization import require_owned_business, require_verified_business
from app.services.marketplace import public_posts
from app.services.admission import consume_quota
from app.services.inquiries import require_thread_participant, thread_out, thread_page, message_out

router=APIRouter(tags=['inquiries'])


@router.post('/api/inquiries')
def create_inquiry(payload: InquiryCreate, principal: Principal=Depends(require_user), session: Session=Depends(get_session)):
    actor=require_owned_business(session,payload.business_id,principal)
    post=session.exec(select(RFQ).where(RFQ.id == payload.post_id).with_for_update()).first()
    if not post: raise HTTPException(404,'Post not found')
    owner=session.get(Business,post.business_id or post.buyer_id)
    if not owner or owner.owner_id != post.owner_id: raise HTTPException(404,'Post not found')
    if payload.target_business_id is not None:
        if post.owner_id != principal.user_id or actor.id != owner.id or post.kind != 'demand': raise HTTPException(404,'Post not found')
        responder=session.get(Business,payload.target_business_id)
        if not responder or not session.exec(select(Match.id).where(Match.rfq_id == post.id,Match.business_id == responder.id)).first(): raise HTTPException(404,'Supplier match not found')
    else:
        if not session.exec(public_posts().where(RFQ.id == post.id)).first(): raise HTTPException(404,'Post not found')
        responder=actor
    if owner.owner_id == responder.owner_id: raise HTTPException(409,'Choose another business to connect with')
    if post.post_state != 'open': raise HTTPException(409,'This post is closed')
    require_verified_business(owner,'supplier' if post.kind == 'supply' else 'buyer')
    require_verified_business(responder,'buyer' if post.kind == 'supply' else 'supplier')
    statement=select(Inquiry).where(Inquiry.post_id == post.id,Inquiry.responding_business_id == responder.id)
    row=session.exec(statement).first()
    if not row:
        consume_quota(session,principal.user_id,'inquiry',30,3600)
        row=Inquiry(post_id=post.id,post_business_id=owner.id,responding_business_id=responder.id)
        session.add(row)
        try: session.commit(); session.refresh(row)
        except IntegrityError:
            session.rollback(); row=session.exec(statement).one()
    return thread_out(row,{owner.id:owner,responder.id:responder},{post.id:post})


@router.get('/api/inquiries')
@router.get('/api/workspace/inquiries')
def list_inquiries(page: int=Query(1,ge=1),page_size: int=Query(20,ge=1,le=100),principal: Principal=Depends(require_user),session: Session=Depends(get_session)):
    return thread_page(session,principal,page,page_size)


@router.get('/api/inquiries/{id}')
def detail(id: int,principal: Principal=Depends(require_user),session: Session=Depends(get_session)):
    row=session.get(Inquiry,id); actor=require_thread_participant(session,row,principal)
    businesses={key:session.get(Business,key) for key in (row.post_business_id,row.responding_business_id)}
    return {**thread_out(row,businesses,{row.post_id:session.get(RFQ,row.post_id)}),'your_business_id':actor.id}


@router.get('/api/inquiries/{id}/messages')
def messages(id: int,page: int=Query(1,ge=1),page_size: int=Query(20,ge=1,le=100),principal: Principal=Depends(require_user),session: Session=Depends(get_session)):
    require_thread_participant(session,session.get(Inquiry,id),principal)
    return message_page(session,id,page,page_size)


def message_page(session,id,page,page_size):
    statement=select(Message).where(Message.inquiry_id == id)
    total=session.scalar(select(func.count()).select_from(statement.subquery()))
    rows=session.exec(statement.order_by(Message.created_at,Message.id).offset((page-1)*page_size).limit(page_size)).all()
    return dict(items=[message_out(r) for r in rows],total=total,page=page,page_size=page_size)


@router.get('/api/admin/inquiries/{id}',dependencies=[Depends(require_admin)])
def team_detail(id:int,session:Session=Depends(get_session)):
    row=session.get(Inquiry,id)
    if not row: raise HTTPException(404,'Inquiry not found')
    businesses={key:session.get(Business,key) for key in (row.post_business_id,row.responding_business_id)}
    return thread_out(row,businesses,{row.post_id:session.get(RFQ,row.post_id)})


@router.get('/api/admin/inquiries/{id}/messages',dependencies=[Depends(require_admin)])
def team_messages(id:int,page:int=Query(1,ge=1),page_size:int=Query(20,ge=1,le=100),session:Session=Depends(get_session)):
    if not session.get(Inquiry,id): raise HTTPException(404,'Inquiry not found')
    return message_page(session,id,page,page_size)


@router.post('/api/inquiries/{id}/messages')
def send_message(id: int,payload: MessageCreate,principal: Principal=Depends(require_user),session: Session=Depends(get_session)):
    actor=require_thread_participant(session,session.get(Inquiry,id),principal)
    consume_quota(session,principal.user_id,'message',60,60)
    row=Message(**payload.model_dump(),inquiry_id=id,author_business_id=actor.id,author_id=principal.user_id)
    session.add(row);session.commit();session.refresh(row)
    return message_out(row)
