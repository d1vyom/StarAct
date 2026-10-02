/** API client + shared types for the StarAct backend. */

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export interface Business {
  id: number;
  name: string;
  type: string;
  category: string;
  description: string;
  address: string;
  phone: string;
  verification_state: "unverified" | "contacted" | "verified";
  source: string;
  gst_number: string;
  created_at: string;
}

export interface Match {
  id: number;
  score: number;
  reason: string;
  business: Business;
}

export interface RFQ {
  id: number;
  description: string;
  quantity: string;
  category: string;
  buyer_name: string;
  status: string;
  created_at: string;
}

export interface Booking {
  id: number;
  order_id: number;
  partner_name: string;
  vehicle_type: string;
  pickup_address: string;
  drop_address: string;
  distance_km: number;
  fare: number;
  commission: number;
  status: string;
  created_at: string;
}

export interface Order {
  id: number;
  rfq_id: number;
  supplier_id: number;
  buyer_name: string;
  supplier_name: string;
  rfq_summary: string;
  status: string;
  created_at: string;
  booking: Booking | null;
}

export interface TransportPartner {
  id: number;
  name: string;
  phone: string;
  vehicle_type: string;
  service_area: string;
  verified: boolean;
  base_fare_per_km: number;
}

export interface AdminOverview {
  total_businesses: number;
  verified: number;
  unverified: number;
  total_rfqs: number;
  total_orders: number;
  total_bookings: number;
  total_commission: number;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
    ...init,
  });
  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    throw new Error(detail.detail || `API error ${res.status}`);
  }
  return res.json();
}

export const api = {
  submitRFQ: (body: { description: string; quantity: string; category: string; buyer_name: string }) =>
    request<RFQ>("/api/rfq", { method: "POST", body: JSON.stringify(body) }),
  getRFQ: (id: number) => request<RFQ>(`/api/rfq/${id}`),
  getMatches: (id: number) => request<Match[]>(`/api/rfq/${id}/matches`),
  createOrder: (rfq_id: number, business_id: number) =>
    request<Order>("/api/orders", { method: "POST", body: JSON.stringify({ rfq_id, business_id }) }),
  getOrder: (id: number) => request<Order>(`/api/orders/${id}`),
  getTransportPartners: () => request<TransportPartner[]>("/api/transport-partners"),
  createBooking: (body: {
    order_id: number;
    transport_partner_id: number;
    pickup_address: string;
    drop_address: string;
    distance_km: number;
  }) => request<Booking>("/api/bookings", { method: "POST", body: JSON.stringify(body) }),
  listBusinesses: (view: "buyer" | "admin") =>
    request<Business[]>(`/api/businesses?view=${view}`),
  registerBusiness: (body: {
    name: string;
    phone: string;
    type: string;
    category: string;
    description: string;
    address: string;
    gst_number: string;
  }) => request<Business>("/api/businesses", { method: "POST", body: JSON.stringify(body) }),
  registerTransporter: (body: {
    name: string;
    phone: string;
    vehicle_type: string;
    service_area: string;
  }) =>
    request<TransportPartner>("/api/transport-partners", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  getVehicleTypes: () =>
    request<{ vehicle_types: string[]; base_fares: Record<string, number> }>(
      "/api/transport/vehicle-types"
    ),
  verifyBusiness: (id: number) =>
    request<Business>(`/api/businesses/${id}/verify`, { method: "POST" }),
  getAdminOverview: () => request<AdminOverview>("/api/admin/overview"),
  listOrders: () => request<Order[]>("/api/orders"),
};

export const CATEGORY_LABELS: Record<string, string> = {
  kraft_paper: "Kraft Paper",
  corrugated_boxes: "Corrugated Boxes",
  duplex_board: "Duplex Board",
  newsprint: "Newsprint",
  tissue_paper: "Tissue Paper",
  copier_paper: "Copier Paper",
  packaging_materials: "Packaging Materials",
  paper_mill: "Paper Mill",
  general: "General",
};

export const VEHICLE_LABELS: Record<string, string> = {
  e_rickshaw: "E-rickshaw",
  auto: "Auto",
  cab: "Cab",
  chota_hathi: "Chota Hathi",
  tempo: "Tempo",
  mini_truck: "Mini Truck",
  truck: "Truck",
};

export function formatINR(n: number): string {
  return `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}
