"""Background matching pipeline.

Runs via FastAPI BackgroundTasks in dev; signatures mirror Celery tasks so a
later move to Celery + Redis is a decorator change, not a rewrite. Nothing in
here ever runs inside a request handler.
"""

from sqlmodel import Session, select

from app.core.db import _get_engine
from app.core.config import settings
from app.models import Business, Match, RFQ
from app.services.embeddings import (
    category_bonus,
    cosine_similarity,
    deserialize,
    embed,
    serialize,
    openai_embed,
)
from app.services.matching import reason_for


def _supplier_text(supplier: Business) -> str:
    return (
        f"{supplier.category} supplier in Meerut. "
        f"{supplier.description} {supplier.name}"
    )


def generate_business_embedding(business_id: int) -> None:
    """(Re)compute a supplier's matching vector after registration or verification."""
    with Session(_get_engine()) as session:
        supplier = session.get(Business, business_id)
        if not supplier or supplier.type not in {"supplier", "both"}:
            return
        supplier.embedding = serialize(embed(_supplier_text(supplier)))
        session.add(supplier)
        session.commit()


def generate_rfq_embedding_and_matches(rfq_id: int) -> None:
    """Rank at most 200 category candidates, save ten matches; report provider failure."""
    reservation = None
    for attempt in range(2):
        try:
            with Session(_get_engine()) as session:
                rfq = session.get(RFQ, rfq_id)
                if not rfq or rfq.status != 'matching': return
                if attempt == 0: reservation = rfq.matching_started_at
                if rfq.matching_started_at != reservation: return
                buyer = session.get(Business, rfq.business_id or rfq.buyer_id)
                if not buyer or buyer.verification_state != 'verified' or not buyer.owner_id or rfq.owner_id != buyer.owner_id:
                    rfq.status='failed'; rfq.matching_error='Business verification is required before matching.'
                    session.add(rfq); session.commit(); return
                vec = embed(f'{rfq.description} {rfq.quantity} {rfq.category}')
                statement = select(Business).where(Business.type.in_(['supplier','both']), Business.verification_state == 'verified', Business.owner_id.is_not(None), Business.owner_id != rfq.owner_id)
                if rfq.category != 'general': statement=statement.where(Business.category == rfq.category)
                suppliers=session.exec(statement.order_by(Business.id).limit(200)).all()
                missing=[supplier for supplier in suppliers if len(deserialize(supplier.embedding)) != len(vec)]
                vectors=openai_embed([_supplier_text(supplier) for supplier in missing]) if settings.openai_api_key and missing else [embed(_supplier_text(supplier)) for supplier in missing]
                for supplier,vector in zip(missing,vectors): supplier.embedding=serialize(vector)
                ranked=[]
                for supplier in suppliers:
                    svec=deserialize(supplier.embedding) or embed(_supplier_text(supplier))
                    score=cosine_similarity(vec,svec)+category_bonus(rfq.category,supplier.category)
                    ranked.append((score,supplier))
                ranked.sort(key=lambda item: (-item[0],item[1].id))
                # Fence an interrupted worker after a newer retry reserved the post.
                rfq=session.exec(select(RFQ).where(RFQ.id == rfq_id,RFQ.status == 'matching',RFQ.matching_started_at == reservation).with_for_update().execution_options(populate_existing=True)).first()
                if not rfq: session.rollback(); return
                for old in session.exec(select(Match).where(Match.rfq_id == rfq_id)).all(): session.delete(old)
                for score,supplier in ranked[:10]:
                    session.add(Match(rfq_id=rfq_id,business_id=supplier.id,score=round(score,4),reason=reason_for(f'{rfq.description} {rfq.quantity}',supplier)))
                rfq.embedding=serialize(vec); rfq.status='matched'; rfq.matching_error=None; rfq.matching_started_at=None
                session.add(rfq); session.commit(); return
        except Exception:
            if attempt == 0: continue
            with Session(_get_engine()) as session:
                rfq=session.get(RFQ,rfq_id)
                if rfq and rfq.status == 'matching' and rfq.matching_started_at == reservation:
                    rfq.status='failed'; rfq.matching_error='Matching is temporarily unavailable. Retry from your post.'
                    rfq.matching_started_at=None
                    session.add(rfq); session.commit()
