# StarAct — Pending work

Updated 2026-10-04 after the pending-work build pass (see `CONTEXT.md` for the live state).
Items marked ✅ are done and verified; the rest remain open with their original rationale.

**Context:** the rebuild is done and verified — backend split into `core`/`api`/`services`,
admin gated behind `X-Admin-Token`, the public `claim` endpoint removed, Excel/CSV field import
added, frontend restructured into `layout`/`ui`/`marketing`, supplier + transport workspaces
built, and a 50-test Playwright suite green across light, dark and mobile. The production
database is deliberately **empty**.

---

## 1. Security — needs a decision (highest priority)

### 1.1 Next.js 14.2.13 advisories
`npm audit` reports ~26 advisories on the pinned Next 14, several **critical**, including
unauthenticated remote code execution on Windows-hosted servers.

- Fix requires Next 16 (React 19, App Router API changes) — a breaking major upgrade.
- The current plan explicitly pinned Next 14, so this was **not** done unilaterally.
- Frontend deploys to Vercel, which mitigates server-side exposure, but local/dev hosts on
  Windows are the exposed case.
- **Action:** decide whether to upgrade. If yes, do it as its own pass — bump Next + React,
  fix the breaking changes, re-run `npm run build` and the full Playwright suite.

### 1.2 Rotate `ADMIN_TOKEN` before anything real ships
The current value lives only in `backend/.env` (gitignored) and was generated locally.
It is a single shared secret for every admin route.

- **Action:** generate a fresh one for the deployed environment, store it in the host's secret
  manager (Render dashboard / Vercel env), and never commit it.

### 1.3 `DEMO_AUTH=true` returns the OTP code in the API response
Acceptable for local dev, unacceptable in production.

- **Action:** wire a real SMS provider in `backend/app/api/routers/auth.py`, then set
  `DEMO_AUTH=false` in the production environment.

---

## 2. Infrastructure gaps

### 2.1 Background jobs are in-process
`BackgroundTasks` runs matching work inside the web worker. A long RFQ batch blocks a request
thread, and jobs are lost on restart.

- The task signatures in `app/tasks.py` are already Celery-shaped.
- **Action:** move to Celery + Redis (or Supabase Queues) when throughput justifies it.

### 2.2 No database migrations
Tables are created via `SQLModel.metadata.create_all()` on lifespan. That cannot alter an
existing column, drop a column, or backfill data.

- **Action:** introduce Alembic (it was in `requirements.txt` and was removed as unused in
  this pass — re-add it when the first real migration lands).

### 2.3 pgvector enabled but unused
`CREATE EXTENSION vector` runs when available, but embeddings are stored as JSON text and
scored in Python. Fine at current scale; it will not stay fine.

- **Action:** add a `vector` column and an approximate-nearest-neighbour index when the
  supplier count grows enough to matter.

### 2.4 No CI
`compileall`, `tsc`, ESLint and Playwright all run locally, but nothing runs on push.

- **Action:** add a GitHub Actions workflow. Caveat — the E2E suite writes real rows to the
  API and needs `ADMIN_TOKEN`; point CI at a throwaway database and always run
  `scripts/purge_db.py` afterwards.

---

## 3. Product work

### 3.1 Matching quality
Local embeddings are hashed bag-of-words with a hand-written synonym list
(`services/embeddings.py`). It works for obvious overlaps (kraft ↔ carton) but will miss
paraphrases.

- **Action:** benchmark with real requirements from field visits. Consider enabling
  `OPENAI_API_KEY`, or extend the synonym groups, based on what real queries miss.

### 3.2 No authentication on the workspaces
`/supplier` and `/transport` look up by phone number alone. Anyone who knows a registered
number can see that business's matches and orders.

- Acceptable while the network is empty and pre-launch.
- **Action:** before launch, gate workspaces behind the OTP flow in `routers/auth.py`.

### 3.3 Order lifecycle is incomplete
`Order.status` supports `confirmed → in_transit` but there is no delivered/cancelled state
transition, and no supplier-side accept/decline.

- **Action:** add status transitions and surface them in both workspaces.

### 3.4 Buyer-side identity
RFQs accept a free-text `buyer_name`; no buyer account, history, or repeat-buyer view.

- **Action:** tie RFQs to a `Business` row once buyer accounts exist.

### 3.5 Distance is manually entered
The booking form asks for kilometres by hand. No routing, no geocoding.

- **Action:** only when a real supplier base is active — and only via a background task, never
  inline in the request.

---

## 4. Ops

### 4.1 The directory needs filling
This is the actual blocker to a demo. Nothing is seeded by design.

- **Action:** visit Meerut businesses, fill the template from `/admin` → Import, upload it,
  then verify each row after a phone call. The import is idempotent on normalized phone.

### 4.2 Environment variables not yet provisioned for deploy
`FRONTEND_ORIGIN` must point at the deployed frontend or CORS will reject browser requests.

- **Action:** set it on Render alongside `DATABASE_URL`, `ADMIN_TOKEN`, `COMMISSION_RATE`,
  `DEMO_AUTH=false`.

### 4.3 Frontend dead env vars
`frontend/.env.local` carries `NEXT_PUBLIC_SUPABASE_URL` and
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, which **nothing reads** — the backend talks to
Supabase directly.

- **Action:** delete them, or wire up `@supabase/supabase-js` if client-side realtime is ever
  wanted.

---

## 5. Housekeeping notes for the next agent

- **Do not `npm install` while `next dev` is running.** It rewrites `node_modules` and poisons
  the webpack cache, which shows up as a wall of E2E timeouts. Recovery: find the PID holding
  port 3000 (`netstat -ano | grep :3000` → `taskkill /F /PID <pid>`), `rm -rf frontend/.next`,
  restart. This cost real debugging time on 2026-10-03.
- **WSL note:** `node`/`npm` are Windows binaries here. WSL `curl` cannot reach
  `localhost:3000`; use the Windows host IP, or run Playwright (which is Windows-side and
  resolves `localhost` fine).
- **MCP servers are declared in `opencode.json` but were not loaded during the rebuild pass.**
  Restart the client to pick up `context7`, `playwright`, `sequential-thinking` and
  `filesystem`. If OpenCode runs Windows-side, the `filesystem` server's WSL path
  (`/mnt/d/Projects/StarAct`) needs changing.
- **The Playwright `dark` project does not use `colorScheme`.** `next-themes` runs with
  `enableSystem={false}`, so dark mode is forced via a `localStorage.theme` init script in
  `e2e/flow.spec.ts`. Keep that if you edit the suite.
- **Always finish E2E with `python3 backend/scripts/purge_db.py --yes`.** The suite registers
  real businesses and the production database must stay empty.

---

## Definition of done for the rebuild

| Check | Command | Status |
|---|---|---|
| Backend compiles | `python -m compileall -q backend/app` | pass |
| Frontend typechecks | `npm run typecheck` | pass |
| Frontend lints | `npm run lint` | pass |
| Frontend builds | `npm run build` | pass (10 routes) |
| E2E, light + dark + mobile | `npm run test:e2e` | 50 pass / 4 skipped (mobile-only tests) |
| Database empty | `python scripts/purge_db.py --yes` | pass |
