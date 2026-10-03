"""StarAct core data models.

Postgres (Supabase) is the primary store. Embeddings are JSON text so the
same code runs on SQLite dev fallback; a pgvector column migration can be
added later without changing field names.
"""

from datetime import datetime, timezone

from sqlmodel import Field, SQLModel


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Business(SQLModel, table=True):
    """Supplier or buyer business — paper & packaging, Meerut only."""

    id: int | None = Field(default=None, primary_key=True)
    name: str = Field(index=True)
    type: str = Field(default="supplier")  # supplier | buyer
    category: str = Field(index=True, default="general")
    description: str = Field(default="")
    address: str = Field(default="")
    lat: float | None = None
    lng: float | None = None
    phone: str = Field(default="")
    verification_state: str = Field(default="unverified", index=True)  # unverified|contacted|verified
    source: str = Field(default="manual")  # maps | manual
    gst_number: str = Field(default="")
    embedding: str | None = None
    created_at: datetime = Field(default_factory=utcnow)


class RFQ(SQLModel, table=True):
    """Buyer requirement in plain language."""

    id: int | None = Field(default=None, primary_key=True)
    buyer_id: int | None = Field(default=None, foreign_key="business.id")
    buyer_name: str = Field(default="")
    description: str = Field(default="")
    quantity: str = Field(default="")
    category: str = Field(default="general")
    status: str = Field(default="pending", index=True)  # pending|matching|matched|ordered
    embedding: str | None = None
    created_at: datetime = Field(default_factory=utcnow)


class Match(SQLModel, table=True):
    """Ranked RFQ → supplier match with score and reason."""

    id: int | None = Field(default=None, primary_key=True)
    rfq_id: int = Field(foreign_key="rfq.id", index=True)
    business_id: int = Field(foreign_key="business.id", index=True)
    score: float = Field(default=0.0)
    reason: str = Field(default="")
    created_at: datetime = Field(default_factory=utcnow)


class Order(SQLModel, table=True):
    """Confirmed deal — pricing negotiated off-platform."""

    id: int | None = Field(default=None, primary_key=True)
    rfq_id: int = Field(foreign_key="rfq.id", index=True)
    supplier_id: int = Field(foreign_key="business.id", index=True)
    buyer_id: int | None = Field(default=None, foreign_key="business.id", index=True)
    status: str = Field(default="confirmed", index=True)  # confirmed|in_transit|delivered
    created_at: datetime = Field(default_factory=utcnow)


class TransportPartner(SQLModel, table=True):
    """Local fleet partner: e-rickshaw, auto, cab, chota hathi, tempo, mini-truck, truck."""

    id: int | None = Field(default=None, primary_key=True)
    name: str = Field(index=True)
    phone: str = Field(default="")
    vehicle_type: str = Field(default="tempo", index=True)
    service_area: str = Field(default="Meerut")
    verified: bool = Field(default=False)
    base_fare_per_km: float = Field(default=25.0)
    created_at: datetime = Field(default_factory=utcnow)


class Booking(SQLModel, table=True):
    """Transport booking — commission applies to fare only."""

    id: int | None = Field(default=None, primary_key=True)
    order_id: int = Field(foreign_key="order.id", index=True)
    transport_partner_id: int = Field(foreign_key="transportpartner.id", index=True)
    pickup_address: str = Field(default="")
    drop_address: str = Field(default="")
    distance_km: float = Field(default=0.0)
    fare: float = Field(default=0.0)
    commission: float = Field(default=0.0)
    status: str = Field(default="booked", index=True)
    created_at: datetime = Field(default_factory=utcnow)


class OtpCode(SQLModel, table=True):
    """Persisted phone OTP — replaces the old in-memory dict."""

    id: int | None = Field(default=None, primary_key=True)
    phone: str = Field(index=True)
    code: str
    expires_at: datetime
    created_at: datetime = Field(default_factory=utcnow)
