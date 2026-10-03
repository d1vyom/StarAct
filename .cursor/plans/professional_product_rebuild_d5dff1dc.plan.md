---
name: Professional product rebuild
overview: Keep the existing FastAPI + Next.js + Supabase stack, restructure the repo for agents, replace hackathon leftovers (claim/seed/IndiaMART) with self-register plus Excel field-onboarding, and raise the UI to a professional light-then-dark B2B product.
todos:
  - id: docs-agents
    content: Restructure AGENTS.md; move/rewrite PRD Tech Design Onboarding under docs/; delete Brain Data Plan; strip competitor and seed language
    status: completed
  - id: backend-split
    content: Split FastAPI into routers/core/services; background embeddings; admin token; transporter verified default false; drop public claim
    status: in_progress
  - id: excel-import
    content: Admin xlsx/csv template + import for businesses and transporters (phone-unique, no repo seed data)
    status: pending
  - id: frontend-structure
    content: Split layout/ui/marketing components; mobile nav; Inter; hide public Admin
    status: pending
  - id: frontend-flows
    content: Polish landing/register/directory/RFQ/order; supplier workspace; transporter workspace; admin verify + import
    status: pending
  - id: theming-verify
    content: "Light-first then full dark: audit; Playwright E2E + light/dark screenshots; tsc/py_compile"
    status: pending
isProject: false
---

# StarAct professional rebuild

The app is already FastAPI + Next.js 14 + Tailwind + Supabase Postgres. This pass is a **cleanup and product polish**, not a rewrite of the stack. No fake businesses in git. No Maps seeding. No competitor names in the product or public docs.

**This pass uses:** existing Supabase `DATABASE_URL`, local embedding matcher (no OpenAI required), demo OTP. **Out of scope:** payments, GST APIs, Redis/Celery, second city/vertical.

**You will need to do:** confirm `backend/.env` still has a working Supabase pooled URI; after build, add MCP servers in Cursor if they are not already connected; fill the Excel template when you visit businesses.

## Current gaps (why this pass)

- Backend is one file ([backend/app/main.py](backend/app/main.py)) — hard for agents to navigate.
- Supplier UI is a **claim-by-last-4-digits** flow that calls `listBusinesses("admin")` ([frontend/src/app/supplier/page.tsx](frontend/src/app/supplier/page.tsx)) — leftover from Maps seeding, and it leaks unverified listings.
- `Admin` is in the public header ([frontend/src/app/layout.tsx](frontend/src/app/layout.tsx)); verify endpoints are unauthenticated.
- Docs still describe hackathon seed/Places/IndiaMART ([Brain.md](Brain.md), [Data.md](Data.md), [Plan.md](Plan.md), [PRD.md](PRD.md)).
- UI primitives live in a single [frontend/src/components/ui.tsx](frontend/src/components/ui.tsx); landing is thin; no transporter workspace; admin stat chips miss some `dark:` variants.
- No Playwright tests; Alembic is in requirements but unused; supplier embedding runs **inline** on `POST /api/businesses`.

```mermaid
flowchart LR
  fieldVisit[Field visit] --> excel[Excel or CSV]
  excel --> adminImport[Admin import]
  selfReg[Self register] --> unverified[Unverified row]
  adminImport --> unverified
  unverified --> adminVerify[Admin verify]
  adminVerify --> directory[Buyer directory and matches]
  buyerRfq[Buyer RFQ] --> matchJob[Background matching]
  matchJob --> orderBook[Order then transport booking]
```

## 1. Docs and agent file tree

**Keep at repo root:** [README.md](README.md), [AGENTS.md](AGENTS.md).

**Move under `docs/` and rewrite to match reality:**
- `docs/PRD.md` — personas, self-register + field Excel import, RFQ → match → order → booking; strip hackathon seed and claim-listing.
- `docs/TECH.md` — current stack only (FastAPI routers, SQLModel, Supabase pooler, BackgroundTasks, JSON embeddings with optional pgvector later). Drop Redis/Celery/Places as “required now”.
- `docs/DESIGN.md` — screen inventory including transporter workspace; light-first tokens; motion rules (inspire, don’t paste Inspira/Animate/Skiper/Stitch themes).
- `docs/ONBOARDING.md` — three paths: (1) business self-register, (2) StarAct visits + Excel import, (3) transporter register; phone-call verify; no Maps claim.

**Delete:** [Brain.md](Brain.md) (IndiaMART/TradeIndia/JustDial table), [Data.md](Data.md) (Places seed), [Plan.md](Plan.md) (hackathon 30–50 Places listings). Fold useful positioning into PRD/AGENTS **without competitor names**.

**Rewrite [AGENTS.md](AGENTS.md)** into stable numbered sections so future agents can edit one block at a time:

1. Snapshot (product, city, vertical, commission rule)
2. MCP servers — exact names `context7`, `playwright`, `sequential-thinking`, `filesystem` (path = this repo), plus how to add them in Cursor MCP settings
3. Spec index → `docs/*`
4. Commands
5. Conventions (verified-only buyer view, no fake seed in repo, Excel import is **ops**, embeddings off request cycle)
6. UI tokens and motion
7. File tree (backend routers + frontend `components/`)
8. Do / do-not
9. Edit log

