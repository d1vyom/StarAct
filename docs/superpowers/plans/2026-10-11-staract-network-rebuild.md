# StarAct Network Rebuild Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver a secure, polished Meerut business network with managed authentication, supply/demand, private negotiation, orders and local delivery, ready on localhost.

**Architecture:** Incrementally retain Next.js/FastAPI/SQLModel/Alembic/Supabase Postgres. Next server handlers own browser sessions and an allowlisted API gateway; FastAPI independently verifies identity and enforces entity ownership. Existing RFQ storage becomes the marketplace post store, preserving legacy URLs and data.

**Tech Stack:** Existing Next.js 16.3.8+, React 19.3+, Tailwind 3, next-themes, lucide, FastAPI, Pydantic v2, SQLModel, Alembic, psycopg. Add pinned stable `@supabase/supabase-js`, `@supabase/ssr`, `PyJWT[crypto]`, pytest and pytest-cov; resolve and record exact compatible versions at installation. Reuse Playwright for browser and pure TypeScript API tests; no new UI framework or test runner.

**Spec:** [Approved design](../specs/2026-10-11-staract-network-design.md), approved 2026-10-11. [Baseline audit](../../audits/2026-10-11-baseline.md).

## Global Constraints

- All business categories in Meerut; city stays Meerut; preserve existing paper-category keys.
- Keep Supabase Postgres and use Supabase Auth. Phone is contact information, never ownership or admin authority.
- Commission is calculated only from transport fare; never from trade value.
- Preserve environment files, data and migration history; no fake production seeds.
- Public listings require team verification. Account confirmation alone never produces a verified-business badge.
- Palette: `#071629`, `#1f2933`, `#6b7280`, `#d1d5db`, `#eaf4ff`, `#f7f7f2`; additions `#ffffff`, `#2563eb`.
- Light mode remains default; all screens support dark mode, reduced motion, keyboard use and WCAG AA text contrast.
- Lists: default 20, maximum 100; use SQL ownership/filter predicates and bounded related queries.
- No payments, GST verification APIs, paid phone SMS, multiple cities, live GPS, Redis/Celery or new component framework.
- Use `codex/staract-network-rebuild`; commit and push every completed task. Keep both Vercel deployment guards disabled.
- Read applicable AGENTS and current Next/Supabase/FastAPI docs before affected code; use context7 for current API guidance.
- TDD applies to behavioral/security changes. Low-impact deletions/styles use existing behavior checks and visual inspection.
- Every migration creating an application table enables RLS and revokes direct Data API grants from `anon`/`authenticated` when those Supabase roles exist. Never alter provider-owned auth tables.

## Review Focus

1. Concurrent refresh in multiple tabs must not silently overwrite a valid session or leak another user's cookies (Task 5).
2. Legacy records with absent owners or duplicate bookings must remain preserved and require explicit team reconciliation (Tasks 3, 14).
3. Verification revoked between discovery and order/job creation must deny the new action without hiding existing participant history (Tasks 6, 11, 12).
4. A business with no coordinates, long names, empty lists or unexpected legacy categories must render useful safe text and no fabricated distance (Tasks 6, 8).
5. A provider/import outage or process restart must surface a recoverable status rather than fake success or an endless spinner (Tasks 5, 9, 14).

## Execution contract and file boundaries

Implement sequentially: Tasks 1-2 cleanup, 3-6 identity/security, 7-8 design/network, 9-10 marketplace, 11-13 orders/delivery/workspaces, 14-16 operations/release. These share owned entities and session contracts; do not run schema/auth implementations independently.

Backend retains `models.py`, `schemas.py`, `api/serializers.py` and existing routers. Add focused services `identity.py`, `authorization.py`, `categories.py`, `marketplace.py`, `inquiries.py`, `orders.py`, `logistics.py`, `admission.py` and `imports.py` as each behavior needs them. Add routers `marketplace.py`, `inquiries.py`, `workspace.py`; keep `main.py` for wiring. Avoid repository wrappers.

Frontend route files compose `components/features/{auth,business,marketplace,inquiries,orders,logistics,workspace,admin}/`. Shared session/gateway utilities live in `lib/auth/` and `lib/server/`; browser requests use `lib/api.ts`. Keep existing UI/layout components and marketing organization.

Backend tests live in `backend/tests/`; frontend pure/helper tests in `frontend/tests/` use a separate `playwright.unit.config.ts` with no browser. UI journeys remain `frontend/e2e/`. Fixtures create records/accounts programmatically in disposable stores; no committed sample JSON, credentials, screenshots or test business files.

Common fixture contract from Task 1: `client: TestClient`, `db: Session`, `user_a/user_b/user_c: UUID`, `admin_headers: dict[str,str]`; add `as_user(user_id: UUID) -> ContextManager[TestClient]` in Task4 using scoped dependency overrides that restore on exit. Factory fixtures: `business(owner, verified=False, type='both', **fields)`, `post(owner, business, kind='demand', **fields)`, `order(buyer, supplier, status='confirmed')`, `partner(owner, verified=True)`, `booking(order, partner, status='requested')`. Add factories when their model exists; `as_user` overrides only FastAPI's identity dependency inside tests. Production has no test-auth environment mode.

Paged API contract is `{items: T[], total: number, page: number, page_size: number}` with one-based page. Define matching TypeScript DTOs in `frontend/src/lib/api.ts` in the owning endpoint task; `OwnedBusiness` includes private owner-editable fields, `PublicBusiness` excludes them, and `BrowserSession` includes only user ID/email and CSRF token, never access/refresh credentials. New backend writes reject authority fields instead of silently trusting them. Private outsider reads return404; missing identity401; invalid transitions409; validation422.

