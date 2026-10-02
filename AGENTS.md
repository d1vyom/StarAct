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
- Database: Supabase Postgres (+ pgvector extension for embeddings)
- Background jobs: FastAPI BackgroundTasks in dev (Celery-compatible signatures in `app/tasks.py`)
- Hosting: Vercel (frontend), Render (API + worker), Supabase (DB)

## 2. MCP servers

Configure these in OpenCode (`opencode.json` / MCP settings). They are part of the workflow:

| MCP | Package / command | Used for |
|---|---|---|
| `context7` | `npx -y @upstash/context7-mcp` | Up-to-date Next.js / FastAPI / Supabase docs before writing code |
| `playwright` | `npx -y @playwright/mcp` | E2E + visual checks (light/dark screenshots, register→RFQ→booking flow) |
| `sequential-thinking` | `npx -y @modelcontextprotocol/server-sequential-thinking` | Multi-step debugging and matching-pipeline reasoning |
| `filesystem` | `npx -y @modelcontextprotocol/server-filesystem /mnt/d/Projects/StarAct` | Scoped file reads/edits for agents |

After adding, verify with `/mcp list` (or your client's MCP panel) and keep server names
exactly as above so future prompts can reference them.

## 3. Spec index

| File | Covers |
|---|---|
| `PRD.md` | Personas, scope, user flows, success metrics |
| `Tech.md` | Stack, architecture, data models, API endpoints |
| `Brain.md` | Positioning + business model (why transport commission, why one vertical) |
| `Data.md` | Seeding plan + RFQ→embedding pipeline |
| `Design.md` | Screens, journeys, design tokens |
| `Onboarding.md` | Supplier / buyer / transporter verification flows |
| `Plan.md` | Phased roadmap |

## 4. Commands

```bash
# Backend (needs DATABASE_URL in backend/.env; or ALLOW_SQLITE=true for offline dev)
cd backend && python -m uvicorn app.main:app --reload --port 8000   # docs: /docs

# Frontend
cd frontend && npm install && npm run dev                            # http://localhost:3000

# E2E / visual (Playwright MCP or CLI)
npx playwright test --project=chromium
```

## 5. Conventions (do not break)

- Commission is scoped to the **transport fee only** — never cut trade value.
- Only `verification_state = 'verified'` businesses appear to buyers (`view=buyer`).
- Vertical + city are fixed: paper & packaging, Meerut. No premature generalization.
- Slow/external calls (embeddings, Places API, routing) go through background tasks,
  never inline in the request cycle.
- No fake seed data in the repo. Production DB starts empty; businesses self-register.
- No competitor comparisons in UI copy. Professional B2B tone only.
- Light mode is the default; every new screen must ship with `dark:` variants and be
  checked with a Playwright dark-mode screenshot.

## 6. UI rules

- Palette: deep teal primary (`primary` scale in `tailwind.config.ts`), amber accent
  sparingly, stone neutrals. See `frontend/src/app/globals.css` tokens.
- Motion: CSS `animate-rise` entrances + `hero-grid` backdrop; `framer-motion` for
  heavier interactions. Reference patterns from inspira-ui / animate-ui / skiper-ui
  and Stitch layouts — implement in our tokens, don't paste foreign themes.
- Mobile-first: suppliers and drivers are primarily on phones.

## 7. Do / Do-not

- DO verify with execution: `py_compile` / `tsc` / Playwright before claiming done.
- DO keep `README.md` (user-facing) and this file (agent-facing) in sync with reality.
- DO NOT add seed businesses, test JSONs, or log files to the repo.
- DO NOT reintroduce SQLite-as-default, in-memory OTP, or `@app.on_event` (use `lifespan`).
- DO NOT build Phase-1 scope (payments, GST API verification, second vertical) unless asked.

## 8. Future edit log

| Date | Change |
|---|---|
| 2026-10-02 | Professional rebuild: Supabase-first backend, no fake seeds, light+dark frontend, MCP section added |
| 2026-10-02 | Supabase verified live (pooler `aws-0-ap-northeast-2`, transaction mode) — full E2E green from empty DB; fake seed rows purged; added `POST /api/transport-partners/{id}/verify` |
