# StarAct — Pending work

Updated 2026-10-04 after the pending-work build pass (see `CONTEXT.md` for the live state).
Items marked ✅ are done and verified; the rest remain open with their original rationale.

**Context:** the rebuild is done and verified — backend split into `core`/`api`/`services`,
admin gated behind `X-Admin-Token`, the public `claim` endpoint removed, Excel/CSV field import
added, frontend restructured into `layout`/`ui`/`marketing`, supplier + transport workspaces
built, and a 50-test Playwright suite green across light, dark and mobile. The production
database is deliberately **empty**.

---

## 1. Security

### 1.1 ✅ Next.js upgraded to 16 (React 19)
Done 2026-10-04 as its own pass: `next@16.3.8`, `react@19.3`, `next-themes@0.4`,
ESLint 9 flat config (`next lint` was removed in 16). Build green on Turbopack, full
Playwright suite re-run green. The 14.2.13 advisories are gone with the old pin.

### 1.2 ⚠️ Rotate `ADMIN_TOKEN` for the deployed environment
The **local** token was rotated on 2026-10-04. The **deployed** token on Render still needs
a fresh value pasted into the host's secret manager — generate with
`python -c "import secrets; print(secrets.token_urlsafe(32))"` and never commit it.

### 1.3 🟡 SMS/OTP delivery — adapter ready, provider not yet chosen
The OTP path is now pluggable: `backend/app/services/sms.py` ships a demo sender (default)
and a Twilio stub; `FIREBASE_*` settings are reserved for a Firebase Phone Auth integration.
Research note: Firebase's auth service is free up to 50K MAUs, but its SMS OTP requires the
Blaze plan (~$0.0055/SMS India) — there is no fully free SMS OTP at production scale.
- **Remaining:** pick a provider, set its env vars, set `sms_provider` in `backend/.env`,
  then set `DEMO_AUTH=false` in production. Until then `DEMO_AUTH=true` returns the code in
  the API response (dev only).

---

## 2. Infrastructure

### 2.1 ⬜ Background jobs are in-process (deferred)
`BackgroundTasks` runs matching work inside the web worker. A long RFQ batch blocks a request
thread, and jobs are lost on restart.

- The task signatures in `app/tasks.py` are already Celery-shaped.
- **Action (unchanged):** move to Celery + Redis (or Supabase Queues) when throughput
  justifies it.

### 2.2 ✅ Alembic migrations in place
Done 2026-10-04: `backend/alembic/` wired to the app's settings and SQLModel metadata,
baseline revision `a1b2c3d4e5f6` creates the full schema on fresh databases and patches
old partial ones; the live Supabase DB is stamped at head. Future schema changes: edit the
models, then `alembic revision --autogenerate` and review before `upgrade head`.

### 2.3 ⬜ pgvector enabled but unused (deferred)
Unchanged — embeddings are JSON text scored in Python. Add a `vector` column + ANN index
when the supplier count grows. Note the dimension question: local embeddings are 512-dim,
OpenAI's are 1536-dim.

### 2.4 ✅ CI on push
Done 2026-10-04: `.github/workflows/ci.yml` — backend compile + boot check, frontend
typecheck/lint/build, and the Playwright suite against a throwaway SQLite-backed API with a
per-run generated `ADMIN_TOKEN` (no Postgres in CI, nothing to purge afterwards).

---

## 3. Product work

### 3.1 ⬜ Matching quality (needs real data)
Unchanged — hashed bag-of-words with a synonym list. Benchmark with real RFQs from field
visits; consider `OPENAI_API_KEY` or wider synonym groups based on what real queries miss.

### 3.2 ✅ Workspaces are OTP-gated
Done 2026-10-04. `/supplier` and `/transport` require a phone session (OTP-verified, hashed
token in `PhoneSession`, `X-Session-Token` header). Knowing a registered number is no longer
enough. Throttling: 3 codes / 15 min / phone, 45 s resend gap. Order actions (accept/decline/
deliver/cancel) also require the session.

### 3.3 ✅ Order lifecycle complete
Done 2026-10-04. Transitions `confirmed → accepted → in_transit → delivered` plus `declined`
and `cancelled`, validated server-side; booking only on `accepted`; decline/cancel return the
RFQ to `matched`; lifecycle timestamps on `Order`; UI in the supplier workspace (accept /
decline / mark delivered) and the buyer order page (terminal states + awaiting-confirmation).

### 3.4 🟡 Buyer identity — phone captured, accounts not yet built
RFQs now store the buyer's normalized phone (`RFQ.phone`) and a phone-matched buyer can
cancel their own pending orders via their workspace session. Full buyer accounts, order
history and repeat-buyer views remain open.

### 3.5 ⬜ Distance is manually entered (deferred)
Unchanged — only when a real supplier base is active, and only via a background task.

---

## 4. Ops

### 4.1 ⬜ The directory needs filling (field work)
Unchanged — the actual blocker to a demo. Visit Meerut businesses, fill the template from
`/admin` → Import, upload, verify each row by phone. Idempotent on normalized phone.

### 4.2 ⬜ Environment variables not yet provisioned for deploy (host access needed)
On Render set: `DATABASE_URL`, `ADMIN_TOKEN` (fresh — see 1.2), `COMMISSION_RATE`,
`FRONTEND_ORIGIN` (the deployed frontend URL), `DEMO_AUTH=false`, and optionally
`sms_provider` + provider keys (see 1.3). On Vercel set `NEXT_PUBLIC_API_URL` to the API URL.

### 4.3 ✅ Frontend dead env vars removed
`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` deleted from
`frontend/.env.local` (2026-10-04); `NEXT_PUBLIC_API_URL` kept — that one is read by
`src/lib/api.ts`.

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

## Definition of done for the current pass

| Check | Command | Status |
|---|---|---|
| Backend compiles | `python -m compileall -q backend/app` | pass |
| Frontend typechecks | `npm run typecheck` | pass |
| Frontend lints | `npm run lint` (ESLint 9 CLI) | pass |
| Frontend builds | `npm run build` | pass (10 routes, Next 16 / Turbopack) |
| Alembic baseline | `alembic upgrade head` (fresh DB) + stamp (live DB) | pass |
| E2E, light + dark + mobile | `npm run test:e2e` | 50 pass / 4 skipped (mobile-only tests) |
| Database empty | `python scripts/purge_db.py --yes` | pass |