Commands below run from `backend/` for pytest/Alembic and `frontend/` for npm/Playwright. Commit/push commands run from repo root. Every task ends with green owned tests, `git diff --check`, explicit staging, a descriptive commit and `git push`; never commit secrets/generated artifacts. Do not claim a RED check based merely on collection/import errors: use the old public behavior or a meaningful missing-contract assertion.

## Task 1: Isolate tests and make database cleanup explicit

**Files:** Create `backend/tests/conftest.py`, `backend/tests/test_database_safety.py`, `backend/requirements-dev.txt`, `frontend/e2e/fixtures.ts`, `frontend/scripts/e2e-local.cjs`; modify `backend/scripts/purge_db.py`, `backend/app/core/config.py`, `backend/app/core/db.py`, `frontend/e2e/flow.spec.ts`, `frontend/playwright.config.ts`, `frontend/package.json`, `.gitignore`, `frontend/.gitignore`.

**Interfaces:** `validate_cleanup_target(url: str, allow_remote: bool=False) -> str`; cleanup CLI requires `--database-url`, defaults to dry-run, requires `--execute` and exact database-name confirmation; no `.env` fallback. `npm run test:e2e:local` starts isolated services with explicit URLs and temporary output paths, then cleans up in `finally`.

- [ ] **1 RED:** Add `test_cleanup_requires_explicit_target` (missing URL refuses without connecting), `test_cleanup_refuses_remote_without_opt_in`, `test_cleanup_process_url_never_reads_dotenv`, `test_cleanup_deletes_all_app_rows_preserves_alembic_version`, and `test_pooler_prepared_statements_disabled`. Assert a spy connector is untouched on refusal. E2E fixture refuses non-loopback targets and cannot fallback to the local real admin secret.
- [ ] **2 Verify RED:** `python -m pytest tests/test_database_safety.py -q`; existing implicit cleanup behavior must fail the target-selection assertions.
- [ ] **3 Implement:** Explicit SQLAlchemy cleanup with metadata dependency order, all app tables and one transaction; redact URLs. Tests set a throwaway DB before importing settings and override sessions. Runner creates a unique temp SQLite path/admin token, verifies API target marker in test-only harness metadata and independently binds browser/API URLs. Ignore `.env*` except `.env.example`, screenshots and logs. Never run a destructive remote command during this task.
- [ ] **4 Verify GREEN:** Run the safety tests and the existing E2E via the isolated runner; confirm temporary rows/files/processes are removed and production is untouched.
- [ ] **5 Commit/push:** `test: isolate database workflows and make cleanup explicit`.

## Task 2: Remove proven waste and consolidate current documentation

**Files:** Modify `backend/app/services/embeddings.py`, `backend/app/core/config.py`, `backend/app/core/db.py`, `backend/requirements.txt`, `backend/alembic/env.py`, `frontend/src/components/ui/card.tsx`, `frontend/src/components/ui/index.ts`, `frontend/src/app/globals.css`, `frontend/package-lock.json`, `README.md`, `AGENTS.md`, `docs/TECH.md`, `opencode.json`; retire `CONTEXT.md`, `PENDING.md` after moving retained decisions.

**Interfaces:** Alembic and API share `_database_url()` plus `_engine_kwargs(url)` connection settings; no new public API.

- [ ] **1 Inspect:** Re-run `rg` consumers for `embed_batch`, `SectionHeading`, unused hero animation classes, Firebase settings and pgvector. Preserve anything with a real consumer; record the final deletion list in the baseline audit.
- [ ] **2 RED where behavioral:** Add `test_alembic_transaction_pooler_options` to `tests/test_database_safety.py`, proving migration connections disable prepared statements; run it and observe the current discrepancy.
- [ ] **3 Implement:** Delete confirmed unused exports/styles/settings and the unused pgvector package/startup extension attempt. Keep existing Alembic history and phone auth until Task 15. Update only `source-map-js` to a verified patched compatible release through npm's lockfile workflow, without a broad major upgrade. Fill TECH with current behavior and mark future work clearly; move valid historical decisions before deleting stale journals. Correct Windows filesystem MCP setup without installing extra servers.
- [ ] **4 Verify:** Run safety tests, backend compile, frontend typecheck/lint/build and isolated existing E2E; `npm audit --omit=dev` must no longer report the baseline source-map-js advisory. Restart dev servers after dependency changes; restore only generated next-env changes caused by our checks.
- [ ] **5 Commit/push:** `refactor: remove unused code and consolidate architecture guidance`.

## Task 3: Add ownership and safe legacy migration

**Files:** Modify `backend/app/models.py`, `backend/app/core/db.py`, `backend/alembic/env.py`, `frontend/scripts/e2e-local.cjs`; generate `backend/alembic/versions/c1011a000001_ownership.py` with `alembic revision --rev-id c1011a000001 -m ownership`; create `backend/tests/test_migrations.py`, `backend/scripts/check_migration_target.py`.

**Interfaces:** Nullable indexed `owner_id: UUID` on Business, RFQ and TransportPartner. Business adds `locality`, `city='Meerut'`, `publish_contact=False`; TransportPartner adds `available=True`. Preserve Business.type (`supplier`, `buyer`, add `both`) and legacy contact fields. Add Order `needs_review=False`; Booking gains `requester_id: UUID|None`, `needs_review`, action timestamps and actor UUIDs. Create AdminAudit (`action`, `entity_type`, `entity_id`, `actor_label`, `reason`, `created_at`) for Task6 owner assignment and later overrides. Ownership references Supabase UUIDs without a cross-schema auth.users FK, allowing disposable tests.

