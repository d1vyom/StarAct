"""Private conversation membership follows current persisted business ownership."""
from fastapi import HTTPException
from sqlmodel import select
from sqlalchemy import func, or_
from app.models import Inquiry, Business, RFQ, Message


def require_thread_participant(session, inquiry, principal) -> Business:
    if inquiry:
        for id in (inquiry.post_business_id,inquiry.responding_business_id):
            business=session.get(Business,id)
            if business and business.owner_id == principal.user_id: return business
    raise HTTPException(404,'Inquiry not found')


def thread_out(row, businesses, posts):
    listing=posts.get(row.post_id)
    return dict(id=row.id,post_id=row.post_id,post_kind=listing.kind if listing else 'demand',
        title=listing.title or listing.description[:160] if listing else 'Business inquiry',
        post_business_id=row.post_business_id,responding_business_id=row.responding_business_id,
        post_business_name=businesses[row.post_business_id].name,
        responding_business_name=businesses[row.responding_business_id].name,created_at=row.created_at)


def thread_page(session,principal,page,page_size):
    owned=select(Business.id).where(Business.owner_id == principal.user_id)
    statement=select(Inquiry).where(or_(Inquiry.post_business_id.in_(owned),Inquiry.responding_business_id.in_(owned)))
    total=session.scalar(select(func.count()).select_from(statement.subquery()))
    rows=session.exec(statement.order_by(Inquiry.created_at.desc(),Inquiry.id.desc()).offset((page-1)*page_size).limit(page_size)).all()
    ids={id for row in rows for id in (row.post_business_id,row.responding_business_id)}
    businesses={b.id:b for b in session.exec(select(Business).where(Business.id.in_(ids))).all()} if ids else {}
    posts={p.id:p for p in session.exec(select(RFQ).where(RFQ.id.in_([r.post_id for r in rows]))).all()} if rows else {}
    return dict(items=[thread_out(r,businesses,posts) for r in rows],total=total,page=page,page_size=page_size)


def message_out(row):
    return dict(id=row.id,inquiry_id=row.inquiry_id,author_business_id=row.author_business_id,body=row.body,
        proposed_amount=format(row.proposed_amount,'.2f') if row.proposed_amount is not None else None,
        proposed_quantity=row.proposed_quantity,created_at=row.created_at)
