"""Request/response schemas for the StarAct API."""

from datetime import datetime
from typing import Literal
from uuid import UUID
from decimal import Decimal

from pydantic import BaseModel, Field, ConfigDict, field_validator, model_validator
from app.services.phone import validate_mobile
from app.services.categories import validate_category


class OTPRequest(BaseModel):
    phone: str = Field(min_length=10, max_length=15)


class OTPVerify(BaseModel):
    phone: str
    code: str


class SessionInfo(BaseModel):
    phone: str
    role: str
    token: str | None = None


class WriteModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class InquiryCreate(WriteModel):
    post_id: int
    business_id: int
    target_business_id: int | None = None


class MessageCreate(WriteModel):
    body: str = Field(min_length=1,max_length=4000)
    proposed_amount: Decimal | None = Field(default=None,ge=0,max_digits=14,decimal_places=2)
    proposed_quantity: str = Field(default='',max_length=120)


class BusinessCreate(WriteModel):
    name: str = Field(min_length=2, max_length=160)
    category: str = "general"
    description: str = Field(default="", max_length=2000)
    locality: str = Field(min_length=2, max_length=120)
    city: Literal["Meerut"] = "Meerut"
    address: str = Field(default="", max_length=500)
    phone: str
    gst_number: str = Field(default="", max_length=15)
    type: Literal["supplier", "buyer", "both"] = "both"
    publish_contact: bool = False
    lat: float | None = Field(default=None, ge=-90, le=90)
    lng: float | None = Field(default=None, ge=-180, le=180)

    _phone = field_validator('phone')(validate_mobile)
    _category = field_validator('category')(validate_category)

    @model_validator(mode='after')
    def paired_coordinates(self):
        if (self.lat is None) != (self.lng is None):
            raise ValueError('Provide both coordinates or neither')
        return self


class BusinessPatch(WriteModel):
    name: str | None = Field(default=None, min_length=2, max_length=160)
    category: str | None = None
    description: str | None = Field(default=None, max_length=2000)
    locality: str | None = Field(default=None, min_length=2, max_length=120)
    city: Literal["Meerut"] | None = None
    address: str | None = Field(default=None, max_length=500)
    phone: str | None = None
    gst_number: str | None = Field(default=None, max_length=15)
    type: Literal["supplier", "buyer", "both"] | None = None
    publish_contact: bool | None = None
    lat: float | None = Field(default=None, ge=-90, le=90)
    lng: float | None = Field(default=None, ge=-180, le=180)

    @field_validator('phone')
    @classmethod
    def phone_value(cls, value):
        return validate_mobile(value) if value is not None else value

    @field_validator('category')
    @classmethod
    def category_value(cls, value):
        return validate_category(value) if value is not None else value


class PublicBusiness(BaseModel):
    id: int
    name: str
    type: str
    category: str
    description: str
    locality: str
    city: str
    phone: str | None
    lat: float | None
    lng: float | None
    verification_state: str
    created_at: datetime


class BusinessOut(PublicBusiness):
    owner_id: UUID | None
    address: str
    phone: str
    source: str
    gst_number: str
    publish_contact: bool


class OwnerAssignment(WriteModel):
    owner_id: UUID
    reason: str = Field(min_length=5, max_length=1000)


class RFQCreate(WriteModel):
    buyer_id: int
    description: str = Field(min_length=10, max_length=2000)
    quantity: str = Field(default="", max_length=120)
    category: str = "general"
    _category = field_validator('category')(validate_category)


class PostCreate(WriteModel):
    business_id: int
    kind: Literal['supply', 'demand']
    title: str = Field(min_length=5, max_length=160)
    description: str = Field(min_length=10, max_length=2000)
    quantity: str = Field(min_length=1, max_length=120)
    unit: str = Field(min_length=1, max_length=40)
    category: str = 'general'
    visibility: Literal['private', 'public'] = 'private'
    locality: str = Field(min_length=2, max_length=120)
    indicative_price: Decimal | None = Field(default=None, ge=0, max_digits=14, decimal_places=2)
    availability: str = Field(default='', max_length=160)
    _category = field_validator('category')(validate_category)


class PostPatch(WriteModel):
    title: str | None = Field(default=None, min_length=5, max_length=160)
    description: str | None = Field(default=None, min_length=10, max_length=2000)
    quantity: str | None = Field(default=None, min_length=1, max_length=120)
    unit: str | None = Field(default=None, min_length=1, max_length=40)
    category: str | None = None
    visibility: Literal['private', 'public'] | None = None
    locality: str | None = Field(default=None, min_length=2, max_length=120)
    indicative_price: Decimal | None = Field(default=None, ge=0, max_digits=14, decimal_places=2)
    availability: str | None = Field(default=None, max_length=160)
    post_state: Literal['open', 'closed'] | None = None
    @field_validator('category')
    @classmethod
    def valid_category(cls, value):
        return validate_category(value) if value is not None else value