- [ ] **1 RED:** Add `test_upgrade_preserves_legacy_rows_and_null_owners`, `test_fresh_upgrade_has_owner_indexes`, `test_no_phone_owner_backfill`, `test_legacy_bookings_require_review`, `test_migration_target_requires_explicit_database`. Assert original IDs/contact/order states survive. Tests create old rows programmatically at the baseline revision.
- [ ] **2 Verify RED:** `python -m pytest tests/test_migrations.py -q`; schema-contract assertions fail before the migration.
- [ ] **3 Implement:** Additive migration only. Old booking state `booked` becomes `legacy_booked` with `needs_review=True`; existing order status is preserved and flagged for review, avoiding a fabricated pickup. New booking requests use new lifecycle later. No automatic owner inference. Enable RLS and revoke direct `anon`/`authenticated` grants on app tables when those Supabase roles exist; FastAPI uses its privileged server connection. Remove production lifespan schema mutation; Alembic initializes schema explicitly, pytest creates its isolated tables through fixtures, and isolated runner upgrades its temporary target before startup. Check selected target and backup availability before any hosted upgrade; perform this task only on disposable DBs.
- [ ] **4 Verify GREEN:** Run fresh and baseline upgrade tests on disposable PostgreSQL as well as SQLite; inspect migration SQL and RLS/grants. If PostgreSQL/Docker is unavailable, record the unverified gate and continue independent work; never substitute the live database.
- [ ] **5 Commit/push:** `feat: add explicit ownership with safe legacy migration`.

## Task 4: Verify managed identity in FastAPI

**Files:** Create `backend/app/services/identity.py`, `backend/tests/test_identity.py`; modify `backend/app/api/deps.py`, `backend/app/api/routers/auth.py`, `backend/app/core/config.py`, `backend/.env.example`, `backend/requirements.txt`.

**Interfaces:** `Principal(user_id: UUID, session_id: UUID|None)`; `verify_access_token(token: str) -> Principal`; `require_user(Authorization: str|None) -> Principal`; `GET /api/auth/me -> {user_id}`. Settings: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, audience `authenticated`, explicit signing-algorithm allowlist (`ES256`, `RS256` by default). Infer issuer/JWKS URL only from configured project origin, never token claims. Legacy HS256 projects use remote Auth validation, not a browser-exposed signing secret.

Minimal cryptographic RED shape (fixture `tokens` signs local test keys and stubs only key transport):

```python
def test_wrong_issuer_is_rejected(tokens):
    token = tokens.issue(issuer="https://wrong.invalid/auth/v1")
    with pytest.raises(HTTPException) as error:
        verify_access_token(token)
    assert error.value.status_code == 401
```

- [ ] **1 RED:** Locally sign fixture JWTs and add tests for valid subject, expired/wrong issuer/wrong audience/unknown kid/disallowed algorithm/malformed UUID/missing bearer. Assert `user_metadata` owner/admin claims do not affect Principal. Stub only JWKS transport; verify real cryptography.
- [ ] **2 Verify RED:** `python -m pytest tests/test_identity.py -q`; new validation assertions fail until dependency exists.
- [ ] **3 Implement:** Pinned PyJWT crypto, bounded five-minute JWKS cache, one forced refresh for unknown kid, five-second network timeout, fail closed on unresolved signing keys. An unexpired JWT can remain valid until expiry after provider logout; document this and do not promise instant stolen-token revocation. Existing admin dependency remains separate.
- [ ] **4 Verify GREEN:** Identity tests pass offline, including key rotation and provider timeout yielding controlled 401/503 without token logs. Confirm missing configuration produces a useful configuration error rather than demo login.
- [ ] **5 Commit/push:** `feat: validate Supabase identities at the API boundary`.

## Task 5: Server-managed browser auth and API gateway

**Files:** Create `frontend/src/lib/auth/server.ts`, `frontend/src/lib/auth/csrf.ts`, `frontend/src/lib/server/gateway.ts`, `frontend/src/app/auth/[action]/route.ts`, `frontend/src/app/auth/callback/route.ts`, `frontend/src/app/api/backend/[...path]/route.ts`, `frontend/src/app/api/session/route.ts`, `frontend/src/app/api/admin/session/route.ts`, `frontend/tests/auth.spec.ts`, `frontend/tests/gateway.spec.ts`, `frontend/playwright.unit.config.ts`, `frontend/.env.example`; modify `frontend/package.json`, lockfile, `frontend/src/lib/api.ts`.

**Interfaces:** `createAuthClient(request: NextRequest, response: NextResponse): SupabaseClient` is request-local, server-only, `createServerClient` with HTTP-only chunked cookies, PKCE, no browser auto-refresh. `safeReturnPath(value: string|null): string` defaults `/workspace`. `guardMutation(request: Request): void` validates configured Origin and matching random CSRF cookie/header. `forwardApi(request: NextRequest, path: string[]): Promise<NextResponse>` forwards only route/method registry entries to server-only `API_URL`, strips inbound authority headers and supplies server-verified bearer/admin credentials.

