# StarAct — CONTEXT.md (live build state)

> **Read this first if you are resuming.** This file tracks an in-progress build driven by
> `PENDING.md`. It is updated as each phase completes. `AGENTS.md` covers standing conventions;
> this file covers *where the build is right now*.
>
> **Session started:** 2026-10-03 · **Model:** GLM 5.3 Flash (Freebuff / Buffy agent)
> **Last updated:** 2026-10-04 — ALL PHASES COMPLETE (see status table §4)

---

## 1. What this session is doing

Executing the open items in `PENDING.md` in this order (user decisions recorded below):

1. **Phase 0** — Baseline checks + this context file.
2. **Phase 1** — Workspace auth (PENDING 3.2 + 1.3 foundation): session tokens from the OTP
   flow, OTP throttling, pluggable SMS adapter (`DEMO_AUTH` fallback). Gate `/supplier` and
   `/transport` behind it on the frontend.
3. **Phase 2** — Order lifecycle (PENDING 3.3): `confirmed → accepted → in_transit → delivered`
   plus `declined` / `cancelled`; supplier accept/decline endpoints; UI in workspaces, order
   page and admin.
4. **Phase 3** — Next.js 14 → 16 upgrade (PENDING 1.1, user approved): React 19, breaking
   changes, full re-verification.
5. **Phase 4** — GitHub Actions CI (PENDING 2.4): compileall + backend boot check, tsc/lint/
   build, E2E with a throwaway DB + purge.
6. **Phase 5** — Alembic migrations (PENDING 2.2): re-add dependency, baseline migration,
   stamp pattern for the live DB.
7. **Phase 6** — Housekeeping (PENDING 1.2, 4.3): rotate local ADMIN_TOKEN, remove dead
   `NEXT_PUBLIC_SUPABASE_*` env vars, docs sync, E2E green, purge DB.

### Explicitly deferred (do NOT pick up without asking)

| Item | Why deferred |
|---|---|
| Celery + Redis (2.1) | "when throughput justifies it" — signatures already Celery-shaped |
| pgvector column/index (2.3) | "when supplier count grows"; also local embeddings are 512-dim vs OpenAI 1536-dim — a vector column would need a dimension decision |
| Matching benchmark (3.1) | Needs real RFQs from field visits |
| Routing/geocoding (3.5) | "only when a real supplier base is active" |
| Directory filling (4.1) / deploy env vars (4.2) | Field visits / Render dashboard access — human tasks |

## 2. User decisions (2026-10-03)

1. **Next.js upgrade: YES, do it now** (its own pass, full re-verification).
2. **Workspace gating: YES, gate now** behind the OTP flow.
3. **SMS/OTP delivery:** user asked about **Firebase for free OTP**. Research finding:
   Firebase Phone Auth is free for the *auth service* (50K MAU) but **SMS OTP requires the
   Blaze (pay-as-you-go) plan** (~$0.0055/SMS India, only ~10 free test SMS historically).
   → **Decision: build a pluggable `SMSProvider` adapter now** with the demo backend as the
   default (`DEMO_AUTH=true` sends no SMS, zero cost). Firebase-compatible env vars are
   reserved (`FIREBASE_*` in config) so wiring real delivery later is an adapter
   implementation, not a redesign. **User to provide Firebase/other API keys when ready** —
   ask for them if production OTP delivery is requested.

## 3. Environment facts (this machine)

- Windows host, bash shell (POSIX syntax; use `python` not `python3`, `mv`/`rm` fine).
- Node **v24.18.1**, npm 12.0.2, Python **3.13.7**.
- Backend: Supabase Postgres via `backend/.env` (`DATABASE_URL` set, pooled port 6543,
  `prepare_threshold=None` is load-bearing). `ADMIN_TOKEN` lives in `backend/.env` (gitignored).
- Frontend dev server: port 3000; backend: port 8000.
- **Do not `npm install` while `next dev` is running** — poisons webpack cache (see AGENTS.md §9).
- E2E suite (`frontend/e2e/flow.spec.ts`) writes real rows → always finish with
  `python backend/scripts/purge_db.py --yes`.
