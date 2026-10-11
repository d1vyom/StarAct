/** Same-origin client. Session credentials are owned by server-only handlers. */
import { browserSession, browserMutation, browserCsrf, sessionFetch } from './browser-session';
export type { BrowserSession } from './browser-session';
const API_URL = '/api/backend';
const apiPath = (path: string) => API_URL + path.replace(/^\/api/, '');

/* ---------------------------------- types --------------------------------- */

export interface Page<T> { items: T[]; total: number; page: number; page_size: number; }
export interface PublicBusiness {
  id: number;
  name: string;
  type: "supplier" | "buyer" | "both";
  category: string;
  description: string;
  locality: string;
  city: string;
  lat: number | null;
  lng: number | null;
  phone: string | null;
  verification_state: "unverified" | "contacted" | "verified";
  created_at: string;
}
export interface OwnedBusiness extends PublicBusiness {
  address: string;
  phone: string;
  source: "manual" | "import";
  gst_number: string;
  owner_id: string | null;
  publish_contact: boolean;
}
export type Business = OwnedBusiness;
export interface BusinessInput {
  name: string; phone: string; type: 'supplier' | 'buyer' | 'both'; category: string;
  description: string; address: string; locality: string; city: 'Meerut'; gst_number: string;
  publish_contact: boolean; lat: number | null; lng: number | null;
}
export interface MarketplacePost {
  id: number; kind: 'supply' | 'demand'; title: string; description: string;
  quantity: string; unit: string; category: string; visibility: 'private' | 'public';
  locality: string; indicative_price: string | null; availability: string;
  post_state: 'open' | 'closed'; created_at: string; business: PublicBusiness | null;
  owner_id?: string; business_id?: number; status?: string; matching_error?: string | null;
}
export interface PostInput {
  business_id: number; kind: 'supply' | 'demand'; title: string; description: string;
  quantity: string; unit: string; category: string; visibility: 'private' | 'public';
  locality: string; indicative_price: string | null; availability: string;
}

export interface Match {
  id: number;
  score: number;
  reason: string;
  business: PublicBusiness;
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
  transport_partner_id: number;
  distance_km: string;
  fare: string;
  commission: string;
  commission_rate: string | null;
  permitted_actions: ('accept'|'decline'|'pickup'|'deliver'|'cancel')[];
  accepted_at?:string|null;
  picked_up_at?:string|null;
  delivered_at?:string|null;
  status: string;
  created_at: string;
}