- [ ] **1 RED:** Tests assert no session tokens in browser JSON/localStorage, HTTP-only/Lax/Secure cookie flags, rejection of `//evil.example`/encoded external returns, cross-origin and missing CSRF mutations, blocked arbitrary gateway URLs/admin-header spoofing and `private, no-store` responses. Exercise two distinct request-local clients to ensure no shared session. Add concurrent-refresh integration scenario to Task 16's managed-auth journey.
- [ ] **2 Verify RED:** `npx playwright test -c playwright.unit.config.ts tests/auth.spec.ts tests/gateway.spec.ts`; fail against absent security helpers/contracts, then against insecure behavior where applicable.
- [ ] **3 Implement:** Auth actions `sign-in`, `sign-up`, `google`, `reset-request`, `reset-confirm`, `sign-out`, `refresh`; POST for mutations and server PKCE callback. Apply Supabase setAll cookie/cache headers. Server validates user with provider authority before privileged gateway use; refresh occurs only in writable handlers, never server-component rendering. All browser backend requests use same-origin gateway. Admin login validates supplied token against backend then stores it in an HTTP-only session cookie; never auto-grants admin based on account claims. Limit auth JSON bodies to 16 KiB, API JSON to 64 KiB, use 15s upstream timeout; allow multipart import up to Task 14's 5 MiB limit. Preserve non-JSON downloads, upstream errors and Retry-After safely.
- [ ] **4 Verify GREEN:** Helper tests, typecheck/lint/build; Supabase provider-failure, replay/missing verifier, sign-out and redirect tests pass. Recovery errors display retry/sign-in choices. Inspect logs and browser responses for credentials. No global Supabase client singleton.
- [ ] **5 Commit/push:** `feat: add server-managed auth and an allowlisted API gateway`.

## Task 6: Owner-scoped businesses, categories and legacy endpoint controls

**Files:** Create `backend/app/services/authorization.py`, `backend/app/services/categories.py`, `backend/app/api/routers/workspace.py`, `backend/tests/test_businesses.py`, `backend/tests/test_legacy_authorization.py`, `frontend/tests/utils.spec.ts`; modify existing business/RFQ/order/transport routers, serializers, schemas, main, phone service and frontend category utilities.

**Interfaces:** `require_owned_business(session: Session, id: int, principal: Principal) -> Business`; `require_order_participant(session, order, principal) -> Literal['buyer','supplier']`; `GET /api/categories -> [{key,label}]`; paged `GET /api/businesses`, verified-only `GET /api/businesses/{id}`, authenticated POST/PATCH, `/api/workspace/businesses`, `/api/workspace/vehicles`. Public DTO excludes GST/private address/owner UUID. Owner DTO retains submitted details. Admin owner assignment is `POST /api/admin/{businesses|transport-partners}/{id}/owner {owner_id,reason}` with audit record.

- [ ] **1 RED:** Assert anonymous writes return 401; user B gets 404 for A's private entities; submitted owner/verification fields cannot assign authority; buyer registration is unverified; by-phone route returns 410; revoked matches disappear. Anonymous orders/bookings/read-all/status routes must deny access. Test buyer/seller capability, page size 101 rejected, absent coordinates show null, legacy `__proto__` renders safe text.
- [ ] **2 Verify RED:** `python -m pytest tests/test_businesses.py tests/test_legacy_authorization.py -q`; baseline authorization gaps fail as intended (BASE-01 to BASE-05, BASE-08, BASE-09, BASE-12).
- [ ] **3 Implement:** Derive owner UUID and RFQ buyer business from current identity; SQL owner predicates. Material identity fields (name, phone, address/locality, GST, category) reset verification; offerings edits do not. Contact phone normalizes Indian +91/10 digits and requires valid mobile prefix; name 2-160, descriptions 0-2000, locality 2-120, address max500, GST max15, latitude -90..90/longitude -180..180 paired. Registry preserves paper keys and adds approved broad categories; use safe fallback labels for legacy reads. Public listings expose contact only with owner consent. Temporarily enforce safe ownership on legacy order/booking routes until full replacement Tasks 11-12; generic status becomes admin-only with required reason. Revocation blocks new public discovery/actions, not existing participant history.
- [ ] **4 Verify GREEN:** All owner/legacy tests; compile and frontend label helper test via unit Playwright. Confirm no backend ownership lookup by phone remains outside admin import idempotency.
- [ ] **5 Commit/push:** `fix: enforce owned entities and verified public business access`.

## Task 7: Design system, navigation and original homepage

**Files:** Modify `frontend/tailwind.config.ts`, `frontend/src/app/globals.css`, `frontend/src/app/layout.tsx`, `frontend/src/app/page.tsx`, shared UI/layout components and `components/marketing/hero.tsx`, `sections.tsx`; create `frontend/src/components/marketing/network-illustration.tsx`, `frontend/src/app/error.tsx`, `not-found.tsx`, `loading.tsx`, `frontend/e2e/design.spec.ts`.

**Interfaces:** Semantic CSS tokens for canvas/surface/ink/muted/border/primary/focus mapped to the approved palette; shared existing component props remain compatible. Header account state consumes `/api/session`, not decoded browser JWTs.

- [ ] **1 RED:** Browser assertions for header names Network/Marketplace/Logistics/How it works, hero `Local connections. Real momentum.`, keyboard drawer Escape/focus return, 44px target sizing and no horizontal overflow at 390px. Add empty/error/reduced-motion checks.
- [ ] **2 Verify RED:** `npx playwright test e2e/design.spec.ts --project=desktop-light` against isolated services; old copy/navigation fails.
- [ ] **3 Implement:** Inter via existing next/font variable, 1280px content width, 8px rhythm, 16-24px radii, responsive hero 40-48px mobile/56-88px desktop. Original abstract business/delivery SVG, no external private reference uploads or fake counts. Glass header/hero with opaque fallback; solid forms/tables. True dark tokens, visible blue focus, semantic state colors, CSS reduced-motion treatment. Navigation destinations land on existing adapters until their tasks complete.
- [ ] **4 Verify GREEN:** Run design suite light/dark/mobile; inspect actual screenshots outside Git for layout, font, contrast, drawer stacking and backdrop fallbacks; typecheck/lint/build. Do not add implementation-mirroring style unit tests.
- [ ] **5 Commit/push:** `feat: introduce StarAct's navy and ice design system`.

