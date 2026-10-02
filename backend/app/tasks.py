"""Background matching pipeline.

Runs via FastAPI BackgroundTasks in dev. Signatures mirror Celery tasks
so moving to Celery + Redis is a decorator change, not a rewrite.
"""

from sqlmodel import Session, select

from app.db import _get_engine
from app.embeddings import category_bonus, cosine_similarity, deserialize, embed, serialize
from app.models import Business, Match, RFQ


def generate_rfq_embedding_and_matches(rfq_id: int) -> None:
    with Session(_get_engine()) as session:
        rfq = session.get(RFQ, rfq_id)
        if not rfq:
            return
        rfq.status = "matching"
        session.add(rfq)
        session.commit()

        vec = embed(f"{rfq.description} {rfq.quantity} {rfq.category}")
        rfq.embedding = serialize(vec)
        rfq.status = "matched"
        session.add(rfq)

        for old in session.exec(select(Match).where(Match.rfq_id == rfq_id)).all():
            session.delete(old)

        suppliers = session.exec(
            select(Business).where(
                Business.type == "supplier",
                Business.verification_state == "verified",
            )
        ).all()

        rfq_text = f"{rfq.description} {rfq.quantity}"
        for supplier in suppliers:
            svec = deserialize(supplier.embedding)
            if not svec:
                svec = embed(f"{supplier.category} supplier Meerut. {supplier.description} {supplier.name}")
                supplier.embedding = serialize(svec)
                session.add(supplier)
            score = cosine_similarity(vec, svec) + category_bonus(rfq.category, supplier.category)
            session.add(
                Match(
                    rfq_id=rfq_id,
                    business_id=supplier.id,
                    score=round(score, 4),
                    reason=_reason_for(rfq_text, supplier),
                )
            )
        session.commit()


def _reason_for(rfq_text: str, supplier: Business) -> str:
    stopwords = {
        "for", "and", "the", "with", "our", "your", "need", "needs", "from",
        "per", "are", "is", "to", "of", "a", "an", "in", "on", "we", "want",
    }
    tokens = {t for t in rfq_text.lower().replace(",", " ").split() if t not in stopwords}
    cat = supplier.category.replace("_", " ")
    hits = [w for w in supplier.description.lower().split() if w.strip(".,") in tokens]
    parts = [f"{cat} specialist in Meerut"]
    if hits:
        parts.append(f"matches: {', '.join(sorted(set(h.strip('.,') for h in hits)))[:60]}")
    if supplier.gst_number:
        parts.append("GST registered")
    return " · ".join(parts)
