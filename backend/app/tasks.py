"""Background task implementations (Data.md pipeline).

Phase 0 runs these via FastAPI BackgroundTasks (fire-and-forget, non-blocking).
Signatures mirror what a Celery task would take, so moving to Celery + Redis
per Tech.md is a decorator change, not a rewrite.
"""
from sqlmodel import Session, select

from app.db import engine
from app.embeddings import category_bonus, cosine_similarity, deserialize, embed, serialize
from app.models import Business, Match, RFQ


def generate_rfq_embedding_and_matches(rfq_id: int) -> None:
    """Data.md pipeline: embed the RFQ, then score against verified suppliers."""
    with Session(engine) as session:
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

        # Clear any stale matches for this RFQ (re-run safety)
        for old in session.exec(select(Match).where(Match.rfq_id == rfq_id)).all():
            session.delete(old)

        # Only verified suppliers are matchable (Data.md: unverified hidden from buyers)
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
            reason = _reason_for(rfq_text, supplier, score)
            session.add(Match(rfq_id=rfq_id, business_id=supplier.id, score=round(score, 4), reason=reason))

        session.commit()


def _reason_for(rfq_text: str, supplier: Business, score: float) -> str:
    """Short human-readable 'why this supplier' line for the match results UI."""
    tokens = set(rfq_text.lower().replace(",", " ").split())
    cat = supplier.category.replace("_", " ")
    hits = [w for w in supplier.description.lower().split() if w.strip(".,") in tokens]
    parts = [f"{cat} specialist in Meerut"]
    if hits:
        parts.append(f"stocks: {', '.join(sorted(set(h.strip('.,') for h in hits)))[:60]}")
    if supplier.gst_number:
        parts.append("GST verified")
    return " · ".join(parts)
