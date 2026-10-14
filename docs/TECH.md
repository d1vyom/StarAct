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

## Local owner photos

Additive Alembic revision `c1014a000007` follows `c1011a000006`: RFQ gains a nullable current asset reference; PostPhotoAsset records immutable UUID/object key, dimensions/bytes, staged/active/cleanup/failed state, leases and retry dates. Existing posts remain photo-free. The asset table enables RLS and revokes direct anon/authenticated access.

`GET|POST|DELETE /api/posts/{id}/photo` is exposed only through the allowlisted same-origin gateway. POST accepts one multipart file. Mutations require `If-Match: "none"` or the quoted current asset UUID; missing/malformed/stale versions return 428/422/409. Admission checks confirmed UUID, current post and business ownership, demand order state and a persisted 20/account/hour quota before decoding. Upload activation rechecks authority and version after provider I/O, with no database locks held during HTTP. Private reads require ownership; public reads require the existing verified/open/public eligibility. Responses are private/no-store, nosniff and vary on Authorization. DTOs expose only a nullable same-origin photo descriptor, never object keys or Storage authority.

JPEG/PNG/WebP input is limited to 5 MiB and 20 million pixels; animations, corrupt images and MIME mismatches are rejected. Native request-body middleware limits multipart bytes before parsing. Pillow strips embedded metadata, applies orientation and encodes WebP once at quality 80, longest side 1600; output above 2 MiB is rejected. The backend alone accesses private `staract-post-photos` on the selected loopback provider; no hosted fallback, browser service key, public bucket or signed sharing URL exists. Bounded HTTP calls reject redirects, compressed/unexpected bodies and oversized reads.

Replacing preserves the previous cover until atomic activation. Losing uploads and detached assets enter persisted cleanup. Cleanup batches at most 20 assets, uses 60-second fenced claims, recovers staging after 15 minutes and retries failed deletes at most five times with backoff. Referenced assets are never deleted. Startup schedules a bounded background pass without migrating schema. An operator can select an explicit reviewed local `DATABASE_URL`, `SUPABASE_URL` and backend-only `SUPABASE_STORAGE_KEY`, then run `python -m scripts.photo_cleanup --limit 20` from backend; `--retry-failed` explicitly reopens failed cleanup. Do not log or commit these credentials.

For the configured retained preview, run from the repository root:

```powershell
pwsh -NoProfile -File scripts/prepare-local-photos.ps1 -CheckOnly
# One-time reviewed first enablement, after disposable integration tests:
pwsh -NoProfile -File scripts/prepare-local-photos.ps1 -Apply
# Build frontend before starting; do not install beside a running server.
pwsh -NoProfile -File scripts/start-local.ps1 -Restart -EnableSmtp -EnablePhotos
```

Preparation validates the exact local app/provider/container/process identities, privately copies config/signing/process state, and creates custom app/Auth dumps under ignored `.local/photo-backups/<id>`. It restores each dump into a disposable database, rehearses app migrations there and records SHA-256 plus restore success before retained changes. Supabase backup/restore uses its existing supabase_admin role and preserves original ownership/ACLs. Provider restart retains volumes and SMTP/Auth settings. Bucket setup uses the provider API and rechecks private/WebP/2MiB restrictions, then explicit Alembic upgrades the retained app database. Existing Storage objects block this first-enable script because SQL alone cannot back up image bytes; normal startup needs no preparation rerun. Backups contain sensitive data and remain local/ignored.

`-EnablePhotos` supplies Storage authority only to the backend child. Missing bucket readiness produces an explicit warning and leaves text/accounts available. Auth integration uses a fresh provider on 15421/15422/15424 plus owned 13000/18000 application services, explicit selected Mailpit URL and disposable app database; it refuses retained-provider reuse. Provider test captures stay disabled. Local inbox destinations are validated as plain HTTP loopback URLs without credentials/query/fragment. Brevo SMTP feedback does not expose a local inbox.

## Verification evidence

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
