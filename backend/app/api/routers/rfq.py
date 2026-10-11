"""Private legacy requirement adapter. Ownership is independent of contact data."""
from fastapi import APIRouter, BackgroundTasks, Depends
from sqlmodel import Session, select
from app.api.deps import require_user
from app.api.serializers import public_business_out
from app.core.db import get_session
from app.services.authorization import require_owned_business, require_owned_rfq, require_verified_business
from app.services.identity import Principal
from app.models import Business, Match, RFQ, utcnow
from app.schemas import MatchOut, RFQCreate, RFQOut
from app.tasks import generate_rfq_embedding_and_matches
from app.services.admission import consume_quota

router = APIRouter(tags=['rfq'])


def rfq_out(row):
    return RFQOut.model_validate(row, from_attributes=True)


@router.post('/api/rfq', response_model=RFQOut)
def submit_rfq(payload: RFQCreate, background: BackgroundTasks, principal: Principal = Depends(require_user), session: Session = Depends(get_session)):
    buyer = require_owned_business(session, payload.buyer_id, principal)
    require_verified_business(buyer, 'buyer')
    consume_quota(session,principal.user_id,'post',20,3600)
    row = RFQ(**payload.model_dump(), business_id=buyer.id, title=payload.description[:160], locality=buyer.locality,
        owner_id=principal.user_id, buyer_name=buyer.name, phone=buyer.phone, status='matching', matching_started_at=utcnow())
    session.add(row); session.commit(); session.refresh(row)
    background.add_task(generate_rfq_embedding_and_matches, row.id)
    return rfq_out(row)


@router.get('/api/rfq/{rfq_id}/matches', response_model=list[MatchOut])
def matches(rfq_id: int, principal: Principal = Depends(require_user), session: Session = Depends(get_session)):
    require_owned_rfq(session, rfq_id, principal)
    rows = session.exec(select(Match, Business).join(Business, Business.id == Match.business_id).where(Match.rfq_id == rfq_id, Business.verification_state == 'verified', Business.type.in_(['supplier', 'both'])).order_by(Match.score.desc(), Match.id).limit(10)).all()
    return [MatchOut(id=match.id, score=match.score, reason=match.reason, business=public_business_out(business)) for match, business in rows]


@router.get('/api/rfq/{rfq_id}', response_model=RFQOut)
def get_rfq(rfq_id: int, principal: Principal = Depends(require_user), session: Session = Depends(get_session)):
    return rfq_out(require_owned_rfq(session, rfq_id, principal))
