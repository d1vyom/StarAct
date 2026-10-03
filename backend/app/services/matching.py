"""RFQ ↔ supplier match reasons."""

from app.models import Business


def reason_for(rfq_text: str, supplier: Business) -> str:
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
