# StarAct — Tech.md
*Technical spec. Assumes context from Brain.md and PRD.md.*

## Recommended Stack
Chosen for hackathon build speed, a real scalability path, and strong AI-coding-agent support. FastAPI is a good fit here specifically because the AI matching pipeline (embeddings, ranking) is Python-native territory, and FastAPI's async support handles the I/O-bound calls (embeddings API, Maps API) without blocking:

- **Frontend**: Next.js (React) + Tailwind CSS
- **Backend**: FastAPI (Python), served by Uvicorn workers behind Gunicorn for process management; Pydantic for request/response schemas
- **ORM / migrations**: SQLModel (or SQLAlchemy) + Alembic
- **Database**: PostgreSQL (Supabase or Neon — free hosted tier)
- **Background jobs**: Celery + Redis for anything slow or bulk — Maps seeding runs, embedding generation, transport-matching batch jobs — so API requests stay fast and don't block on them
- **Caching**: Redis also used to cache frequent match queries and geocoding lookups, reducing repeat calls to paid third-party APIs
- **AI matching**: text embeddings (OpenAI or Anthropic) for RFQ and listing text, stored and queried via the `pgvector` Postgres extension — avoids standing up a separate vector database
- **Maps / geocoding**: Google Places API for business data seeding; Google Maps JS API or Mapbox for transport partner distance/routing
- **Containerization**: Docker for the FastAPI service (and Celery worker) — makes local dev, deployment, and horizontal scaling consistent
- **Hosting**: Vercel (frontend — Hobby tier is free but non-commercial only; budget ~$20/mo on Pro once this is a real product), Render (FastAPI + Celery worker — has a genuine no-credit-card free tier, though the service sleeps after inactivity), Supabase/Neon (database — free tier is fine for the hackathon but Supabase free projects pause after 7 days idle, so re-evaluate before relying on it post-hackathon)

## High-Level Architecture
```
Client (Next.js)
   → FastAPI service (async, Uvicorn workers)
      → PostgreSQL + pgvector          [synchronous data]
      → Redis (cache + Celery broker)  [fast repeat lookups]
      → Celery workers                 [background jobs]
           → Embeddings API (RFQ/listing matching)
           → Google Places API (seeding, run on schedule/on-demand)
           → Maps/Mapbox (transport distance calc)
```

## Scalability Notes
- **Horizontal scaling**: FastAPI containers are stateless — add more Uvicorn/container instances behind a load balancer as traffic grows; no code changes needed.
- **Don't block the request cycle**: embedding generation and Maps calls are moved to Celery background jobs rather than run inline, so a slow third-party API call never stalls a user-facing request.
- **DB connection pooling**: use PgBouncer (or Supabase's built-in pooler) once concurrent connections grow past what a single Postgres instance handles comfortably.
- **Split later, not now**: keep this as one FastAPI service for the hackathon and early validation. Only split the matching/embedding logic into its own service if it becomes a genuine bottleneck — premature microservices would slow the build down for no real benefit at this stage.

## Core Data Models
| Model | Key fields |
|---|---|
| **Business** | id, name, type (supplier/buyer), category, address, lat/lng, phone, verified (bool), source (maps/manual), created_at |
| **RFQ** | id, buyer_id, description, quantity, category, embedding, created_at |
| **Match** | id, rfq_id, business_id, score, created_at |
| **Order** | id, rfq_id, supplier_id, buyer_id, status, created_at |
| **TransportPartner** | id, name, phone, vehicle_type, service_area, verified (bool) |
| **Booking** | id, order_id, transport_partner_id, fare, commission, status, created_at |

## API Endpoints (illustrative)
- `POST /api/businesses` — create or claim a listing
- `POST /api/rfq` — submit a buyer requirement
- `GET /api/rfq/:id/matches` — get ranked supplier matches
- `POST /api/orders` — confirm an order from a match
- `POST /api/bookings` — create a transport booking for an order
- `GET /api/admin/businesses` — admin listing view

## Third-Party Integrations
- **Google Places API** — seed the supplier database (see Data.md)
- **Embeddings API** (OpenAI/Anthropic) — semantic RFQ-to-supplier matching
- **Google Maps / Mapbox** — routing and distance-based transport matching
- **Payment gateway** (Razorpay/Stripe) — post-hackathon, for commission collection
