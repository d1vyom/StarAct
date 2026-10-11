# StarAct — Agent Guide

> Read this first. It points to specs, stack, commands, and conventions.
> Keep it current: when stack or flows change, update the matching section below.

## Active rebuild direction — 2026-10-11

The user now requests **all business categories in Meerut**, superseding the paper-only
scope below. Keep Supabase Postgres and migrate authentication to **Supabase Auth**.
The current application has not implemented this migration yet. The user approved the
design at `docs/superpowers/specs/2026-10-11-staract-network-design.md` on 2026-10-11.
The implementation plan is `docs/superpowers/plans/2026-10-11-staract-network-rebuild.md`,
approved for Native execution through executing-plans; continue task-by-task. Read the baseline
at `docs/audits/2026-10-11-baseline.md` before implementation. Use Superpowers specification
and TDD workflows, Ponytail simplification, and Codex Security review.

Do not deploy to Vercel without explicit user permission. Root and frontend `vercel.json`
disable automatic Git deployments while changes are committed and pushed for review.
Cleanup requires an explicit --database-url, defaults to dry-run and never reads .env. Use npm run test:e2e:local for disposable tests; never purge the hosted database after tests.

## 1. Project snapshot

StarAct is a hyperlocal B2B marketplace + fulfillment platform for the **paper & packaging**
industry in **Meerut, UP**. Buyers post plain-language requirements (RFQs), the app matches
them to verified local suppliers, and StarAct books local transport (e-rickshaw, auto, cab,
chota hathi, tempo, mini-truck, truck) — earning commission on the **transport fee only**.

- Frontend: Next.js 16 (App Router, Turbopack) + React 19 + Tailwind CSS + next-themes (light/dark)
- Backend: FastAPI + Pydantic v2 + SQLModel
- Database: Supabase Postgres (transaction pooler, port 6543)
- Migrations: Alembic (`backend/alembic/`), SQLModel metadata is the schema source of truth
- Background jobs: FastAPI BackgroundTasks in dev (Celery-shaped signatures in `app/tasks.py`)
- Hosting: Vercel (frontend), Render (API), Supabase (DB)

## 2. MCP servers

Configure these in OpenCode (`opencode.json` at the repo root) or in your client's MCP
settings. They are part of the workflow:

| MCP | Package / command | Used for |
|---|---|---|
| `context7` | `npx -y @upstash/context7-mcp` | Up-to-date Next.js / FastAPI / Supabase docs before writing code |
| `playwright` | `npx -y @playwright/mcp` | E2E + visual checks (light/dark screenshots, register→RFQ→booking flow) |
| `sequential-thinking` | `npx -y @modelcontextprotocol/server-sequential-thinking` | Multi-step debugging and matching-pipeline reasoning |
| `filesystem` | `npx -y @modelcontextprotocol/server-filesystem /mnt/d/Projects/StarAct` | Scoped file reads/edits for agents |

After adding, verify the server list in your MCP panel and keep the names exactly as above so
future prompts can reference them. The repo `opencode.json` already declares all four.

> The scripted Playwright suite (`frontend/e2e/`) is the reproducible source of truth; the
> Playwright MCP is for interactive exploration. Use whichever fits, but always verify with
> real execution.

## 3. Spec index

| File | Covers |
|---|---|
| `docs/PRD.md` | Personas, scope, user flows, success metrics |
| `docs/TECH.md` | Stack, architecture, API surface, DB notes |
| `docs/DESIGN.md` | Screens, journeys, design tokens, motion rules |
| `docs/ONBOARDING.md` | Supplier / buyer / transporter verification flows, field-visit import |

## 4. Commands