## Task 8: Managed onboarding and verified network UI

**Files:** Create `frontend/src/app/sign-in/page.tsx`, `frontend/src/app/reset-password/page.tsx`, `frontend/src/app/businesses/[id]/page.tsx`, feature components `auth/auth-form.tsx`, `business/business-form.tsx`, `business/business-card.tsx`, `business/network-list.tsx`; modify register/directory pages, api client and layout navigation; create `frontend/e2e/onboarding.spec.ts`.

**Interfaces:** Forms POST same-origin auth handlers, then owned business/vehicle endpoints; query/locality/category/page persist in URL. Public profile consumes only public DTO, setup uses owner DTO. `AuthForm(mode: 'sign-in'|'sign-up'|'reset')` and `BusinessForm(initial?: OwnedBusiness)`.

- [ ] **1 RED:** Browser tests cover unconfirmed email explanation, sign-in errors, visible Google choice, owner setup pending status, buy/sell/both choice, category/locality URL restoration, omitted contact consent and missing coordinates. Long names and unexpected legacy categories render without overflow. Cross-user profile edit controls absent and server still denies forged requests.
- [ ] **2 Verify RED:** Run onboarding suite on isolated real Auth for integration; pure form/response-error cases may use controlled network responses, clearly distinguished from live auth coverage.
- [ ] **3 Implement:** Sign-in-aware registration wizard: account -> business/transport choice -> details -> pending review. Network uses server pagination and verified public profiles; no client whole-table scans. Explain GST as submitted identifier, no verification claim. State-specific empty/loading/error and retry actions. Missing provider configuration gets a visible unavailable/retry message, never simulated success.
- [ ] **4 Verify GREEN:** Onboarding journeys in all three browser projects, manually inspect light/dark screens, rerun static checks. Hosted Google consent is marked external/manual if unavailable; do not claim it passed from stubs.
- [ ] **5 Commit/push:** `feat: add managed onboarding and the Meerut business network`.

## Task 9: Supply/demand posts and bounded matching

**Files:** Generate `backend/alembic/versions/c1011a000002_marketplace.py`; modify models/schemas/tasks/RFQ router/main; create services `marketplace.py`, `admission.py`, router `marketplace.py`, tests `test_marketplace.py`; create frontend marketplace list/detail pages and feature `marketplace/post-form.tsx`, `post-card.tsx`, `post-list.tsx`; modify RFQ adapter pages/api client; create `frontend/e2e/marketplace.spec.ts`.

**Interfaces:** Keep class/table RFQ; add `kind`, `business_id`, `title`, `visibility='private'`, `locality`, `unit`, optional `indicative_price: Decimal`, `availability`, `post_state='open'`, `matching_error`. Legacy status remains matching-only. `GET/POST /api/posts`, `GET/PATCH /api/posts/{id}`, `GET /api/workspace/posts`; owner-only matches. Create AdmissionWindow (`user_id`, `action`, `window_start`, `count`) with a unique user/action/window key. `consume_quota(session, user_id: UUID, action: str, limit: int, window_seconds: int) -> None` uses atomic DB counters, not per-process memory.

- [ ] **1 RED:** Test verified owner public supply/demand visibility, private legacy demands, rejected unknown category, only owner edits, closed/revoked posts omitted, owner-only matches, deterministic category matching, quota exhaustion 429 and matching failure status. Test retry cannot enqueue duplicate concurrent matching work (BASE-10).
- [ ] **2 Verify RED:** `python -m pytest tests/test_marketplace.py -q`; run frontend empty/filter/post-create assertions before replacing RFQ UI.
- [ ] **3 Implement:** Additive migration maps existing RFQs to private demand and no inferred owner. Post title 5-160, description10-2000, quantity1-120, unit1-40, availability0-160; nonnegative two-decimal price. Quotas: 20 new posts/user/hour, 10 rematches/user/hour; transactionally reserve work. Category-prefilter before ranking, cap candidates200 and return top10. Local embedding default; external provider optional. Failure/retry recorded, max one automatic retry; user can retry within quota. Public posts require verified business; unverified owners may save private drafts but cannot publish/match. API/UI support supply/demand tabs, filters, closing/reopening and demand match results; ensure empty board is useful.
- [ ] **4 Verify GREEN:** Backend tests, disposable migration upgrade, marketplace UI light/dark/mobile; no artificial test rows retained afterward. Matching authorization/quotas pass across two independent connections.
- [ ] **5 Commit/push:** `feat: add owned supply and demand with bounded matching`.

## Task 10: Private inquiries and negotiation history

**Files:** Create backend service/router `inquiries.py`, tests `test_inquiries.py`; modify models/schemas/serializers/main; generate `backend/alembic/versions/c1011a000003_inquiries.py`; create frontend `components/features/inquiries/thread-list.tsx`, `thread-view.tsx`, `message-form.tsx`; modify marketplace detail/api client; create `frontend/e2e/inquiries.spec.ts`.

**Interfaces:** Inquiry holds post_id and two distinct business participant IDs, unique per post/business pair; Message holds inquiry_id, author business/owner UUID, body, optional proposed amount/quantity and created_at. `POST /api/inquiries {post_id,business_id}`, paged GET collection/detail/messages, `POST /api/inquiries/{id}/messages`. Service `require_thread_participant(session, inquiry, principal) -> Business` derives authorship.