- Playwright reads `ADMIN_TOKEN` from `backend/.env` directly (WSL/Windows env-var quirk).

## 4. Phase status

| Phase | Scope | Status |
|---|---|---|
| 0 | Baseline + CONTEXT.md | ✅ done — compileall OK, typecheck OK, lint clean |
| 1 | Workspace auth (backend + frontend) | ✅ done — typecheck+lint green. E2E updates deferred to Phase 6 (suite must be rewritten for the OTP flow) |
| 2 | Order lifecycle | ✅ done — backend transitions + supplier/buyer actions, workspace + order page UI. typecheck+lint green. NOTE: `Order` table gained 4 nullable timestamp columns; `SQLModel.create_all` does NOT add columns to existing tables — the live Supabase DB needs them added manually or via Alembic (Phase 5 baseline handles new DBs; for the live DB run the ALTER TABLEs in §9 below) |
| 3 | Next 16 upgrade | ✅ done — next@16.3.8 + react@19.3 + next-themes@0.4 + ESLint 9 flat config (`eslint.config.mjs`, `next lint` removed → `eslint .`). Build green (Turbopack, 10 routes). typecheck+lint clean. E2E suite updated for OTP-gated workspaces but NOT yet run (needs both servers; see §10) |
| 4 | CI workflow | ✅ done — `.github/workflows/ci.yml`: backend compile+boot job, frontend typecheck/lint/build job, E2E job on SQLite throwaway with per-run generated `ADMIN_TOKEN` (spec reads `E2E_ADMIN_TOKEN` env first) |
| 5 | Alembic | ✅ done — alembic@1.20 wired via `backend/alembic/env.py` (URL from app settings, psycopg3 driver kept, engine built without ConfigParser interpolation because Supabase passwords contain `%`). Baseline `a1b2c3d4e5f6` creates the full current schema on fresh DBs and portably patches old partial DBs (both paths validated on SQLite). Live Supabase DB stamped at head |
| 6 | Housekeeping + E2E + docs | ✅ done — `ADMIN_TOKEN` rotated locally (deployed token on Render is a USER task); dead `NEXT_PUBLIC_SUPABASE_*` removed from `frontend/.env.local` (`NEXT_PUBLIC_API_URL` kept); booking-form gated on accepted orders (info panel while `confirmed`); E2E flow test now drives supplier accept via API session before booking and marks delivered from the supplier workspace; **50 passed / 4 skipped** across light/dark/mobile on Next 16; DB purged empty; PENDING.md, README.md and AGENTS.md synced |

## 5. Key file map (what changes in which phase)

- **Phase 1 (DONE):** `backend/app/api/routers/auth.py` (OTP throttle, hashed sessions,
  `require_phone_session` dep, `GET /api/auth/session`), `backend/app/core/config.py`
  (`SMS_PROVIDER`, `TWILIO_*`, reserved `FIREBASE_*`), `backend/app/models.py`
  (`PhoneSession`), `backend/app/services/sms.py` (new — demo default + Twilio stub),
  `backend/app/schemas.py` (`SessionInfo.token`), workspace routers gated via
  `Depends(require_phone_session)` (no `?phone=` anymore),
  `frontend/src/lib/api.ts` (session storage + auto `X-Session-Token` header),
  `frontend/src/lib/phone.ts` (new), `frontend/src/components/layout/phone-gate.tsx` (new —
  shared OTP gate, dev-mode code display, session restore), `frontend/src/app/supplier/page.tsx`
  + `frontend/src/app/transport/page.tsx` (rewritten around `PhoneGate`; fetch happens
  *inside* the gate so it only runs authenticated).
- **Phase 2:** `backend/app/api/routers/orders.py` (transitions), `backend/app/models.py`
  (timestamps), `backend/app/schemas.py`, `backend/app/api/serializers.py`,
  `frontend/src/app/supplier/page.tsx`, `frontend/src/app/transport/page.tsx`,
  `frontend/src/app/rfq/[id]/order/[orderId]/page.tsx`, `frontend/src/app/admin/page.tsx`,
  `frontend/src/lib/utils.ts` (status labels), `frontend/src/lib/api.ts`.
