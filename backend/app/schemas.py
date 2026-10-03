"""Request/response schemas for the StarAct API."""

from datetime import datetime

from pydantic import BaseModel, Field


class OTPRequest(BaseModel):
    phone: str = Field(min_length=10, max_length=15)


class OTPVerify(BaseModel):
    phone: str
    code: str


class SessionInfo(BaseModel):
    phone: str
    role: str
    token: str | None = None


class BusinessCreate(BaseModel):
    name: str
    category: str = "general"
    description: str = ""
    address: str = ""
    phone: str = ""
    gst_number: str = ""
    type: str = "supplier"


class BusinessOut(BaseModel):
    id: int
    name: str
    type: str
    category: str
    description: str
    address: str
    phone: str
    verification_state: str
    source: str
    gst_number: str
    created_at: datetime


class RFQCreate(BaseModel):
    description: str = Field(min_length=10, max_length=2000)
    quantity: str = ""
    category: str = "general"
    buyer_name: str = ""
    phone: str = ""


class MatchOut(BaseModel):
    id: int
    score: float
    reason: str
    business: BusinessOut


class RFQOut(BaseModel):
    id: int
    description: str
    quantity: str
    category: str
    buyer_name: str
    status: str
    created_at: datetime


class OrderCreate(BaseModel):
    rfq_id: int
    business_id: int


class OrderStatusUpdate(BaseModel):
    status: str


class OrderOut(BaseModel):
    id: int
    rfq_id: int
    supplier_id: int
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


class TransportPartnerCreate(BaseModel):
    name: str
    phone: str = ""
    vehicle_type: str = "tempo"
    service_area: str = "Meerut"


class BookingCreate(BaseModel):
    order_id: int
    transport_partner_id: int
    pickup_address: str = ""
    drop_address: str = ""
    distance_km: float = Field(gt=0, le=500)


class BookingOut(BaseModel):
    id: int
    order_id: int
    partner_name: str
    vehicle_type: str
    pickup_address: str
    drop_address: str
    distance_km: float
    fare: float
    commission: float
    status: str
    created_at: datetime


class TransportPartnerOut(BaseModel):
    id: int
    name: str
    phone: str
    vehicle_type: str
    service_area: str
    verified: bool
    base_fare_per_km: float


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