- [ ] **1 RED:** Assert outsider read/write 404, self-inquiry rejected, forged author ignored/rejected, duplicate start returns existing thread, message order/pagination stable, proposals have decimal precision, revoked businesses retain existing history but cannot start new threads. Assert attachments and blank/>4000-character messages denied.
- [ ] **2 Verify RED:** `python -m pytest tests/test_inquiries.py -q`; UI send/history tests fail until endpoints exist.
- [ ] **3 Implement:** Text thread with max message4000, optional amount Numeric(14,2), quantity max120. Quotas: 30 new inquiries/user/hour and 60 messages/user/minute using Task9 admission. Use manual refresh/paginated history, sending/error states, proposal presentation and pending activity counts; no socket or upload subsystem.
- [ ] **4 Verify GREEN:** Backend two-user/outsider tests plus inquiry browser suite. Reload confirms persisted private history; parallel duplicate starts produce one thread.
- [ ] **5 Commit/push:** `feat: add participant-only business negotiation threads`.

## Task 11: Authorized trade confirmation and order lifecycle

**Files:** Create `backend/app/services/orders.py`, `backend/tests/test_orders.py`; modify order router/models/schemas/serializers; generate `backend/alembic/versions/c1011a000004_order_integrity.py`; create frontend `/orders/[id]/page.tsx`, features `orders/order-timeline.tsx`, `order-actions.tsx`; adapt old nested RFQ order route; create `frontend/e2e/orders.spec.ts`.

**Interfaces:** `create_demand_order(session, principal, demand_id: int, supplier_id: int) -> Order`; `create_supply_order(session, principal, supply_id: int, buyer_business_id: int, quantity: str) -> Order` creates private demand+order atomically. `transition_order(session, principal, order_id: int, action: Literal['accept','decline','cancel']) -> Order`; `POST /api/orders/from-supply`; paged participant order reads. Store optional source_supply_id and agreed amount/quantity without charging trade value.

- [ ] **1 RED:** Test buyer ownership, distinct verified seller capability, self-order denial, revoked supplier after preview, one active order per demand across concurrent requests, declined/cancelled reopening, outsider read/write denial and admin override reason/audit. Assert supplier cannot cancel as buyer and buyer cannot accept as supplier. Existing buyer-supplier history remains readable after revocation.
- [ ] **2 Verify RED:** `python -m pytest tests/test_orders.py -q`; test actual PostgreSQL two-connection interleaving when available.
- [ ] **3 Implement:** Explicit participant checks and conditional state transitions; partial unique active demand-order index. Existing duplicate active orders abort integrity migration with IDs to reconcile, never silently delete. Remove supplier direct delivered action: transport delivery owns fulfillment, and admin exception uses audited override. Buyer cancellation before pickup transactionally cancels active pre-pickup booking; supplier decline is only before any transporter accepts. Preserve timestamp history. Legacy unmapped orders are admin-only until owner assignment/review. UI timeline uses server-permitted actions and clear 409 refresh/retry.
- [ ] **4 Verify GREEN:** Order tests, integrity migration rehearsal and browser acceptance/decline/cancel including old URL compatibility. Confirm generic status cannot bypass these roles (BASE-01, BASE-02, BASE-04).
- [ ] **5 Commit/push:** `feat: enforce participant order lifecycle and atomic trade confirmation`.

## Task 12: Fare quotes and transporter job lifecycle

**Files:** Create `backend/app/services/logistics.py`, `backend/tests/test_logistics.py`; modify fares/models/schemas/transport router/serializers; generate `backend/alembic/versions/c1011a000005_logistics.py`; create frontend `/logistics/page.tsx`, features `logistics/fleet-list.tsx`, `booking-form.tsx`, `job-actions.tsx`; modify transport page/order page/api client; create `frontend/e2e/logistics.spec.ts`.

**Interfaces:** `quote_fare(distance: Decimal, rate: Decimal, commission_rate: Decimal) -> FareQuote`; `POST /api/bookings/quote`, `POST /api/bookings`, and assigned transporter `/{id}/{accept|decline|pickup|deliver}`, requester `/{id}/cancel`; `GET /api/workspace/jobs`. Money Numeric(14,2), distance Numeric(8,2), commission rate bounded0..1. Server recomputes quote at booking creation; quote response labels estimate and exposes commission_rate.

Minimal fare RED shape:

```python
def test_commission_applies_only_to_transport():
    quote = quote_fare(Decimal("2.50"), Decimal("22"), Decimal("0.10"))
    assert quote.fare == Decimal("55.00")
    assert quote.commission == Decimal("5.50")
```

- [ ] **1 RED:** Assert tempo2.50km x22 =55.00 fare and5.50 commission at0.10; half-paise ROUND_HALF_UP; no trade value parameter; distance0/501/nonfinite denied. Anonymous/outsider booking401/404, unavailable/unverified vehicle denied, concurrent active bookings one winner, legal requested->accepted->picked_up->delivered and forbidden actor/state checks. Revocation after request blocks acceptance/pickup until team review, but already picked-up deliveries may finish. Decline/cancel allows rebooking.
- [ ] **2 Verify RED:** `python -m pytest tests/test_logistics.py -q`; race test uses actual Postgres connections, not sequential mocks (BASE-03, BASE-11).
- [ ] **3 Implement:** Preserve fare registry; round fare then commission independently to two decimals. Partial unique index active states requested/accepted/picked_up/legacy_booked. Refuse unresolved legacy duplicates. Reserve booking/transition order transactionally; only pickup marks in_transit and transporter delivery marks both delivered with actor/time. Only order businesses and assigned vehicle owner see precise addresses. Business profile public contact opt-in does not authorize job access. Public fleet uses safe fields; UI clearly states estimate/manual distance and server rate, no hardcoded commission.
- [ ] **4 Verify GREEN:** Backend tests, fresh/legacy migration plus fleet/request/job UI in all browser projects. Retried completed delivery returns conflict without duplicate money/activity.
- [ ] **5 Commit/push:** `feat: connect verified transporters to local delivery jobs`.

