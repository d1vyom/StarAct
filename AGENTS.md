# StarAct — Agent Guide

> Read this first. It points to specs, stack, commands, and conventions.
> Keep it current: when stack or flows change, update the matching section below.

## 1. Project snapshot

StarAct is a hyperlocal B2B marketplace + fulfillment platform for the **paper & packaging**
industry in **Meerut, UP**. Buyers post plain-language requirements (RFQs), the app matches
them to verified local suppliers, and StarAct books local transport (e-rickshaw, auto, cab,
chota hathi, tempo, mini-truck, truck) — earning commission on the **transport fee only**.

- Frontend: Next.js 14 (App Router) + React 18 + Tailwind CSS + next-themes (light/dark)
- Backend: FastAPI + Pydantic v2 + SQLModel
- Database: Supabase Postgres (transaction pooler, port 6543) + optional pgvector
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
python -m uvicorn app.main:app --reload --port 8000     # docs: /docs
python scripts/purge_db.py --yes                        # empty the DB after testing

# Frontend
cd frontend
npm install
npm run dev                                              # http://localhost:3000
npm run typecheck                                        # tsc --noEmit
npm run lint                                             # eslint (next/core-web-vitals)
npm run build                                            # production build

# E2E / visual (both servers must already be running)
cd frontend
npx playwright install chromium                          # one-time
npm run test:e2e                                         # light + dark + mobile projects
node scripts/screenshots.cjs ../screenshots              # light/dark/mobile captures

# Frontend API smoke (thorough, purges after itself)
cd backend && python scripts/purge_db.py --yes && curl -s localhost:8000/api/health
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