- **Phase 3 (DONE):** `frontend/package.json` (next@^16.3.8, react@^19.3.0, next-themes@^0.4.6,
  eslint@^9, eslint-config-next@^16, scripts: `lint` → `eslint .`), `frontend/eslint.config.mjs`
  (new flat config; `.eslintrc.json` deleted). tsconfig `jsx: react-jsx` set by build.
  NOTE: lucide-react stayed at ^0.451.0 (works fine on React 19).
- **Phase 4 (DONE):** `.github/workflows/ci.yml` (3 jobs; E2E uses `ALLOW_SQLITE=true`, `DEMO_AUTH=true`, throwaway DB — never Postgres in CI).
- **Phase 5 (DONE):** `backend/alembic.ini`, `backend/alembic/env.py` + `script.py.mako` +
  `versions/a1b2c3d4e5f6_baseline_staract_schema.py`, `requirements.txt` (+alembic).
- **Phase 6:** `README.md`, `AGENTS.md`, `PENDING.md`, `docs/*`, `frontend/.env.local`.

## 6. Verification checklist (rerun after every phase)

```bash
cd backend && python -m compileall -q app
cd frontend && npm run typecheck && npm run lint && npm run build
# E2E (both servers running):
cd frontend && npm run test:e2e
cd backend && python scripts/purge_db.py --yes
```

## 7. Handoff notes

- If this session dies mid-phase, the **first unchecked row in the status table (§4)** is the
  resume point. Read the phase's key files (§5), finish it, run §6, then update §4/§8.
- Keep every new screen/section with `dark:` variants — light is the default but dark is
  verified by the Playwright `desktop-dark` project.
- Never commit `.env`, filled spreadsheets, screenshots or seed rows.
- Commission is transport-fee-only; never touch trade value. Vertical + city stay fixed.
- Only `verification_state = 'verified'` suppliers and `verified = true` fleet are matchable/
  bookable. Do not weaken these rules.

## 9. Migration SQL for the LIVE Supabase DB (run once, or fold into Alembic later)

`SQLModel.metadata.create_all()` only creates missing **tables** — it never alters existing
ones. Phase 2 added columns to `order` and `rfq`, and Phase 1 added the `phonesession` table
(that one IS auto-created). For the live DB run:

```sql
ALTER TABLE "order" ADD COLUMN IF NOT EXISTS accepted_at TIMESTAMP;
ALTER TABLE "order" ADD COLUMN IF NOT EXISTS declined_at TIMESTAMP;
ALTER TABLE "order" ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMP;
ALTER TABLE "order" ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMP;
ALTER TABLE "rfq" ADD COLUMN IF NOT EXISTS phone VARCHAR DEFAULT '';
```

Phase 5's Alembic baseline should reflect the FULL current model state so fresh databases are
created complete.

## 10. Running the E2E suite in this environment

The `run_terminal_command` tool here has **no BACKGROUND process type**, so both servers must
be started detached in one command and the suite run in a follow-up call:

```bash
# terminal 1 (backend, detached)
cd backend && (python -m uvicorn app.main:app --port 8000 > /tmp/uvicorn.log 2>&1 &)
# terminal 2 (frontend, detached)
cd frontend && (npm run dev > /tmp/next.log 2>&1 &)
# then: cd frontend && npm run test:e2e && cd ../backend && python scripts/purge_db.py --yes
```

Caveats discovered in this session:
- OTP request throttling (3 / 15 min / phone, 45 s resend gap) is REAL — tests that request
  codes for the same phone repeatedly will trip 429. Use fresh 10-digit phones per test
  (`980 + 6 timestamp digits + suffix` works).
- Phone must be ≥ 10 chars in the raw request (pydantic `min_length=10`) — 9-digit test
  phones 422.
- If the backend was restarted after model changes, apply the ALTER TABLEs in §9 first.

## 8. Changelog