```bash
# Backend — needs DATABASE_URL + ADMIN_TOKEN in backend/.env (or ALLOW_SQLITE=true offline)
cd backend
pip install -r requirements.txt
python -m alembic upgrade head  # explicit process DATABASE_URL required
python -m uvicorn app.main:app --reload --port 8000     # docs: /docs
python scripts/purge_db.py --database-url sqlite:///EXPLICIT_TEST.db  # explicit dry run

# Frontend
cd frontend
npm install
npm run dev                                              # http://localhost:3000
npm run typecheck                                        # tsc --noEmit
npm run lint                                             # eslint . (ESLint 9 flat config)
npm run build                                            # production build (Turbopack)

# E2E (runner owns isolated test services and data)
cd frontend
npx playwright install chromium                          # one-time
npm run test:e2e:local                                   # light + dark + mobile projects
node scripts/screenshots.cjs ../screenshots              # light/dark/mobile captures

# Read-only API smoke
curl -s localhost:8000/api/health
```

## 5. Conventions (do not break)

- Commission is scoped to the **transport fee only** — never cut trade value.
- Only `verification_state = 'verified'` businesses appear to buyers (`view=buyer`).
- Only `TransportPartner.verified = true` vehicles are bookable.
- Vertical + city are fixed: paper & packaging, Meerut. No premature generalization.
- Admin routes and `?view=admin` require the `X-Admin-Token` header matching `ADMIN_TOKEN`.
  There is no phone-number-based admin role.
- Slow/external calls (embeddings, routing, imports) go through background tasks,
  never inline in the request cycle.
- No fake seed data in the repo. Production DB starts empty; businesses self-register or
  arrive via the admin spreadsheet import.
- No competitor comparisons in UI copy. Professional B2B tone only.
- Light mode is the default; every new screen must ship with `dark:` variants and be
  checked with a Playwright dark-mode screenshot.

## 6. UI tokens and motion

- Palette: deep teal primary (`primary` scale in `frontend/tailwind.config.ts`), amber accent
  sparingly, stone neutrals. See `frontend/src/app/globals.css`.
- Type: Inter, loaded via `next/font/google` in `frontend/src/app/layout.tsx`.
- Motion: CSS `animate-rise` entrance (with `-1`..`-4` stagger classes) and the `hero-grid`
  backdrop. Reference patterns from inspira-ui / animate-ui / skiper-ui / Stitch layouts —
  implement in our tokens, don't paste foreign themes. Honour
  `prefers-reduced-motion` (already wired in `globals.css`).
- Mobile-first: suppliers and drivers are primarily on phones. Admin tables scroll
  horizontally; the header collapses to a drawer below `md`.

## 7. File tree

```
backend/
  app/
    main.py                    # FastAPI app, CORS, lifespan, router registration only
    core/config.py             # pydantic-settings; reads backend/.env
    core/db.py                 # engine/session; Supabase pooler + SQLite escape hatch
    models.py                  # SQLModel tables
    schemas.py                 # request/response pydantic models
    tasks.py                   # background jobs (Celery-shaped)
    api/
      deps.py                  # require_admin / assert_admin
      serializers.py           # model -> schema mapping
      routers/                 # health, auth, businesses, rfq, orders, transport, admin
    services/
      embeddings.py            # hashed local embeddings (+ OpenAI when keyed)
      matching.py              # match reason text
      fares.py                 # per-vehicle base fares
      phone.py                 # phone normalisation (uniqueness key)
      spreadsheet.py           # xlsx/csv template + idempotent import
  scripts/                     # purge_db.py, run_api.sh

frontend/
  src/
    app/                       # routes only
    components/layout/         # site-header, site-footer, theme provider/toggle
    components/ui/             # Button, Card, Badge, Field, Tabs, feedback, barrels
    components/marketing/      # hero, personas, fleet band, category band
    lib/api.ts                 # typed API client (admin token via sessionStorage)
    lib/utils.ts               # cn(), labels, INR/date formatting
  e2e/flow.spec.ts             # Playwright suite (light, dark, mobile)
  playwright.config.ts
```

## 8. Do / Do-not

- DO verify with execution: `python -m compileall`, `tsc --noEmit`, `npm run lint`,
  `npm run build`, and a Playwright run before claiming done.
- DO keep `README.md` (user-facing), this file (agent-facing), and `docs/*` in sync with
  reality.
