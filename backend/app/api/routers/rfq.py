from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from sqlmodel import Session, select

from app.api.serializers import business_out
from app.core.db import get_session
from app.services.phone import normalize_phone
from app.models import Business, Match, RFQ
from app.schemas import MatchOut, RFQCreate, RFQOut
from app.tasks import generate_rfq_embedding_and_matches

router = APIRouter(tags=["rfq"])


@router.post("/api/rfq", response_model=RFQOut)
def submit_rfq(
    payload: RFQCreate,
    background: BackgroundTasks,
    session: Session = Depends(get_session),
) -> RFQOut:
    rfq = RFQ(
        description=payload.description,
        quantity=payload.quantity,
        category=payload.category,
        buyer_name=payload.buyer_name or "Guest Buyer",
        phone=normalize_phone(payload.phone) if payload.phone else "",
        status="pending",
    )
    session.add(rfq)
    session.commit()
    session.refresh(rfq)
    background.add_task(generate_rfq_embedding_and_matches, rfq.id)
    return RFQOut(
        id=rfq.id,
        description=rfq.description,
        quantity=rfq.quantity,
        category=rfq.category,
        buyer_name=rfq.buyer_name,
        status=rfq.status,
        created_at=rfq.created_at,
    )


@router.get("/api/rfq/{rfq_id}/matches", response_model=list[MatchOut])
def get_matches(rfq_id: int, session: Session = Depends(get_session)) -> list[MatchOut]:
    if not session.get(RFQ, rfq_id):
        raise HTTPException(status_code=404, detail="RFQ not found")
    rows = session.exec(select(Match).where(Match.rfq_id == rfq_id).order_by(Match.score.desc())).all()
    out: list[MatchOut] = []
    for m in rows[:10]:
        b = session.get(Business, m.business_id)
        if b:
            out.append(MatchOut(id=m.id, score=m.score, reason=m.reason, business=business_out(b)))
    return out


@router.get("/api/rfq/{rfq_id}", response_model=RFQOut)
def get_rfq(rfq_id: int, session: Session = Depends(get_session)) -> RFQOut:
    rfq = session.get(RFQ, rfq_id)
    if not rfq:
        raise HTTPException(status_code=404, detail="RFQ not found")
    return RFQOut(
        id=rfq.id,
        description=rfq.description,
        quantity=rfq.quantity,
        category=rfq.category,
        buyer_name=rfq.buyer_name,
        status=rfq.status,
        created_at=rfq.created_at,
    )
