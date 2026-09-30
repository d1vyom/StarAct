# StarAct — AGENTS.md
Project context for OpenCode. Read this first; it points to the detailed specs.

## What this project is
StarAct is a hyperlocal B2B marketplace and fulfillment platform for the **paper & packaging** industry in **Meerut, UP**. Buyers post plain-language requirements (RFQs), the app semantically matches them to verified local suppliers, and StarAct books local transport to fulfill the order — earning commission on the transport fee. Full rationale: `Brain.md`.

## Spec reading order
Read in this order before generating code — each assumes the context of the ones before it:
1. `Brain.md` — positioning, business model, why this approach
2. `PRD.md` — personas, MVP scope, user flows, what's explicitly out of scope
3. `Tech.md` — stack, architecture, data models, API endpoints, scalability notes
4. `Data.md` — Google Maps seeding plan and the RFQ→embedding matching pipeline
5. `Design.md` — screen inventory, user journeys, design system basics
6. `Onboarding.md` — verification flows for suppliers, buyers, transport partners
7. `Plan.md` — phased roadmap; **we are currently building Phase 0 (hackathon demo)**

## Current build target
Phase 0 only (see `Plan.md`). Do not build Phase 1+ features (real transport booking, payments, GST verification, second vertical) unless explicitly asked — they are deliberately out of scope for this build.

## Stack summary
- Frontend: Next.js (React) + Tailwind CSS
- Backend: FastAPI (Python), Uvicorn/Gunicorn, Pydantic schemas
- ORM/migrations: SQLModel + Alembic
- Database: PostgreSQL + pgvector (Supabase or Neon)
- Background jobs: Celery + Redis (Maps seeding, embedding generation — never run these inline in a request)
- Hosting (when deploying): Vercel (frontend), Render (FastAPI + Celery worker)
Full detail and reasoning: `Tech.md`.

## Conventions
- Keep the transport commission scoped to the transport fee only — never build a feature that takes a cut of the underlying trade value (see `Brain.md`).
- Seeded (`source = 'maps'`) businesses start `unverified` and must not be shown to buyers until `verified` (see `Data.md`).
- Long-running or external-API calls (embeddings, Places API, Maps/Mapbox) go through Celery background tasks, not inline in the request/response cycle.
- Vertical and city are fixed for this build: paper & packaging, Meerut only. Don't generalize the schema to "any vertical" prematurely — see `Brain.md` on why single-vertical focus matters here.

## Build/run commands
- Backend: `cd backend && python -m uvicorn app.main:app --reload --port 8000`
- Backend deps: `pip install -r backend/requirements.txt` (Python 3.13)
- Seed (auto-runs on startup if DB empty): `cd backend && python -m app.seed`
- Frontend: `cd frontend && npm run dev` (deps: `npm install`)
- Migrations: none yet — SQLModel `create_all` on startup; Alembic when schema stabilizes
- Background worker: Phase 0 uses FastAPI BackgroundTasks (same task signatures in `app/tasks.py`); swap to `celery -A app.worker worker --loglevel=info` per Tech.md when deploying
- DB: Supabase Postgres via `backend/.env` `DATABASE_URL` (psycopg3); delete the URL to fall back to SQLite
- API docs: http://localhost:8000/docs · Frontend: http://localhost:3000
