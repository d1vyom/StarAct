"""Request/response schemas for the StarAct API."""
from datetime import datetime

from pydantic import BaseModel, Field


# --- Auth ---
class OTPRequest(BaseModel):
    phone: str = Field(min_length=10, max_length=15)


class OTPVerify(BaseModel):
    phone: str
    code: str


class SessionInfo(BaseModel):
    phone: str
    role: str  # buyer | admin


# --- Businesses ---
class BusinessCreate(BaseModel):
    name: str
    category: str = "general"
    description: str = ""
    address: str = ""
    phone: str = ""
    gst_number: str = ""
    type: str = "supplier"  # supplier | buyer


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


class BusinessClaim(BaseModel):
    """Claim a seeded listing: business finds itself by phone, completes profile."""

    phone: str
    name: str = ""
    category: str = ""
    description: str = ""
    gst_number: str = ""


# --- RFQ ---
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


# --- Orders & bookings ---
class OrderCreate(BaseModel):
    rfq_id: int
    business_id: int  # chosen supplier


class OrderOut(BaseModel):
    id: int
    rfq_id: int
    supplier_id: int
    buyer_name: str
    supplier_name: str
    rfq_summary: str
    status: str
    created_at: datetime
    booking: "BookingOut | None" = None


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


# --- Admin ---
class AdminOverview(BaseModel):
    total_businesses: int
    verified: int
    unverified: int
    total_rfqs: int
    total_orders: int
    total_bookings: int
    total_commission: float


OrderOut.model_rebuild()