| When | What |
|---|---|
| 2026-10-03 | Phase 1 complete: OTP-gated workspaces. Backend: `PhoneSession` (SHA-256 token hash), 3 codes/15min + 45s resend gap, `services/sms.py` adapter (demo default, Twilio stub, Firebase reserved), `require_phone_session` dependency on both workspace endpoints. Frontend: shared `PhoneGate` component (dev shows the code inline), session in sessionStorage auto-sent as `X-Session-Token`. NOTE: `frontend/e2e/flow.spec.ts` workspace tests still use `?phone=` lookup — they will 401 until updated in Phase 6. |
| 2026-10-03 | Phase 2 complete: order lifecycle. Backend: `TRANSITIONS` map (`confirmed→accepted/declined/cancelled`, `accepted→in_transit/declined/cancelled`, `in_transit→delivered`), `accepted_at/declined_at/delivered_at/cancelled_at` on Order, `phone` on RFQ, endpoints `accept/decline/deliver/cancel/status` (supplier actions require OTP session matching the supplier phone; cancel requires buyer phone), booking refused on terminal states, decline/cancel reset RFQ to `matched`. Frontend: `statusTone()` + `danger` Badge tone, supplier workspace order cards with Accept/Decline/Mark-delivered, order page shows delivered/declined/cancelled states and an "awaiting supplier confirmation" banner (booking form only when accepted+). |
| 2026-10-03 | Phase 3 complete: Next 14→16 upgrade. next@16.3.8, react@19.3.0, next-themes@0.4.6, @types/react@19, eslint@9 + eslint-config-next@16 with new flat `eslint.config.mjs` (`next lint` removed in 16 → `eslint .` script). `npm run build` green on Turbopack (10 routes). Breaking changes that did NOT affect us: async params (all dynamic pages are client components using useParams), webpack config (none), middleware→proxy (none). E2E spec rewritten for OTP-gated workspaces (requestDevOtp helper reads demo_code; signInThroughGate drives phone→code→verify). |
| 2026-10-03 | Live API smoke test of full lifecycle: 13/13 assertions green (booking gated to accepted-only — fixed a real blacklist→whitelist bug found by the test; accept/decline/deliver/cancel transitions; ownership 403s; RFQ reset to matched on decline/cancel). DB purged to empty afterwards. |
| 2026-10-04 (session 2, final) | ALL PHASES COMPLETE. E2E suite: 50 passed / 4 skipped (light+dark+mobile) on Next 16 + React 19 + OTP-gated workspaces + order lifecycle. Final flow-test sequencing: booking now requires supplier acceptance, so the flow test captures the order id, requests a supplier OTP session via API, accepts, reloads, then books; the supplier workspace test completes the lifecycle by clicking "Mark delivered". Order page booking form gated on `accepted` (info panel shown while `confirmed`). Local `ADMIN_TOKEN` rotated (deployed token on Render remains a user task — PENDING 1.2). Dead `NEXT_PUBLIC_SUPABASE_*` vars removed from `frontend/.env.local`. PENDING.md, README.md, AGENTS.md synced with reality. DB purged to empty. |
| 2026-10-04 (finalize) | Workspace finalized: unused `@eslint/eslintrc` dependency removed, stale `.cursor` rebuild-plan file deleted from git, `.freebuff/` gitignored, AGENTS Next-14 advisory bullet refreshed to the 16.3.8 state. Entire changeset published to `origin/main` as **70 atomic commits** dated 2026-10-04 (built by a state-machine script with a dry-run asserting every intermediate state and byte-equal finals; post-push `git status` clean, `compileall`/`tsc`/`eslint`/`next build` all green). Head: `81dd6bd`. |
| 2026-10-03 (session 2) | Phase 5 complete: Alembic. Gotchas fixed: `pg_tables` query is not dialect-portable (→ `sqlalchemy.inspect`); SQLite has no `ADD COLUMN IF NOT EXISTS` (→ inspect-then-plain-ALTER); ConfigParser explodes on Supabase URLs containing `%` (→ build engine from a plain dict, never `set_main_option`); keep the `postgresql+psycopg://` driver (do not strip to psycopg2). Fresh-DB and old-partial-DB paths both validated on SQLite; live Supabase stamped `a1b2c3d4e5f6 (head)`. |
| 2026-10-03 | Context file created; brainstorm done; user approved Next 16 upgrade + OTP gating now; Firebase researched (SMS is paid/Blaze → pluggable adapter approach chosen). Phase 0 baseline started. |