## Task 13: Unified owner workspaces and route compatibility

**Files:** Modify backend workspace router/serializers; create `backend/tests/test_workspaces.py`, frontend `/workspace/page.tsx`, features `workspace/workspace-shell.tsx`, `overview.tsx`, `businesses-panel.tsx`, `posts-panel.tsx`, `inquiries-panel.tsx`, `orders-panel.tsx`; modify transport/supplier pages and api client; create `frontend/e2e/workspaces.spec.ts`.

**Interfaces:** `/api/workspace/overview -> own business/post/thread/order/job counts`; paged panels reuse previous endpoints. URL tab values `overview|businesses|posts|inquiries|orders`; transport jobs filter `requested|active|history` and vehicles selection. `/supplier` redirects `/workspace?tab=orders`; legacy RFQ adapters preserve authorized deep links.

- [ ] **1 RED:** Assert user A's counts/lists omit B, buy+sell orders correctly separated, refresh reflects persisted changes, sign-out removes access, unverified setup remains usable, tab/filter survives reload and empty accounts have next actions. Verify unrelated job addresses never appear in workspace payloads.
- [ ] **2 Verify RED:** `python -m pytest tests/test_workspaces.py -q`; browser workspace suite proves old refresh behavior missing.
- [ ] **3 Implement:** SQL owner/participant filters, server counts and batched serializer loading; no full-table scans. Cohesive panels for edit/post/thread/order/job flows, refresh/error controls and pending verification. Mobile list layouts for business/driver use; responsive admin tables remain scrollable. Account can switch between multiple businesses/vehicles without changing identity.
- [ ] **4 Verify GREEN:** Tests, three browser projects, query-count assertion independent of page size for related loading, no unauthorized data in browser network response. Inspect all workspace themes.
- [ ] **5 Commit/push:** `feat: unify owned business and transporter workspaces`.

## Task 14: Background imports, verification and legacy reconciliation

**Files:** Create `backend/app/services/imports.py`, `backend/tests/test_imports.py`, `backend/tests/test_admin.py`; modify spreadsheet service/tasks/admin router/models/schemas; generate `backend/alembic/versions/c1011a000006_operations.py`; create frontend features `admin/import-panel.tsx`, `verification-panel.tsx`, `owner-assignment.tsx`, `legacy-review.tsx`; simplify admin page/api client; create `frontend/e2e/admin.spec.ts`.

**Interfaces:** `POST /api/admin/import -> 202 {job_id}`, `GET /api/admin/import/{id}` -> queued/running/succeeded/failed/interrupted plus counts/row errors; `run_import(job_id: int) -> None`. ImportJob stores bounded bytes until processed, removes raw bytes after processing. Reuse Task3 AdminAudit for action/entity/actor label/reason/time without admin secret. Legacy review endpoint assigns only allowed reconciled order/booking states and requires reason.

- [ ] **1 RED:** Assert nonadmin denied, 5MiB+ upload413, >2000 rows rejected, malformed workbook controlled error, repeated import idempotent, invalid row savepoint does not poison valid rows, verification/import cannot overwrite an existing owner, owner assignment requires explicit UUID+reason. Restart marks stale queued/running jobs interrupted with retry available. No duplicate job replay. Admin reconciliation preserves historical rows and records audit.
- [ ] **2 Verify RED:** `python -m pytest tests/test_imports.py tests/test_admin.py -q`; current synchronous/unbounded import fails these assertions.
- [ ] **3 Implement:** Read upload in bounded chunks, admin-only background job with fresh DB session and row savepoints. Bound normalized-phone+type/business-name idempotency for imports; phone is never an owner claim. Maximum one automatic retry; explicit team retry for interrupted imports. Imported entries remain owner-null until reviewed assignment. Verification schedules needed embeddings, does not expose unreconciled legacy history publicly. Server aggregates admin overview; token session gate from Task5 covers template/downloads and job polling. Render row errors and retry states in redesigned admin panels.
- [ ] **4 Verify GREEN:** Import/admin tests, background job restart simulation, template roundtrip and actual admin browser suite. Confirm upload bytes are removed and sensitive spreadsheet values do not enter logs/artifacts.
- [ ] **5 Commit/push:** `feat: add bounded background imports and audited administration`.

## Task 15: Retire custom phone auth and align docs/CI

**Files:** Remove `backend/app/services/sms.py`, `frontend/src/components/layout/phone-gate.tsx`; modify auth router/config/models/layout barrel/api client/env examples, `frontend/e2e/flow.spec.ts`, `.github/workflows/ci.yml`, `README.md`, `AGENTS.md`, `docs/PRD.md`, `TECH.md`, `DESIGN.md`, `ONBOARDING.md`; create `backend/tests/test_auth_cutover.py`.

**Interfaces:** Legacy OTP routes return410 with sign-in guidance or are removed with documented404; `X-Session-Token` grants no access. Preserve historic OTP/PhoneSession tables physically without reading them for authority; later removal is a separate data-retention decision. Only confirmed Supabase identity or separate admin authority authorizes protected actions.

