# StarAct architecture

## Trust boundaries

Next.js 16 / React 19 / Tailwind 3 render public and private flows. FastAPI routers delegate to identity, authorization, matching, inquiries, orders, logistics and import services. SQLModel defines schema; Alembic alone evolves it. Startup never creates tables.

Psycopg3 transaction pooling retains prepare_threshold=None. Migration targets are explicit before dotenv; percent-escaped URLs bypass ConfigParser interpolation. Application tables enable RLS and revoke Data API grants; the privileged API connection always applies application authorization.

FastAPI verifies confirmed Supabase UUID identity through ES256/RS256 issuer/audience/expiry checks and bounded JWKS caching. Legacy HS256 requires explicit opt-in and remote confirmed-user validation. Editable metadata grants no permissions. Unexpired locally verified JWTs may remain valid after logout until expiry; instant stolen-token revocation is not claimed.

Next uses request-local clients, HTTP-only PKCE/session cookies and private/no-store responses. Mutations check Origin/CSRF. The method/path-allowlisted gateway strips browser authority and forwards server-derived identity. Native Web Locks coordinate cross-tab refresh. Independent team login validates its secret before issuing a server cookie. No frontend service-role key or bearer storage.

## Domain consistency

Nullable owner UUIDs preserve imported/legacy records without inference. Public DTOs exclude private fields; private actions check current owners. RFQ represents supply and demand. Inquiry/Message carry private negotiation. Orders snapshot terms. Partial unique indexes, locks, conditional updates and database quotas protect concurrent writes.

Matching considers at most 200 candidates and returns ten matches. Matching/import jobs expose leases, errors and bounded retries; in-process BackgroundTasks are interruptible. Related-row batching keeps order/job listing queries bounded as pages grow.

Finite, bounded entered distances produce Decimal fare estimates. Bookings snapshot fare, commission and four-decimal commission rate; unknown historical rates remain NULL. Assigned drivers record pickup/delivery; pre-pickup trade cancellation atomically retires active delivery requests. Commission never applies to trade value.

## Schema and legacy runbook

Preserve baseline a1b2c3d4e5f6. Additive revisions c1011a000001 through c1011a000006 add UUID ownership/audit/privacy, posts, inquiries, trade terms, logistics and imports. Historical OtpCode/PhoneSession tables remain, with no active authority.

1. Explicitly select the hosted target and obtain a restorable backup before any upgrade. Rehearse on an isolated copy with the same PostgreSQL major.
2. Inspect legacy active-order/booking conflicts. Unique-index migrations abort with conflicting IDs rather than deleting history. Reconcile under a reviewed operator plan before retrying; never invent actors, ownership or pickup.
3. Export the selected DATABASE_URL and run python -m alembic upgrade head from backend. Verify revision, RLS/grants and health. Startup never upgrades schema.
4. Use audited team owner assignment/reconciliation. Unknown legacy delivery may be retired by cancellation/decline. Restoring trade requires distinct verified owned businesses and no unresolved delivery.
5. Verify Auth redirects, confirmation, SMTP, hosted Google-disabled settings, security gates and deployment permission before release.

The purge script is dry-run by default and requires explicit --database-url. Execution requires --execute and --confirm EXACT_DATABASE_NAME; remote targets also require --allow-remote. It never selects .env, preserves migration history and deletes rows transactionally. Never purge hosted data for test cleanup.

## Verification

Pytest isolates SQLite and optional disposable local PostgreSQL selected through TEST_POSTGRES_URL. Coverage includes real concurrency and baseline/fresh migrations. The browser runner owns temporary data, random secrets, UUID markers and loopback processes. UUID-scoped Next output avoids shared-cache contamination; shutdown restores only generated source edits and removes its owned database. Generated caches remain. Never kill unrelated port owners.

CI runs compile/pytest with PostgreSQL, frontend unit/type/lint/build and isolated browsers without hosted secrets. Real Auth uses loopback E2E_AUTH_URL / E2E_AUTH_KEY and disables credential-bearing artifacts. Controlled fixtures establish UI/boundary behavior only. Public SMTP and externally disabling Google require operator configuration/verification. POST /auth/google returns410 after Origin/CSRF/body checks without provider traffic. Confirmation/recovery callbacks remain for email PKCE; UUID ownership is unchanged.

Supabase packages are exactly pinned with committed lockfile. Selector-parser is overridden to patched 7.1.6. On 2026-10-12 production npm audit is clean; seven development advisories trace to unpatched braces <=3.0.3. Review upstream remediation before deployment; do not blindly force unrelated framework/Tailwind changes. [braces advisory](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm), [selector-parser advisory](https://github.com/advisories/GHSA-rj75-hqrm-r3gf).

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
- The interface has one fixed charcoal theme. Browser projects cover desktop1440×900, tablet768×1024 and mobile390×844; fixed-theme cases separately exercise both OS preferences and stale storage. There is no theme dependency/provider/toggle.

Root and frontend Vercel guards disable Git deployment. Push reviewed task commits to the feature branch; deployment needs explicit user permission.
