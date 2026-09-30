# StarAct — Phase 0 Build Plan
*Generated from Brain.md, PRD.md, Tech.md, Data.md, Design.md, Onboarding.md, Plan.md.*

## Scope (Phase 0 — hackathon demo only)
Build the buyer RFQ → AI match → order → simulated transport booking → commission loop,
plus a minimal admin view and a verified-supplier directory. Nothing from Phase 1+ (real
transport booking, payments, GST verification, second vertical are out of scope).

## Stack decisions (with Phase-0 adaptations)
| Spec says | Phase 0 build | Why / swap path |
|---|---|---|
| PostgreSQL + pgvector | `DATABASE_URL`-driven: Postgres+pgvector (Neon/Supabase) when set, SQLite fallback otherwise | User chose hosted Postgres; string pending. Zero code change to swap. |
| Celery + Redis background jobs | In-process `BackgroundTasks` + job status endpoint, same task signatures as Celery | No local Redis dependency for demo; Celery drop-in later (Tech.md requirement honored at deployment) |
| OpenAI embeddings | Hybrid: OpenAI `text-embedding-3-small` if `OPENAI_API_KEY` set, else built-in local hashing-based embeddings | Works offline for demo, real semantic search when key present |
| Google Places seeding | Seed script with 40 realistic Meerut paper & packaging businesses in the exact `Business` shape the Places job will output | Places API key-free demo; `scripts/seed_places.py` ready for real API when key available |
| Auth (phone OTP) | Simulated OTP: request code → code returned in response (demo mode), session cookie | Onboarding.md flow, no SMS service needed |

## UI/UX direction (from Design.md + research)
- **B2B clarity & trust**: clean typography (Inter), generous whitespace, one restrained
  primary brand color (deep indigo/blue) + neutral grays.
- **Component system**: shadcn/ui-style components (button, card, table, badge, input,
  dialog, tabs) hand-rolled to match the spec's data-table-first approach — patterns
  referenced from open-source `shadcn/ui` dashboard templates, Origin UI, tweakcn themes.
- **Stitch** (stitch.withgoogle.com) usable for extra screen ideation; this build implements
  the same design system directly in code to keep the demo fast and consistent.
- Mobile-responsive from day one (Design.md: suppliers/partners use phones).
- Match results and admin views read as clear data tables.

## Data models (Tech.md, verbatim fields)
- `Business`: id, name, type(supplier/buyer), category, description, address, lat/lng, phone,
  verification_state (unverified/contacted/verified), source(maps/manual), gst_number, embedding
- `RFQ`: id, buyer_id, description, quantity, category, embedding, status, created_at
- `Match`: id, rfq_id, business_id, score, reason, created_at
- `Order`: id, rfq_id, supplier_id, buyer_id, status, created_at
- `TransportPartner`: id, name, phone, vehicle_type, service_area, verified
- `Booking`: id, order_id, transport_partner_id, fare, commission, status, created_at

Rules honored: seeded `source='maps'` businesses start `unverified`, hidden from buyers until
`verified`. Commission applies to transport fee only (Brain.md).

## API endpoints
- `POST /api/businesses` — create or claim a listing
- `GET /api/businesses` — directory (admin sees all states; buyers see verified only)
- `POST /api/businesses/{id}/verify` — admin/claim state transition
- `POST /api/auth/request-otp` / `POST /api/auth/verify-otp` — simulated phone OTP
- `POST /api/rfq` — submit requirement (enqueues embedding job, responds immediately)
- `GET /api/rfq/{id}/matches` — ranked semantic matches w/ score + reason
- `POST /api/orders` — confirm order from a match
- `GET /api/orders` — orders list (buyer/supplier/admin scoped)
- `GET /api/transport-partners` — available simulated partners
- `POST /api/bookings` — create transport booking for an order (fare → commission calc)
- `GET /api/admin/overview` — admin dashboard stats + tables

## Build order
1. Backend scaffold: FastAPI app, config, DB session, models, Alembic-style table creation
2. Seed: 40 Meerut paper/packaging businesses + 5 transport partners
3. Embeddings module (hybrid OpenAI/local) + matching pipeline w/ cosine similarity + reason strings
4. Business/auth/RFQ/order/booking/admin endpoints
5. Frontend scaffold: Next.js + Tailwind + design system components
6. Screens: Landing → RFQ form → Match results → Order confirm → Transport booking (+commission) → Supplier claim/profile → Admin dashboard
7. End-to-end demo verification (backend curl flow + frontend build)

## Demo script (Plan.md)
Real RFQ → ranked matches with scores/reasons → select supplier → order confirmed →
simulated transport booking → commission breakdown shown.