Add a one-line `docs/` pointer in README.

## 2. Backend: FastAPI layout, security, Excel import

Split [backend/app/main.py](backend/app/main.py) into:

```
backend/app/
  main.py                 # FastAPI app, CORS, lifespan, include_routers
  api/routers/            # health, auth, businesses, rfq, orders, transport, admin
  core/config.py, db.py
  models.py, schemas.py
  services/embeddings.py, matching.py, fares.py, spreadsheet.py
  tasks.py
```

Keep SQLModel + `create_db_and_tables()` on lifespan (Alembic optional later; do not block this pass on a full migration rewrite).

**Product rules**
- `POST /api/businesses` and transporter register stay **unverified** until admin verifies (buyers already auto-verified is OK).
- Move supplier `embed()` from the request handler into `BackgroundTasks` (same as RFQ matching in [backend/app/tasks.py](backend/app/tasks.py)).
- Remove public **claim** endpoint (or restrict it to authenticated admin correction). Self-register + Excel replace it.
- Gate admin routes with `X-Admin-Token` matching `ADMIN_TOKEN` in `.env` (document in `.env.example`). Drop “phone ends in 0000 = admin”.
- Fix model default: [TransportPartner.verified](backend/app/models.py) default `True` vs create path `False` — default **False**.
- Buyer directory: `view=buyer` remains verified-only.

**Excel / CSV field onboarding** (your local visits)

- Downloadable template: `GET /api/admin/import/template` → `.xlsx` (openpyxl).
- Upload: `POST /api/admin/import` (multipart), admin token required.
- Sheets or one-sheet with `kind` column:
  - Businesses: `name, type (supplier|buyer), category, description, address, phone, gst_number, verification_state`
  - Transporters: `name, phone, vehicle_type, service_area, verification_state`
- Idempotent on **normalized phone**; skip/update duplicates; never commit sample rows in the repo.
- Default imported `verification_state=unverified` unless you set `verified` after a real visit.
- Admin UI: download template, upload, show row counts / errors.

**Matching:** keep local hashed embeddings when `OPENAI_API_KEY` is empty ([backend/app/embeddings.py](backend/app/embeddings.py)). Matches poll until `status=matched` (frontend already waits).

## 3. Frontend: professional B2B, light first, then dark

Keep Next.js 14 App Router, Tailwind, next-themes, framer-motion, lucide. **Do not** vendor-copy Inspira/Animate/Skiper/Stitch themes. Implement in existing teal + stone + spare amber tokens ([frontend/tailwind.config.ts](frontend/tailwind.config.ts)).

**File tree**

```
frontend/src/
  app/                    # routes only
  components/layout/      # header, footer, mobile nav
  components/ui/          # Button, Card, Badge, Input, EmptyState, ...
  components/marketing/   # hero, trust band, how-it-works
  lib/api.ts
```

**UX (light mode first, then `dark:` on every new/changed surface)**

- Marketing landing: stronger hero, three personas (buyer / supplier / transporter), how-it-works, category chips, commission-on-transport-only trust line. Mobile nav (header currently overflows on phones).
- Register: keep three tabs; clearer “you stay unverified until we call”.
- Directory: empty state “No verified suppliers yet” (honest for an empty Supabase), search, filters.
- RFQ → matches → order → booking: loading/empty/error; only **verified** fleet bookable.
- Replace `/supplier` claim UI with a **supplier workspace**: look up by phone among *your* registrations, status, incoming matches/orders (add `GET /api/businesses/by-phone` scoped to that phone — not admin dump).
- New `/transport`: partner lookup + bookings for that phone; vehicle types e-rickshaw, auto, cab, chota hathi, tempo, mini-truck, truck.
- `/admin`: token field (sessionStorage), overview, verify businesses **and** transporters, Excel import. **Remove Admin from public nav**; link from footer as “Team” or keep URL-only.

Inter font: actually load it (layout currently names Inter in Tailwind but does not import a font).

## 4. Verification

- `python -m py_compile` on backend modules; `npx tsc --noEmit` in frontend.
- Playwright (repo tests + MCP): register supplier/buyer/transporter → empty directory until admin verify (token) → Excel import optional → verify → RFQ → matches → order → booking; screenshot **light then dark** for landing, register, directory, admin.
- Browser pass on the running app for the same flows and mobile width.

## Manual work for you (after you switch to Agent/build mode)

- Confirm Supabase URI in `backend/.env` (you already selected this).
- Set a secret `ADMIN_TOKEN` when we add it (or we generate a local-only default you change).
- Add MCP servers in Cursor if missing (`context7`, `playwright`, `sequential-thinking`, `filesystem` scoped to this repo).
- Use the Excel template when you visit Meerut businesses — that is how the directory fills, not seed JSON in git.
