/**
 * API client for the StarAct backend.
 *
 * Admin routes need the shared `X-Admin-Token`. It is held in sessionStorage by
 * the /admin screen (never a build-time env var, never a cookie) so it is scoped
 * to the current browser tab and cleared when the tab closes.
 */

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

const ADMIN_TOKEN_KEY = "staract.adminToken";
const SESSION_KEY = "staract.session";

/* ---------------------------------- types --------------------------------- */

export interface Business {
  id: number;
  name: string;
  type: "supplier" | "buyer";
  category: string;
  description: string;
  address: string;
  phone: string;
  verification_state: "unverified" | "contacted" | "verified";
  source: "manual" | "import";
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
  accepted_at: string | null;
  declined_at: string | null;
  delivered_at: string | null;
  cancelled_at: string | null;
  booking: Booking | null;
}

export interface TransportPartner {
  id: number;
  name: string;
  vehicle_type: string;
  service_area: string;
  phone: string;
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
  total_transporters: number;
  verified_transporters: number;
}

export interface ImportResult {
  businesses_created: number;
  businesses_updated: number;
  transporters_created: number;
  transporters_updated: number;
  errors: string[];
}

export interface SupplierWorkspace {
  businesses: Business[];
  orders: Order[];
  matches: Match[];
}

export interface TransportWorkspace {
  partners: TransportPartner[];
  bookings: Booking[];
}

export interface SessionInfo {
  phone: string;
  role: string;
  token: string | null;
}

export interface OtpRequestResult {
  message: string;
  demo_code?: string;
  expires_in_minutes?: number;
}

/* --------------------------------- client --------------------------------- */

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "ApiError";
  }
}

export function getAdminToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.sessionStorage.getItem(ADMIN_TOKEN_KEY);
}

export function setAdminToken(token: string | null): void {
  if (typeof window === "undefined") return;
  if (token) window.sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
  else window.sessionStorage.removeItem(ADMIN_TOKEN_KEY);
}

/* ------------------------- workspace phone session ------------------------ */

export interface StoredSession {
  phone: string;
  token: string;
  createdAt: number;
}

export function getSession(): StoredSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as StoredSession) : null;
  } catch {
    return null;
  }
}

export function setSession(session: StoredSession | null): void {
  if (typeof window === "undefined") return;
  if (session) window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  else window.sessionStorage.removeItem(SESSION_KEY);
}

async function request<T>(path: string, init: RequestInit = {}, admin = false): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (admin) {
    const token = getAdminToken();
    if (token) headers.set("X-Admin-Token", token);
  }
  const session = getSession();
  if (session?.token) {
    headers.set("X-Session-Token", session.token);
  }

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { cache: "no-store", ...init, headers });
  } catch {
    throw new ApiError(0, "Cannot reach the StarAct API. Is the backend running on port 8000?");
  }

  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    const message =
      typeof detail?.detail === "string"
        ? detail.detail
        : `API error ${res.status}`;
    throw new ApiError(res.status, message);
  }
  if (res.status === 204) return null as T;
  return (await res.json()) as T;
}

function get<T>(path: string, admin = false): Promise<T> {
  return request<T>(path, { method: "GET" }, admin);
}

function post<T>(path: string, body?: unknown, admin = false): Promise<T> {
  return request<T>(
    path,
    { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) },
    admin
  );
}

/** Download a binary admin asset (the field-visit .xlsx template). */
async function download(path: string, filename: string): Promise<void> {
  const token = getAdminToken();
  const res = await fetch(`${API_URL}${path}`, {
    cache: "no-store",
    headers: token ? { "X-Admin-Token": token } : undefined,
  });
  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    throw new ApiError(res.status, detail?.detail || `Download failed (${res.status})`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/* ---------------------------------- calls --------------------------------- */

export const api = {
  /* public */
  listBusinesses: () => get<Business[]>("/api/businesses"),
  submitRFQ: (body: {
    description: string;
    quantity: string;
    category: string;
    buyer_name: string;
  }) => post<RFQ>("/api/rfq", body),
  getRFQ: (id: number) => get<RFQ>(`/api/rfq/${id}`),
  getMatches: (id: number) => get<Match[]>(`/api/rfq/${id}/matches`),
  createOrder: (rfqId: number, businessId: number) =>
    post<Order>("/api/orders", { rfq_id: rfqId, business_id: businessId }),
  getOrder: (id: number) => get<Order>(`/api/orders/${id}`),
  acceptOrder: (id: number) => post<Order>(`/api/orders/${id}/accept`),
  declineOrder: (id: number) => post<Order>(`/api/orders/${id}/decline`),
  deliverOrder: (id: number) => post<Order>(`/api/orders/${id}/deliver`),
  cancelOrder: (id: number) => post<Order>(`/api/orders/${id}/cancel`),
  getVerifiedFleet: () => get<TransportPartner[]>("/api/transport-partners"),
  getVehicleTypes: () =>
    get<{ vehicle_types: string[]; base_fares: Record<string, number> }>(
      "/api/transport/vehicle-types"
    ),
  createBooking: (body: {
    order_id: number;
    transport_partner_id: number;
    pickup_address: string;
    drop_address: string;
    distance_km: number;
  }) => post<Booking>("/api/bookings", body),

  /* registration */
  registerBusiness: (body: {
    name: string;
    phone: string;
    type: "supplier" | "buyer";
    category: string;
    description: string;
    address: string;
    gst_number: string;
  }) => post<Business>("/api/businesses", body),
  registerTransporter: (body: {
    name: string;
    phone: string;
    vehicle_type: string;
    service_area: string;
  }) => post<TransportPartner>("/api/transport-partners", body),

  /* phone-scoped workspaces — gated behind the OTP session */
  requestOtp: (phone: string) =>
    post<OtpRequestResult>("/api/auth/request-otp", { phone }),
  verifyOtp: (phone: string, code: string) =>
    post<SessionInfo>("/api/auth/verify-otp", { phone, code }),
  getSessionInfo: () => get<SessionInfo>("/api/auth/session"),
  getSupplierWorkspace: () => get<SupplierWorkspace>("/api/supplier/workspace"),
  getTransportWorkspace: () => get<TransportWorkspace>("/api/transport/workspace"),

  /* admin — all send X-Admin-Token */
  verifyToken: () => get<{ status: string }>("/api/admin/require-token", true),
  getAdminOverview: () => get<AdminOverview>("/api/admin/overview", true),
  listAllBusinesses: () => get<Business[]>("/api/businesses?view=admin", true),
  listAllOrders: () => get<Order[]>("/api/orders", true),
  listAllTransporters: () => get<TransportPartner[]>("/api/admin/transport-partners", true),
  verifyBusiness: (id: number) => post<Business>(`/api/businesses/${id}/verify`, undefined, true),
  verifyTransportPartner: (id: number) =>
    post<TransportPartner>(`/api/admin/transport-partners/${id}/verify`, undefined, true),
  downloadTemplate: () => download("/api/admin/import/template", "staract-field-visit-template.xlsx"),
  importSpreadsheet: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<ImportResult>("/api/admin/import", { method: "POST", body: form }, true);
  },
};

export { API_URL };
