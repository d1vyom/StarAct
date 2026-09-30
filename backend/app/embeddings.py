"""Hybrid embedding + matching engine.

- If OPENAI_API_KEY is set: real semantic embeddings via text-embedding-3-small
  (OpenAI-compatible REST call, no SDK needed).
- Otherwise: built-in deterministic local model — hashed bag-of-words with
  synonym-aware term expansion (kraft≈brown, corrugated≈carton, etc.),
  unit-normalized vectors, cosine similarity.

Both produce fixed-size float vectors; cosine similarity works identically on
either, so swapping to OpenAI (or pgvector) requires no downstream changes.
"""
import hashlib
import json
import math
import re

from app.config import settings

EMBED_DIM = 512

_WORD_RE = re.compile(r"[a-z0-9]+")

# Domain synonym groups — one mention lights up all related terms.
SYNONYM_GROUPS: list[list[str]] = [
    ["kraft", "brown", "gsm"],
    ["corrugated", "carton", "box", "boxes", "cartons", "ply"],
    ["duplex", "coated", "board", "ivory"],
    ["newsprint", "offset", "printing", "printed", "print"],
    ["tissue", "napkin", "hygienic", "soft"],
    ["copier", "a4", "office", "bond"],
    ["roll", "rolls", "reel", "reels"],
    ["sheet", "sheets", "ream", "reams"],
    ["kg", "kilogram", "kilograms", "ton", "tonne", "tons"],
    ["weekly", "monthly", "daily", "recurring", "regular"],
    ["wholesale", "bulk", "supplier", "manufacturer", "dealer", "distributor"],
    ["packaging", "packing", "wrap", "wrapping", "bubble"],
    ["paper", "papers", "kagaz"],
]


def _tokenize(text: str) -> list[str]:
    return _WORD_RE.findall(text.lower())


def _expand(tokens: list[str]) -> list[str]:
    expanded = list(tokens)
    for group in SYNONYM_GROUPS:
        hits = [t for t in tokens if t in group]
        if hits:
            for t in group:
                if t not in expanded:
                    expanded.append(t)
    return expanded


def _hash_index(token: str) -> int:
    digest = hashlib.md5(token.encode("utf-8")).digest()
    return int.from_bytes(digest[:4], "big") % EMBED_DIM


def local_embed(text: str) -> list[float]:
    """Deterministic hashed embedding with synonym expansion."""
    vec = [0.0] * EMBED_DIM
    tokens = _expand(_tokenize(text))
    for token in tokens:
        idx = _hash_index(token)
        vec[idx] += 1.0
    norm = math.sqrt(sum(v * v for v in vec))
    if norm > 0:
        vec = [v / norm for v in vec]
    return vec


def openai_embed(texts: list[str]) -> list[list[float]]:
    """Call OpenAI embeddings API directly over REST."""
    import httpx

    resp = httpx.post(
        "https://api.openai.com/v1/embeddings",
        headers={"Authorization": f"Bearer {settings.openai_api_key}"},
        json={"model": "text-embedding-3-small", "input": texts},
        timeout=30,
    )
    resp.raise_for_status()
    data = resp.json()["data"]
    return [item["embedding"] for item in data]


def embed(text: str) -> list[float]:
    """Embed one text using the best available provider."""
    if settings.openai_api_key:
        return openai_embed([text])[0]
    return local_embed(text)


def embed_batch(texts: list[str]) -> list[list[float]]:
    if settings.openai_api_key:
        return openai_embed(texts)
    return [local_embed(t) for t in texts]


def serialize(vec: list[float]) -> str:
    return json.dumps(vec)


def deserialize(raw: str | None) -> list[float]:
    if not raw:
        return []
    return json.loads(raw)


def cosine_similarity(a: list[float], b: list[float]) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    if na == 0 or nb == 0:
        return 0.0
    return dot / (na * nb)


def category_bonus(rfq_category: str, business_category: str) -> float:
    """Small boost when categories align exactly."""
    if not rfq_category or rfq_category in ("general", "any"):
        return 0.0
    return 0.08 if rfq_category.strip().lower() == business_category.strip().lower() else 0.0
