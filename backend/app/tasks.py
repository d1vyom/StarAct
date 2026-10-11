"""Background matching pipeline.

Runs via FastAPI BackgroundTasks in dev; signatures mirror Celery tasks so a
later move to Celery + Redis is a decorator change, not a rewrite. Nothing in
here ever runs inside a request handler.
"""

from sqlmodel import Session, select

from app.core.db import _get_engine
from app.models import Business, Match, RFQ
from app.services.embeddings import (
    category_bonus,
    cosine_similarity,
    deserialize,
    embed,
    serialize,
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
    """Embed the RFQ, then rank every verified supplier against it."""
    with Session(_get_engine()) as session:
        rfq = session.get(RFQ, rfq_id)
        if not rfq:
            return

        rfq.status = "matching"
        session.add(rfq)
        session.commit()

        vec = embed(f"{rfq.description} {rfq.quantity} {rfq.category}")
        rfq.embedding = serialize(vec)

        for old in session.exec(select(Match).where(Match.rfq_id == rfq_id)).all():
            session.delete(old)

        suppliers = session.exec(
            select(Business).where(
                Business.type.in_(["supplier", "both"]),
                Business.verification_state == "verified",
            )
        ).all()

        rfq_text = f"{rfq.description} {rfq.quantity}"
        for supplier in suppliers:
            svec = deserialize(supplier.embedding)
            if not svec:
                svec = embed(_supplier_text(supplier))
                supplier.embedding = serialize(svec)
                session.add(supplier)
            score = cosine_similarity(vec, svec) + category_bonus(
                rfq.category, supplier.category
            )
            session.add(
                Match(
                    rfq_id=rfq_id,
                    business_id=supplier.id,
                    score=round(score, 4),
                    reason=reason_for(rfq_text, supplier),
                )
            )

        rfq.status = "matched"
        session.add(rfq)
        session.commit()
