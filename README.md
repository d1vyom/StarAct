# StarAct

Hyperlocal B2B network, supply/demand marketplace and local logistics for **all business categories in Meerut**.

The approved rebuild is in progress on `codex/staract-network-rebuild`; the current legacy UI still reflects the paper trade. Managed Supabase Auth and the new network flows are implementation tasks, not released features. See the approved plan below. Automatic Vercel deployments are disabled; localhost review comes first.

Buyers post plain-language requirements → verified local suppliers are matched →
orders are fulfilled by local transport partners (e-rickshaw, auto, cab, chota hathi,
tempo, mini-truck, truck). StarAct earns commission on the **transport fee only**.

The directory starts empty by design. Businesses **register themselves**, or the StarAct
team imports a spreadsheet after field visits, then verifies listings by phone.

## Stack

| Layer | Choice |
|---|---|
| Frontend | Next.js 16 (App Router, Turbopack), React 19, Tailwind CSS, next-themes, lucide-react |
| Backend | FastAPI, Pydantic v2, SQLModel |
| Database | Supabase Postgres (transaction pooler) + Alembic migrations |
| Auth | OTP phone sessions (hashed tokens, throttled) — pluggable SMS sender |
| Jobs | FastAPI `BackgroundTasks` (Celery-shaped for a later move) |
| Import | openpyxl (`.xlsx`), stdlib `csv` |
| Tests | Playwright (light + dark + mobile), `tsc`, ESLint 9, GitHub Actions CI |

## Quick start

```bash
# 1. Backend — Supabase Postgres
cd backend
pip install -r requirements.txt
cp .env.example .env                 # fill in DATABASE_URL and ADMIN_TOKEN
# Explicitly export DATABASE_URL from your selected safe development target first
python -m alembic upgrade head
python -m uvicorn app.main:app --reload --port 8000    # API docs: /docs

# 2. Frontend
cd frontend
npm install
npm run dev                                            # http://localhost:3000
```

Generate an admin token with:

```bash
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

`DATABASE_URL` is the Supabase pooled URI (port `6543`). For offline API work only, set
`ALLOW_SQLITE=true`.

> Supabase's transaction pooler is incompatible with server-side prepared statements, so the
> engine sets `prepare_threshold=None`. See `backend/app/core/db.py`.

## How the network fills

There are three onboarding paths, and nothing is pre-seeded:

1. **Self-register** (`/register`) — supplier, buyer, or transporter. Buyers can post
   requirements immediately; suppliers and transporters stay unverified until the team calls.
2. **Field import** — the team downloads the blank `.xlsx` template from `/admin`, fills it in
   during visits, and uploads it. Rows are idempotent on the **normalized phone number**.
3. **Admin verify** — `/admin` toggles verification for businesses and fleet. Only verified
   suppliers are matchable; only verified vehicles are bookable.

## Flows

1. **Register** (`/register`) — supplier, buyer, or transporter.
2. **Post a requirement** (`/rfq`) — plain language, with example prompts.
3. **Matches** (`/rfq/[id]/matches`) — ranked verified suppliers, each with a stated reason.
4. **Order + acceptance** — the supplier accepts or declines from their workspace; the buyer
   can cancel before dispatch.
5. **Transport** (`/rfq/[id]/order/[orderId]`) — booking opens once the supplier accepts; fare
   and commission on transport only; the supplier marks the order delivered.
6. **Directory** (`/directory`) — verified suppliers, searchable and filterable by category.
7. **Workspaces** (`/supplier`, `/transport`) — sign in with the phone you registered with via
   a one-time code (in dev the code is shown on screen).
8. **Team** (`/admin`) — token gate, verification, spreadsheet import (footer link, not in the
   public header).

## Project layout

```
backend/app/
  main.py            # app wiring only: CORS, lifespan, include_router
  core/              # config.py (settings), db.py (engine + session)
  api/               # deps.py (admin auth), serializers.py, routers/
  services/          # embeddings, matching, fares, phone, spreadsheet
  models.py          # SQLModel tables
  schemas.py         # request/response models
  tasks.py           # background jobs

frontend/src/
  app/               # routes only
  components/        # layout/ (header, footer, theme) · ui/ (primitives) · marketing/
  lib/               # api.ts (typed client), utils.ts (cn, formatters)
frontend/e2e/        # Playwright suite
```

## Verification

```bash
# Static checks
cd backend  && python -m compileall -q app
cd frontend && npm run typecheck && npm run lint && npm run build

# Database migrations (explicit process DATABASE_URL; never assumed .env target)
cd backend && alembic revision --autogenerate -m "..." && alembic upgrade head

# E2E — creates isolated services/database and removes test data automatically
cd frontend && npm run test:e2e:local

# Explicit cleanup, dry run first; never point tests at hosted data
cd backend && python scripts/purge_db.py --database-url sqlite:///EXPLICIT_TEST.db
# Add --execute --confirm EXPLICIT_TEST.db only for the intended test store
```

CI (`.github/workflows/ci.yml`) runs the backend boot check, frontend checks and the E2E
suite on every push — the CI API uses a throwaway SQLite database, so it never touches
production data.

Use the isolated E2E runner. Direct Playwright runs require explicit loopback URLs, run ID and a test admin token; they never read backend/.env.

## Docs

- [AGENTS.md](AGENTS.md) — stack, MCPs, commands, conventions, file tree, known issues
- [docs/PRD.md](docs/PRD.md) — personas, positioning, flows, metrics
- [docs/TECH.md](docs/TECH.md) — architecture, API surface, database notes
- [docs/DESIGN.md](docs/DESIGN.md) — screens, tokens, motion, accessibility
- [docs/ONBOARDING.md](docs/ONBOARDING.md) — verification and field-visit import
- [Approved implementation plan](docs/superpowers/plans/2026-10-11-staract-network-rebuild.md) — active rebuild tasks
