"""StarAct core data models. Postgres (Supabase) is the primary store."""

from datetime import datetime, timezone
from uuid import UUID, uuid4
from decimal import Decimal
from sqlalchemy import Column, LargeBinary, Numeric, UniqueConstraint, CheckConstraint, Index, text

from sqlmodel import Field, SQLModel


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Business(SQLModel, table=True):
    """Local business; ownership is an explicit managed-account identity."""

    id: int | None = Field(default=None, primary_key=True)
    owner_id: UUID | None = Field(default=None, index=True)
    import_key: str | None = Field(default=None, index=True, unique=True)
    name: str = Field(index=True)
    type: str = Field(default="supplier")
    category: str = Field(index=True, default="general")
    description: str = Field(default="")
    address: str = Field(default="")
    locality: str = Field(default="")
    city: str = Field(default="Meerut")
    publish_contact: bool = Field(default=False)
    lat: float | None = None
    lng: float | None = None
    phone: str = Field(default="")
    verification_state: str = Field(default="unverified", index=True)
    source: str = Field(default="manual")
    gst_number: str = Field(default="")
    embedding: str | None = None
    created_at: datetime = Field(default_factory=utcnow)


class RFQ(SQLModel, table=True):
    __table_args__ = (Index('ix_rfq_public_kind_category', 'visibility', 'post_state', 'kind', 'category'),)
    id: int | None = Field(default=None, primary_key=True)
    photo_asset_id: UUID | None = Field(default=None, foreign_key='postphotoasset.id', index=True)
    owner_id: UUID | None = Field(default=None, index=True)
    business_id: int | None = Field(default=None, foreign_key='business.id', index=True)
    kind: str = Field(default='demand')
    title: str = Field(default='')
    visibility: str = Field(default='private')
    locality: str = Field(default='')
    unit: str = Field(default='')
    indicative_price: Decimal | None = Field(default=None, sa_column=Column(Numeric(14, 2)))
    availability: str = Field(default='')
    post_state: str = Field(default='open')
    matching_error: str | None = None
    matching_started_at: datetime | None = None
    buyer_id: int | None = Field(default=None, foreign_key="business.id")
    buyer_name: str = Field(default="")
    # Historical contact only; phone never grants access.
    phone: str = Field(default="")
    description: str = Field(default="")
    quantity: str = Field(default="")
    category: str = Field(default="general")
    status: str = Field(default="pending", index=True)
    embedding: str | None = None
    created_at: datetime = Field(default_factory=utcnow)


class PostPhotoAsset(SQLModel, table=True):
    __table_args__ = (
        CheckConstraint("state IN ('staged','active','cleanup','failed')", name='ck_photo_state'),
        CheckConstraint('width > 0 AND height > 0 AND byte_size > 0 AND byte_size <= 2097152', name='ck_photo_dimensions'),
    )
    id: UUID = Field(default_factory=uuid4, primary_key=True)
    post_id: int = Field(foreign_key='rfq.id', index=True)
    object_key: str = Field(unique=True)
    width: int
    height: int
    byte_size: int
    state: str = Field(default='staged', index=True)
    created_at: datetime = Field(default_factory=utcnow)
    lease_until: datetime
    cleanup_attempts: int = Field(default=0)
    next_attempt_at: datetime | None = None
    cleanup_started_at: datetime | None = None
    error: str | None = None