- DO use the isolated E2E runner, which removes its own temporary database; never purge development or hosted data for tests.
- DO restart the frontend dev server after any dependency change. `npm install` rewrites
  `node_modules` and leaves a running `next dev` with a poisoned webpack cache, which surfaces
  as a wall of E2E timeouts. Recovery: kill whatever holds port 3000 (`netstat -ano | grep
  :3000`, then `taskkill /F /PID <pid>`), `rm -rf frontend/.next`, restart.
- DO NOT add seed businesses, test JSONs, screenshots, or log files to the repo.
- DO NOT reintroduce SQLite-as-default, in-memory OTP, or `@app.on_event` (use `lifespan`).
- DO NOT build Phase-1 scope (payments, GST API verification, second vertical) unless asked.
- DO NOT reintroduce the public "claim" endpoint or expose `view=admin` without a token.

## 9. Known issues / follow-ups

- **Next.js 16.3.8 + React 19.3** (upgraded 2026-10-04 from the pinned 14.2.13, which carried
  open advisories incl. RCE on Windows hosts). Run `npm audit` again before the next deploy;
  future majors are deliberate, separate changes.
- Supabase **transaction pooler** requires psycopg prepared statements to stay off
  (`prepare_threshold=None` in `core/db.py`). Removing that line breaks startup.
- Embeddings are stored as JSON text and scored in Python. The unused pgvector package and extension initialization have been removed.
- `OTP` still returns the code in the response when `DEMO_AUTH=true` (dev default). The SMS
  sender is pluggable (`app/services/sms.py` — demo default, Twilio stub); wire a provider and set `DEMO_AUTH=false` before production.
- Workspace + order-action auth rides on hashed phone sessions (`PhoneSession`,
  `X-Session-Token` header) — see `app/api/routers/auth.py`. Throttled: 3 codes/15 min/phone.
- Alembic is the schema-change path: edit `models.py`, then
  `alembic revision --autogenerate` + review + `upgrade head`. The live DB is stamped at the
  baseline (historical observation). API startup no longer mutates schema. Ownership revision c1011a000001 is verified on disposable SQLite/PostgreSQL; hosted migration has not been run. Export DATABASE_URL explicitly before Alembic; hosted upgrades also require reviewed backup_reference and allow_remote options.

## 10. Edit log

| Date | Change |
|---|---|
| 2026-10-04 | Pending-work pass: Next 14→16 + React 19 (ESLint 9 flat config, `next lint` removed); OTP-gated workspaces via `PhoneSession` (`X-Session-Token`), pluggable SMS adapter; order lifecycle (accept/decline/deliver/cancel, booking gated on accepted, timestamps on Order, phone on RFQ); Alembic baseline `a1b2c3d4e5f6` (live DB stamped); GitHub Actions CI (compile+boot, typecheck/lint/build, E2E on SQLite throwaway); local `ADMIN_TOKEN` rotated; dead `NEXT_PUBLIC_SUPABASE_*` env vars removed; 50-test Playwright suite green across light/dark/mobile after all of the above |
| 2026-10-02 | Professional rebuild: Supabase-first backend, no fake seeds, light+dark frontend, MCP section added |
| 2026-10-02 | Supabase verified live (pooler `aws-0-ap-northeast-2`, transaction mode) — full E2E green from empty DB; fake seed rows purged; added `POST /api/transport-partners/{id}/verify` |
| 2026-10-02 | Backend split into `core`/`api`/`services`; `X-Admin-Token` gate; public `claim` removed; supplier embedding moved to background; Excel/CSV import added; `ADMIN_TOKEN`/`COMMISSION_RATE` in env. Frontend restructured into `layout`/`ui`/`marketing`; Inter loaded; mobile drawer header; supplier + transport workspaces; admin verify + import UI; Admin removed from public nav. Playwright suite (light/dark/mobile) green. Fixed Supabase pooler prepared-statement startup crash and a mobile drawer z-index bug that blocked link taps. |