class MatchOut(BaseModel):
    id: int
    score: float
    reason: str
    business: PublicBusiness


class RFQOut(BaseModel):
    id: int
    description: str
    quantity: str
    category: str
    buyer_name: str
    status: str
    created_at: datetime


class OrderCreate(WriteModel):
    rfq_id: int
    business_id: int
    agreed_amount: Decimal | None = Field(default=None,ge=0,max_digits=14,decimal_places=2)
    agreed_quantity: str = Field(default='',max_length=120)
    agreed_details: str = Field(default='',max_length=2000)


class SupplyOrderCreate(WriteModel):
    supply_id: int
    buyer_business_id: int
    agreed_amount: Decimal | None = Field(default=None,ge=0,max_digits=14,decimal_places=2)
    agreed_quantity: str = Field(min_length=1,max_length=120)
    agreed_details: str = Field(default='',max_length=2000)


class InquiryOrderCreate(WriteModel):
    agreed_amount: Decimal | None = Field(default=None,ge=0,max_digits=14,decimal_places=2)
    agreed_quantity: str = Field(min_length=1,max_length=120)
    agreed_details: str = Field(default='',max_length=2000)


class OrderStatusUpdate(WriteModel):
    status: str
    reason: str = Field(min_length=5, max_length=1000)


class OrderOut(BaseModel):
    id: int
    rfq_id: int
    supplier_id: int
    buyer_id: int | None = None
    source_supply_id: int | None = None
    inquiry_id: int | None = None
    agreed_amount: str | None = None
    agreed_quantity: str = ''
    agreed_details: str = ''
    permitted_actions: list[str] = Field(default_factory=list)
    can_request_transport: bool = False
    buyer_name: str
    supplier_name: str
    rfq_summary: str
    status: str
    created_at: datetime
    accepted_at: datetime | None = None
    declined_at: datetime | None = None
    delivered_at: datetime | None = None
    cancelled_at: datetime | None = None
    booking: "BookingOut | None" = None


class TransportPartnerCreate(WriteModel):
    name: str = Field(min_length=2, max_length=160)
    phone: str
    vehicle_type: str = "tempo"
    service_area: Literal["Meerut"] = "Meerut"
    _phone = field_validator('phone')(validate_mobile)


class TransportPartnerPatch(WriteModel):
    name: str | None = Field(default=None, min_length=2, max_length=160)
    phone: str | None = None
    vehicle_type: str | None = None
    available: bool | None = None
    @field_validator('phone')
    @classmethod
    def phone_value(cls, value):
        return validate_mobile(value) if value is not None else value


class BookingQuoteRequest(WriteModel):
    order_id: int
    transport_partner_id: int
    distance_km: Decimal = Field(gt=0,le=500,max_digits=8,decimal_places=2)


class BookingCreate(BookingQuoteRequest):
    pickup_address: str = Field(default="", max_length=500)
    drop_address: str = Field(default="", max_length=500)


class BookingOut(BaseModel):
    id: int
    order_id: int
    partner_name: str
    vehicle_type: str
    pickup_address: str
    drop_address: str
    distance_km: str
    fare: str
    commission: str
    commission_rate: str | None = None
    transport_partner_id: int
    permitted_actions: list[str] = Field(default_factory=list)
    accepted_at: datetime | None = None
    picked_up_at: datetime | None = None
    delivered_at: datetime | None = None
    declined_at: datetime | None = None
    cancelled_at: datetime | None = None
    status: str
    created_at: datetime


class PublicTransportPartner(BaseModel):
    id: int
    name: str
    vehicle_type: str
    service_area: str
    verified: bool
    available: bool
    base_fare_per_km: Decimal


class TransportPartnerOut(PublicTransportPartner):
    id: int
    name: str
    phone: str
    vehicle_type: str
    service_area: str
    verified: bool
    base_fare_per_km: Decimal
    owner_id: UUID | None


class AdminOverview(BaseModel):
    total_businesses: int
    verified: int
    unverified: int
    total_rfqs: int
    total_orders: int
    total_bookings: int
    total_commission: float
    total_transporters: int = 0
    verified_transporters: int = 0


class ImportResult(BaseModel):
    businesses_created: int
    businesses_updated: int
    transporters_created: int
    transporters_updated: int
    errors: list[str]


class SupplierWorkspace(BaseModel):
    businesses: list[BusinessOut]
    orders: list[OrderOut]
    matches: list[MatchOut]


class TransportWorkspace(BaseModel):
    partners: list[TransportPartnerOut]
    bookings: list[BookingOut]


OrderOut.model_rebuild()
SupplierWorkspace.model_rebuild()


class VerificationRequest(WriteModel):
    verified: bool
    reason: str = Field(min_length=5,max_length=1000)


class ReconciliationRequest(WriteModel):
    status: Literal['confirmed','accepted','cancelled','declined']
    reason: str = Field(min_length=5,max_length=1000)
