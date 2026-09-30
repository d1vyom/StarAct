"""StarAct core data models (Tech.md).

Embeddings are stored as JSON text for portability (SQLite ↔ Postgres).
When moving to Postgres+pgvector, a migration can add a vector column
while keeping the same field name.
"""
from datetime import datetime, timezone

from sqlmodel import Field, SQLModel


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Business(SQLModel, table=True):
    """A supplier or buyer business in the paper & packaging vertical (Meerut)."""

    id: int | None = Field(default=None, primary_key=True)
    name: str = Field(index=True)
    type: str = Field(default="supplier")  # supplier | buyer
    category: str = Field(index=True, default="general")
    description: str = Field(default="")
    address: str = Field(default="")
    lat: float | None = None
    lng: float | None = None
    phone: str = Field(default="")
    # Data.md verification states: unverified | contacted | verified
    verification_state: str = Field(default="unverified", index=True)
    source: str = Field(default="manual")  # maps | manual
    gst_number: str = Field(default="")
    embedding: str | None = None  # JSON-encoded vector
    created_at: datetime = Field(default_factory=utcnow)


class RFQ(SQLModel, table=True):
    """Buyer requirement posted in plain language."""

    id: int | None = Field(default=None, primary_key=True)
    buyer_id: int | None = Field(default=None, foreign_key="business.id")
    buyer_name: str = Field(default="")
    description: str = Field(default="")
    quantity: str = Field(default="")
    category: str = Field(default="general")
    # pending | matching | matched | ordered
    status: str = Field(default="pending", index=True)
    embedding: str | None = None
    created_at: datetime = Field(default_factory=utcnow)


class Match(SQLModel, table=True):
    """A ranked RFQ → supplier match with score and human-readable reason."""

    id: int | None = Field(default=None, primary_key=True)
    rfq_id: int = Field(foreign_key="rfq.id", index=True)
    business_id: int = Field(foreign_key="business.id", index=True)
    score: float = Field(default=0.0)
    reason: str = Field(default="")
    created_at: datetime = Field(default_factory=utcnow)


class Order(SQLModel, table=True):
    """A confirmed deal between a buyer and a supplier (pricing off-platform)."""

    id: int | None = Field(default=None, primary_key=True)
    rfq_id: int = Field(foreign_key="rfq.id", index=True)
    supplier_id: int = Field(foreign_key="business.id", index=True)
    # Nullable: guest buyers post RFQs without a registered buyer record
    buyer_id: int | None = Field(default=None, foreign_key="business.id", index=True)
    # confirmed | in_transit | delivered
    status: str = Field(default="confirmed", index=True)
    created_at: datetime = Field(default_factory=utcnow)


class TransportPartner(SQLModel, table=True):
    """Local tempo/mini-truck operator (simulated for Phase 0 demo)."""

    id: int | None = Field(default=None, primary_key=True)
    name: str = Field(index=True)
    phone: str = Field(default="")
    vehicle_type: str = Field(default="tempo")  # tempo | mini_truck | truck
    service_area: str = Field(default="Meerut")
    verified: bool = Field(default=True)
    base_fare_per_km: float = Field(default=25.0)
    created_at: datetime = Field(default_factory=utcnow)


class Booking(SQLModel, table=True):
    """Transport booking for an order; commission applies to fare only (Brain.md)."""

    id: int | None = Field(default=None, primary_key=True)
    order_id: int = Field(foreign_key="order.id", index=True)
    transport_partner_id: int = Field(foreign_key="transportpartner.id", index=True)
    pickup_address: str = Field(default="")
    drop_address: str = Field(default="")
    distance_km: float = Field(default=0.0)
    fare: float = Field(default=0.0)
    commission: float = Field(default=0.0)  # fare × settings.commission_rate
    # booked | pickup_scheduled | in_transit | delivered
    status: str = Field(default="booked", index=True)
    created_at: datetime = Field(default_factory=utcnow)