class Match(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    rfq_id: int = Field(foreign_key="rfq.id", index=True)
    business_id: int = Field(foreign_key="business.id", index=True)
    score: float = Field(default=0.0)
    reason: str = Field(default="")
    created_at: datetime = Field(default_factory=utcnow)


class AdmissionWindow(SQLModel, table=True):
    __table_args__ = (UniqueConstraint('user_id', 'action', 'window_start', name='uq_admission_window'),)
    id: int | None = Field(default=None, primary_key=True)
    user_id: UUID
    action: str
    window_start: int
    count: int = Field(default=0)


class Inquiry(SQLModel, table=True):
    __table_args__ = (UniqueConstraint('post_id', 'responding_business_id', name='uq_inquiry_post_responder'),)
    id: int | None = Field(default=None, primary_key=True)
    post_id: int = Field(foreign_key='rfq.id', index=True)
    post_business_id: int = Field(foreign_key='business.id', index=True)
    responding_business_id: int = Field(foreign_key='business.id', index=True)
    created_at: datetime = Field(default_factory=utcnow)


class Message(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    inquiry_id: int = Field(foreign_key='inquiry.id', index=True)
    author_business_id: int = Field(foreign_key='business.id')
    author_id: UUID
    body: str
    proposed_amount: Decimal | None = Field(default=None, sa_column=Column(Numeric(14,2)))
    proposed_quantity: str = Field(default='')
    created_at: datetime = Field(default_factory=utcnow)


class Order(SQLModel, table=True):
    __table_args__ = (
        Index('uq_order_active_demand','rfq_id',unique=True,postgresql_where=text("status NOT IN ('cancelled','declined','delivered')"),sqlite_where=text("status NOT IN ('cancelled','declined','delivered')")),
        Index('uq_order_active_inquiry','inquiry_id',unique=True,postgresql_where=text("inquiry_id IS NOT NULL AND status NOT IN ('cancelled','declined','delivered')"),sqlite_where=text("inquiry_id IS NOT NULL AND status NOT IN ('cancelled','declined','delivered')")),
    )
    id: int | None = Field(default=None, primary_key=True)
    rfq_id: int = Field(foreign_key="rfq.id", index=True)
    supplier_id: int = Field(foreign_key="business.id", index=True)
    buyer_id: int | None = Field(default=None, foreign_key="business.id", index=True)
    source_supply_id: int | None = Field(default=None,foreign_key='rfq.id',index=True)
    inquiry_id: int | None = Field(default=None,foreign_key='inquiry.id')
    agreed_amount: Decimal | None = Field(default=None,sa_column=Column(Numeric(14,2)))
    agreed_quantity: str = Field(default='')
    agreed_details: str = Field(default='')
    status: str = Field(default="confirmed", index=True)
    needs_review: bool = Field(default=False)
    created_at: datetime = Field(default_factory=utcnow)
    # Lifecycle timestamps — null until the transition happens.
    accepted_at: datetime | None = None
    declined_at: datetime | None = None
    delivered_at: datetime | None = None
    cancelled_at: datetime | None = None


class TransportPartner(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    owner_id: UUID | None = Field(default=None, index=True)
    import_key: str | None = Field(default=None, index=True, unique=True)
    name: str = Field(index=True)
    phone: str = Field(default="")
    vehicle_type: str = Field(default="tempo", index=True)
    service_area: str = Field(default="Meerut")
    verified: bool = Field(default=False)
    available: bool = Field(default=True)
    base_fare_per_km: Decimal = Field(default=Decimal('25.00'),sa_column=Column(Numeric(14,2),nullable=False))
    created_at: datetime = Field(default_factory=utcnow)


class Booking(SQLModel, table=True):
    __table_args__=(Index('uq_booking_active_order','order_id',unique=True,
        postgresql_where=text("status IN ('requested','accepted','picked_up','legacy_booked')"),
        sqlite_where=text("status IN ('requested','accepted','picked_up','legacy_booked')")),)
    id: int | None = Field(default=None, primary_key=True)
    requester_id: UUID | None = Field(default=None, index=True)
    needs_review: bool = Field(default=False)
    order_id: int = Field(foreign_key="order.id", index=True)
    transport_partner_id: int = Field(foreign_key="transportpartner.id", index=True)
    pickup_address: str = Field(default="")
    drop_address: str = Field(default="")
    distance_km: Decimal = Field(default=Decimal('0.00'),sa_column=Column(Numeric(8,2),nullable=False))
    fare: Decimal = Field(default=Decimal('0.00'),sa_column=Column(Numeric(14,2),nullable=False))
    commission: Decimal = Field(default=Decimal('0.00'),sa_column=Column(Numeric(14,2),nullable=False))
    commission_rate: Decimal | None = Field(default=None,sa_column=Column(Numeric(5,4)))
    status: str = Field(default="booked", index=True)
    accepted_at: datetime | None = None
    picked_up_at: datetime | None = None
    delivered_at: datetime | None = None
    declined_at: datetime | None = None
    cancelled_at: datetime | None = None
    accepted_by: UUID | None = None
    picked_up_by: UUID | None = None
    delivered_by: UUID | None = None
    declined_by: UUID | None = None
    cancelled_by: UUID | None = None
    created_at: datetime = Field(default_factory=utcnow)


class AdminAudit(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    action: str
    entity_type: str
    entity_id: int = Field(index=True)
    actor_label: str = Field(default="StarAct team")
    reason: str
    created_at: datetime = Field(default_factory=utcnow)


class OtpCode(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    phone: str = Field(index=True)
    code: str
    expires_at: datetime
    created_at: datetime = Field(default_factory=utcnow)


class PhoneSession(SQLModel, table=True):
    """Historical phone session records; no runtime authentication reads this table."""

    id: int | None = Field(default=None, primary_key=True)
    phone: str = Field(index=True)
    token_hash: str = Field(index=True, unique=True)
    role: str = Field(default="workspace")
    expires_at: datetime = Field(index=True)
    created_at: datetime = Field(default_factory=utcnow)
    last_used_at: datetime | None = None


class ImportJob(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    filename: str
    data: bytes | None = Field(default=None, sa_column=Column(LargeBinary))
    status: str = Field(default='queued', index=True)
    attempts: int = Field(default=0)
    result: str | None = None
    error: str | None = None
    created_at: datetime = Field(default_factory=utcnow)
    started_at: datetime | None = None
    finished_at: datetime | None = None