export interface Order {
  id: number;
  rfq_id: number;
  supplier_id: number;
  buyer_id: number | null;
  source_supply_id: number | null;
  inquiry_id: number | null;
  agreed_amount: string | null;
  agreed_quantity: string;
  agreed_details: string;
  permitted_actions: ('accept'|'decline'|'cancel')[];
  can_request_transport: boolean;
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

export interface PublicTransportPartner {
  id: number;
  name: string;
  vehicle_type: string;
  service_area: string;
  verified: boolean;
  available: boolean;
  base_fare_per_km: string;
}
export interface TransportPartner extends PublicTransportPartner { phone: string; owner_id: string | null; }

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

// Temporary compile compatibility for the retiring phone gate. No credential storage.
export interface StoredSession { phone: string; token: string; createdAt: number; }
export function getSession(): StoredSession | null { return null; }
export function setSession(_session: StoredSession | null): void {}

async function request<T>(path: string, init: RequestInit = {}, admin = false): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  void admin; // Authority comes from HTTP-only server cookies, never a browser header.
  if (!['GET', 'HEAD'].includes(init.method || 'GET')) {
    headers.set('X-CSRF-Token', await browserCsrf());
  }
  let res: Response;
  try {
    res = await sessionFetch(apiPath(path), { ...init, headers });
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
  const res = await sessionFetch(apiPath(path));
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

export interface Inquiry { id:number; post_id:number; post_kind:'supply'|'demand'; title:string; post_business_id:number; responding_business_id:number; post_business_name:string; responding_business_name:string; your_business_id?:number; created_at:string }
export interface InquiryMessage { id:number; inquiry_id:number; author_business_id:number; body:string; proposed_amount:string|null; proposed_quantity:string; created_at:string }
export interface FareQuote {distance_km:string;rate:string;fare:string;commission:string;commission_rate:string;estimate:boolean}
export interface WorkspaceOverview {businesses:number;vehicles:number;posts:number;inquiries:number;buy_orders:number;sell_orders:number;jobs:number;pending_businesses:number;pending_vehicles:number}
export interface ImportJob {job_id:number;status:'queued'|'running'|'succeeded'|'failed'|'interrupted';attempts:number;result:ImportResult|null;error:string|null;can_retry:boolean}
export interface LegacyRecord {id:number;status:string;needs_review:boolean;order_id?:number;buyer_id?:number;supplier_id?:number;fare?:string}
export interface AuditEntry {id:number;action:string;entity_type:string;entity_id:number;actor_label:string;reason:string;created_at:string}
export const api = {
  audit: (page=1) => get<Page<AuditEntry>>(`/api/admin/audit?page=${page}`),
  adminOrders: (page=1) => get<Page<Order>>(`/api/orders?page=${page}`),
  adminBusinesses: (params='') => get<Page<Business>>(`/api/businesses?view=admin&${params}`),
  adminVehicles: (params='') => get<Page<TransportPartner>>(`/api/admin/transport-partners?${params}`),
  reviewEntity: (kind:'businesses'|'transport-partners',id:number,verified:boolean,reason:string) => post(`/api/admin/${kind}/${id}/verify`,{verified,reason}),
  assignOwner: (kind:'businesses'|'transport-partners',id:number,owner_id:string,reason:string) => post(`/api/admin/${kind}/${id}/owner`,{owner_id,reason}),
  importJob: (id:number) => get<ImportJob>(`/api/admin/import/${id}`),
  retryImport: (id:number) => post<{job_id:number}>(`/api/admin/import/${id}/retry`),
  legacy: (page=1) => get<{orders:Page<LegacyRecord>;bookings:Page<LegacyRecord>}>(`/api/admin/legacy?page=${page}`),
  reconcile: (kind:'orders'|'bookings',id:number,status:string,reason:string) => post(`/api/admin/legacy/${kind}/${id}`,{status,reason}),

  overview: () => get<WorkspaceOverview>('/api/workspace/overview'),
  fleet: (params='') => get<Page<PublicTransportPartner>>(`/api/transport-partners?${params}`),
  quoteBooking: (body:{order_id:number;transport_partner_id:number;distance_km:string}) => post<FareQuote>('/api/bookings/quote',body),
  jobAction: (id:number,action:'accept'|'decline'|'pickup'|'deliver'|'cancel') => post<Booking>(`/api/bookings/${id}/${action}`),
  ownJobs: (params='') => get<Page<Booking>>(`/api/workspace/jobs?${params}`),
  inquiryOrders: (id:number) => get<Order[]>(`/api/inquiries/${id}/orders`),
  confirmTrade: (id:number,body:{agreed_quantity:string;agreed_amount?:string;agreed_details:string}) => post<Order>(`/api/inquiries/${id}/orders`,body),
  ownOrders: (params='') => get<Page<Order>>(`/api/workspace/orders?${params}`),
  inquiries: (params='') => get<Page<Inquiry>>(`/api/inquiries?${params}`),
  inquiry: (id:number) => get<Inquiry>(`/api/inquiries/${id}`),
  startInquiry: (post_id:number,business_id:number,target_business_id?:number) => post<Inquiry>('/api/inquiries',{post_id,business_id,...(target_business_id?{target_business_id}:{})}),
  messages: (id:number,page=1) => get<Page<InquiryMessage>>(`/api/inquiries/${id}/messages?page=${page}`),
  sendMessage: (id:number,body:{body:string;proposed_amount?:string;proposed_quantity?:string}) => post<InquiryMessage>(`/api/inquiries/${id}/messages`,body),
  browserSession,
  auth: async (action: string, body: unknown = {}) => {
    const res = await browserMutation(`/auth/${action}`, body);
    const data = await res.json();
    if (!res.ok) throw new ApiError(res.status, data.detail || 'Account request failed');
    return data as { ok?: boolean; next?: string; message?: string; url?: string };
  },
  adminSession: async () => {
    const res = await sessionFetch('/api/admin/session');
    if (!res.ok) throw new ApiError(res.status, 'Team session unavailable');
    return res.json() as Promise<{ authenticated: boolean }>;
  },
  adminSignIn: async (token: string) => {
    const res = await browserMutation('/api/admin/session', { token });
    if (!res.ok) throw new ApiError(res.status, 'Team token rejected or service unavailable');
  },
  adminSignOut: async () => {
    const res = await browserMutation('/api/admin/session', {}, 'DELETE');
    if (!res.ok) throw new ApiError(res.status, 'Could not end team session. Retry.');
  },
  /* public */
  listNetwork: (params = '') => get<Page<PublicBusiness>>(`/api/businesses?${params}`),
  listBusinesses: async () => (await get<Page<PublicBusiness>>("/api/businesses")).items,
  getBusiness: (id: number) => get<PublicBusiness>(`/api/businesses/${id}`),
  ownBusinesses: (params="") => get<Page<OwnedBusiness>>("/api/workspace/businesses"+(params?"?"+params:"")),
  ownVehicles: (params="") => get<Page<TransportPartner>>("/api/workspace/vehicles"+(params?"?"+params:"")),
  categories: () => get<{key: string; label: string}[]>("/api/categories"),
  posts: (params = '') => get<Page<MarketplacePost>>(`/api/posts?${params}`),
  ownPosts: (params = '') => get<Page<MarketplacePost>>(`/api/workspace/posts?${params}`),
  getPost: (id: number) => get<MarketplacePost>(`/api/posts/${id}`),
  createPost: (body: PostInput) => post<MarketplacePost>('/api/posts', body),
  editPost: (id: number, body: Partial<Omit<PostInput,'business_id'|'kind'>> & {post_state?: 'open'|'closed'}) => request<MarketplacePost>(`/api/posts/${id}`, {method: 'PATCH', body: JSON.stringify(body)}),
  postMatches: (id: number) => get<Match[]>(`/api/posts/${id}/matches`),
  rematch: (id: number) => post<MarketplacePost>(`/api/posts/${id}/rematch`),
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
  getVerifiedFleet: async () => (await get<Page<PublicTransportPartner>>("/api/transport-partners")).items,
  getVehicleTypes: () =>
    get<{ vehicle_types: string[]; base_fares: Record<string, number> }>(
      "/api/transport/vehicle-types"
    ),
  createBooking: (body: {
    order_id: number;
    transport_partner_id: number;
    pickup_address: string;
    drop_address: string;
    distance_km: string;
  }) => post<Booking>("/api/bookings", body),

  /* registration */
  registerBusiness: (body: BusinessInput) => post<Business>("/api/businesses", body),
  editBusiness: (id: number, body: Partial<BusinessInput>) => request<Business>(`/api/businesses/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  editVehicle: (id: number, body: {name?: string; phone?: string; vehicle_type?: string; available?: boolean}) => request<TransportPartner>(`/api/transport-partners/${id}`, {method: 'PATCH', body: JSON.stringify(body)}),
  registerTransporter: (body: {
    name: string;
    phone: string;
    vehicle_type: string;
    service_area: string;
  }) => post<TransportPartner>("/api/transport-partners", body),

  /* phone-scoped workspaces â€” gated behind the OTP session */
  requestOtp: (phone: string) =>
    post<OtpRequestResult>("/api/auth/request-otp", { phone }),
  verifyOtp: (phone: string, code: string) =>
    post<SessionInfo>("/api/auth/verify-otp", { phone, code }),
  getSessionInfo: () => get<SessionInfo>("/api/auth/session"),
  getSupplierWorkspace: () => get<SupplierWorkspace>("/api/supplier/workspace"),
  getTransportWorkspace: () => get<TransportWorkspace>("/api/transport/workspace"),

  /* admin â€” all send X-Admin-Token */
  verifyToken: () => get<{ status: string }>("/api/admin/require-token", true),
  getAdminOverview: () => get<AdminOverview>("/api/admin/overview", true),
  listAllBusinesses: async () => (await get<Page<Business>>("/api/businesses?view=admin", true)).items,
  listAllOrders: async () => (await get<Page<Order>>("/api/orders", true)).items,
  listAllTransporters: async () => (await get<Page<TransportPartner>>("/api/admin/transport-partners", true)).items,
  verifyBusiness: (id: number) => post<Business>(`/api/businesses/${id}/verify`, undefined, true),
  verifyTransportPartner: (id: number) =>
    post<TransportPartner>(`/api/admin/transport-partners/${id}/verify`, undefined, true),
  downloadTemplate: () => download("/api/admin/import/template", "staract-field-visit-template.xlsx"),
  importSpreadsheet: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<{job_id:number}>("/api/admin/import", { method: "POST", body: form }, true);
  },
};

export { API_URL };