- [ ] **1 RED:** Assert old OTP/demo routes cannot create usable sessions, forged legacy headers ignored, phone-match owner claims absent, no public phone claim endpoint, no secret/session values in client bundle. Existing authenticated routes continue working with JWT.
- [ ] **2 Verify RED:** `python -m pytest tests/test_auth_cutover.py -q`; run before deleting legacy code to demonstrate old routes still present.
- [ ] **3 Implement:** Remove OTP/session consumer code, SMS/Firebase/demo settings and sessionStorage helpers; preserve Alembic baseline history. Replace outdated tests with managed-auth fixtures, never production bypass. CI runs pytest plus disposable Postgres migration/concurrency jobs, frontend checks/unit tests and isolated Auth/browser journeys; use local Supabase runtime if available, discover CLI commands via `--help`, no hosted project secrets. Restrict artifact retention/access and keep secrets out of traces. Update all docs to shipped flows, configuration, owner migration, free-tier/SMTP limitations and no-deploy runbook.
- [ ] **4 Verify GREEN:** Backend suite, CI configuration review, compile/typecheck/lint/build, scan `rg` for active phone auth/browser bearer storage and stale paper-only UI copy. Baseline security tests all pass or point to exact replacement regression.
- [ ] **5 Commit/push:** `refactor: retire phone authority and document managed network flows`.

## Task 16: End-to-end release rehearsal and final review

**Files:** Create `frontend/e2e/managed-auth.spec.ts`, `frontend/e2e/network-flow.spec.ts`, `docs/audits/2026-10-11-release-verification.md`; modify test fixtures/runner, screenshot script and docs only where verification identifies real gaps.

**Interfaces:** Isolated runner supplies real local Supabase Auth URL/publishable key and throwaway application PostgreSQL DB. Integration accounts created through local Auth administration and removed afterward; no test credential bypass. Provider Google consent/configuration uses the existing selected project's authorized settings and remains an explicit external verification gate.

- [ ] **1 Verify prerequisites:** Inspect connected project/local env by safe reference, local runtime/Docker availability, JWT signing mode, callback allowlist, Google and SMTP readiness. No duplicate cloud project, provider mutation or live migration without an explicitly selected target and required backup. Missing credentials/config are requested through safe local setup, never pasted secrets in chat. Continue code/unit/local work independently, but do not label unavailable integrations as passed.
- [ ] **2 Execute managed auth:** Confirmed/unconfirmed sign-up, password sign-in/reset, PKCE callback/replay, expired access token refresh, two-tab simultaneous refresh, provider outage recovery and sign-out. Assert HTTP-only cookies/no-store and no browser token exposure. If live Google consent needs human interaction, record exact tested scope and remaining manual step.
- [ ] **3 Execute full network journey:** Account A/business -> team verification -> supply/demand -> account B/business inquiry/proposal -> order -> supplier acceptance -> account C/transporter request/accept/pickup/deliver. Exercise decline/cancel/rebook, multiple businesses per account, cross-user forbidden requests, verification revocation, empty lists and long content. Repeat light/dark/mobile with actual screenshots stored outside Git.
- [ ] **4 Execute release checks:** `python -m compileall -q app`; `python -m pytest tests -q`; disposable PostgreSQL fresh/baseline migrations and true concurrent request tests; `npm run typecheck`, `npm run lint`, `npm run build`, unit Playwright, `npm run test:e2e:local`, `npm audit --omit=dev`. Stop test services and clean only confirmed test stores. Correct failures through Superpowers systematic debugging/TDD; do not repeat whole suites without a new change or unresolved concern.
- [ ] **5 Review and handoff:** Run Codex Security diff scan and Ponytail review, plus an independent whole-branch code review using the execution method selected by the user. Resolve findings before claiming readiness. Record exact commands/results, provider limits and localhost URLs. Commit/push `test: verify StarAct network and localhost release readiness`, confirm clean Git and remote commit. Start local services against the explicitly selected safe development target for user inspection. Keep Vercel guards false and do not deploy.

## Coverage and completion ledger

| Approved spec area | Tasks |
|---|---|
| Read-first cleanup, existing architecture, data preservation | 1-3 |
| Managed auth, server cookies/gateway, identity ownership | 3-6, 15-16 |
| Meerut categories, business/vehicle onboarding, public verification | 6, 8, 12, 14 |
| Supply/demand, private RFQ compatibility and matching | 9 |
| Private negotiation and agreed trade details | 10-11 |
| Order acceptance/cancellation and transport-only commission | 11-12 |
| Transporter accept/pickup/delivery and booking uniqueness | 12 |
| Premium palette/type/layout/navigation and both themes | 7-8, 9-14, 16 |
| Owner workspaces, administrator imports and reconciliation | 13-14 |
| Docs, migrations, security, real tests, GitHub push, localhost | Every task; final gates15-16 |

Baseline findings map: BASE-01/02/04 ->6/11; BASE-03/11 ->6/12; BASE-05/08/09/12 ->6/9; BASE-06 ->4/5/15; BASE-10 ->9/10. No baseline issue is closed merely because a screen changed.

## Execution choice after plan review

Recommended **Native** execution through `superpowers:executing-plans`: the sixteen tasks share migrations, session handling and entity interfaces, so sequential implementation keeps the integration coherent and avoids repeated setup. Finish with an independent whole-branch reviewer. Alternatively **Subagent-driven** uses a fresh implementer/reviewer per task, with greater review independence and context cost. The user selects the method after reviewing this written plan.

Self-review completed: all twelve spec sections mapped; interfaces and model names checked; five review-focus conditions assigned tests; no unresolved implementation placeholders. No product implementation or external project provisioning has occurred during planning.

Documentation checked 2026-10-11: installed Next.js route-handlers/cookies/authentication guides; [Supabase advanced SSR guide](https://supabase.com/docs/guides/auth/server-side/advanced-guide), [JWT guide](https://supabase.com/docs/guides/auth/jwts), [auth-js source](https://github.com/supabase/supabase-js/tree/master/packages/core/auth-js), [Supabase changelog](https://supabase.com/changelog). Supabase's normal browser-client refresh guidance does not apply unchanged to this deliberately server-only client; test all cookie refresh flows. Keep Alembic as required by this repository instead of introducing a second Supabase schema-migration history.
