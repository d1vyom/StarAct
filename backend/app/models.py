"""StarAct core data models. Postgres (Supabase) is the primary store."""

from datetime import datetime, timezone

from sqlmodel import Field, SQLModel


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Business(SQLModel, table=True):
    """Supplier or buyer — paper & packaging, Meerut only."""

    id: int | None = Field(default=None, primary_key=True)
    name: str = Field(index=True)
    type: str = Field(default="supplier")
    category: str = Field(index=True, default="general")
    description: str = Field(default="")
    address: str = Field(default="")
    lat: float | None = None
    lng: float | None = None
    phone: str = Field(default="")
    verification_state: str = Field(default="unverified", index=True)
    source: str = Field(default="manual")
    gst_number: str = Field(default="")
    embedding: str | None = None
    created_at: datetime = Field(default_factory=utcnow)


class RFQ(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    buyer_id: int | None = Field(default=None, foreign_key="business.id")
    buyer_name: str = Field(default="")
    # Normalized buyer phone — lets the buyer authenticate to cancel/manage.
    phone: str = Field(default="")
    description: str = Field(default="")
    quantity: str = Field(default="")
    category: str = Field(default="general")
    status: str = Field(default="pending", index=True)
    embedding: str | None = None
    created_at: datetime = Field(default_factory=utcnow)


class Match(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    rfq_id: int = Field(foreign_key="rfq.id", index=True)
    business_id: int = Field(foreign_key="business.id", index=True)
    score: float = Field(default=0.0)
    reason: str = Field(default="")
    created_at: datetime = Field(default_factory=utcnow)


class Order(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    rfq_id: int = Field(foreign_key="rfq.id", index=True)
    supplier_id: int = Field(foreign_key="business.id", index=True)
    buyer_id: int | None = Field(default=None, foreign_key="business.id", index=True)
    status: str = Field(default="confirmed", index=True)
    created_at: datetime = Field(default_factory=utcnow)
    # Lifecycle timestamps — null until the transition happens.
    accepted_at: datetime | None = None
    declined_at: datetime | None = None
    delivered_at: datetime | None = None
    cancelled_at: datetime | None = None


class TransportPartner(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    name: str = Field(index=True)
    phone: str = Field(default="")
    vehicle_type: str = Field(default="tempo", index=True)
    service_area: str = Field(default="Meerut")
    verified: bool = Field(default=False)
    base_fare_per_km: float = Field(default=25.0)
    created_at: datetime = Field(default_factory=utcnow)


class Booking(SQLModel, table=True):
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
    id: int | None = Field(default=None, primary_key=True)
    phone: str = Field(index=True)
    code: str
    expires_at: datetime
    created_at: datetime = Field(default_factory=utcnow)


class PhoneSession(SQLModel, table=True):
    """A proven phone identity.

    Created when an OTP is verified; the raw token goes back to the client once
    (it is stored hashed) and is presented as `X-Session-Token` thereafter.
    Sessions expire but never expire a workspace permission early — the client
    re-authenticates when the API returns 401.
    """

    id: int | None = Field(default=None, primary_key=True)
    phone: str = Field(index=True)
    token_hash: str = Field(index=True, unique=True)
    role: str = Field(default="workspace")
    expires_at: datetime = Field(index=True)
    created_at: datetime = Field(default_factory=utcnow)
    last_used_at: datetime | None = None
