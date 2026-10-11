# StarAct architecture

The approved network rebuild is in progress. This document describes the running baseline and retained decisions; the approved spec and implementation plan under `docs/superpowers/` define the target behavior. All business categories in Meerut are now in scope.

## Runtime and boundaries

Next.js 16 App Router and React 19 render routes in `frontend/src/app`; shared UI, layout and marketing components live in their own folders. Tailwind 3 and next-themes support light/dark mode. FastAPI registers focused auth, business, RFQ, order, transport and admin routers; SQLModel is the schema source, Pydantic validates API payloads, and Alembic owns schema evolution.

Supabase Postgres uses psycopg3 via the transaction pooler. API and migration engines share URL normalization and `prepare_threshold=None`. Do not remove this option. Migration URLs bypass ConfigParser interpolation because passwords may contain percent escapes. The existing Alembic revision `a1b2c3d4e5f6` is preserved; never edit historical migration behavior to disguise a live schema change.

Existing tables are Business, RFQ, Match, Order, TransportPartner, Booking, OtpCode and PhoneSession. API startup never creates or alters tables. Apply explicit Alembic upgrades before starting services. Ownership revision `c1011a000001` adds nullable owner UUIDs, locality/contact consent, availability, legacy-review markers and AdminAudit. Old booking states are flagged for reconciliation without inventing pickup or owners. Application tables enable RLS and revoke Data API grants; FastAPI uses its privileged server connection. Never migrate hosted data without selecting its target and confirming backup availability.

## Current API behavior and cutover

The baseline has `/api/auth/*`, `/api/businesses`, `/api/rfq`, `/api/orders`, `/api/transport-partners`, `/api/bookings`, and `/api/admin/*`. Admin access requires a separate X-Admin-Token. Legacy backend phone-session routes remain only until the managed-auth retirement task. The browser gateway now blocks them, and the old phone-gated UI awaits replacement in the onboarding/workspace tasks. They are not the approved final authorization architecture. The baseline audit documents known authorization gaps scheduled for tasks4-6 and11-12. Do not expose this intermediate branch as production.

Supabase Auth is the selected managed provider. The Next implementation now uses request-local server clients and HTTP-only chunked PKCE cookies, a same-origin allowlisted gateway, backend JWT verification, and explicit owner UUIDs. FastAPI now independently verifies ES256/RS256 tokens against the configured issuer/audience and bounded five-minute JWKS cache. Legacy HS256 requires explicit opt-in and remote confirmed-user validation; no signing secret is needed. Editable user metadata never grants roles or ownership. Locally verified unexpired JWTs can remain valid until expiry after provider logout; instant stolen-token revocation is not claimed. Phone is contact data, never proof of ownership. Existing owner-null rows require audited team assignment.

Matching runs in FastAPI BackgroundTasks. Embeddings are JSON text, with local hashed 512-dimensional vectors by default or OpenAI embeddings when configured. No vector column or ANN index exists, so the unused pgvector dependency and startup extension attempt have been removed. Fare rules apply commission only to transport, never trade value.

## Safe verification

Install `backend/requirements-dev.txt`; run `python -m pytest tests -q` and `python -m compileall -q app` from backend. Frontend checks are typecheck, lint and build. `npm run test:e2e:local` owns an explicit temporary SQLite database, random test admin secret and isolated loopback services; test outputs stay in the OS temporary directory. Both frontend and API run markers must match. Cleanup removes the database only after its processes close. Direct E2E invocation requires explicit harness environment values and cannot read the real local admin secret.

`purge_db.py --database-url URL` is dry-run by default. Destruction requires `--execute --confirm EXACT_DATABASE_NAME`; remote targets additionally require `--allow-remote`. It does not read .env, preserves migration history, and deletes application rows in a transaction. Never use a hosted purge as a test cleanup step.

## Retained historical decisions and external work

- Keep the existing stack and no-seed policy. Business records come from registration or authorized field imports.
- Defer Redis/Celery until measured throughput requires durable workers; in-process jobs need explicit interrupted/retry states in the rebuild.
- Benchmark matching with real authorized requirements. Do not claim semantic accuracy from synthetic fixtures.
- Defer routing/geocoding and live GPS; use clearly labeled manually entered distance estimates.
- A future vector index needs a dimension decision: local vectors are512 dimensional; OpenAI defaults differ. Do not install an unused database extension.
- The old notes record a local admin-token rotation on2026-10-04. Hosted rotation/configuration was not verified and remains an operator task before a future deployment.
- Supabase Auth replaces the deferred paid-SMS integration. No Firebase credentials or reserved integration fields are required.
- Do not install dependencies while a development server is running; restart owned services after dependency changes. Never kill a process just because it holds a familiar port.
- Windows filesystem MCP scope is `D:/Projects/StarAct`; clients on other hosts must set their actual workspace path.
- Dark browser tests set next-themes localStorage because enableSystem is disabled. Light remains the default.

Root and frontend Vercel guards disable Git deployment. Push reviewed task commits to the feature branch; deployment needs explicit user permission.

## Browser session implementation

Configure server-only APP_ORIGIN, API_URL, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in frontend/.env.local. No browser Supabase client, service-role key or signing secret is required. Existing NEXT_PUBLIC_API_URL is no longer used. Requests pass through an explicit method/path registry at /api/backend, which strips browser authority headers and validates provider identity before adding a bearer token. Backend ownership checks remain mandatory.

Auth mutations require the configured Origin and a matching random CSRF cookie/header; the cookie is HTTP-only and its proof is returned by a no-store same-origin bootstrap. Credentials never appear in browser JSON or local/session storage. The admin token is validated against FastAPI before an HTTP-only cookie is issued. Admin authentication remains usable independently of Supabase outages. Browser fetches use native Web Locks to coordinate cookie refresh across tabs; real simultaneous refresh against local Auth is a release verification gate, not established by provider stubs. All auth handlers apply SSR cookie/cache headers, plus private/no-store.

`npm run test:unit` runs pure/helper and route-handler tests via Playwright without a browser. Its Node react-server condition resolves the server-only marker; this is not an auth bypass. Provider stubs validate boundary handling only. Real local Auth integration and Google consent remain release gates. npm package signatures were verified after adding exactly pinned supabase-js2.117.3, ssr0.12.7 and server-only0.0.1.
