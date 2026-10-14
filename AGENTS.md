# StarAct agent guide

Always initialize development with Superpowers specification and TDD workflows. Follow the approved spec/plan under docs/superpowers; resume completed work from its ignored ledger and Git history.

## Scope and stack

All business categories in Meerut, UP. Businesses buy/sell through supply/demand, private negotiation and orders; local transporters deliver. Commission applies only to transport fees.

Next.js 16 / React 19 / Tailwind 3; FastAPI / Pydantic / SQLModel; Supabase Postgres and Supabase Auth; Alembic migrations. In-process BackgroundTasks expose bounded recovery. README and docs/PRD.md, TECH.md, DESIGN.md, ONBOARDING.md describe current flows.

## Mandatory boundaries

- Confirmed managed-account UUID identity and current ownership authorize private actions. Phone/contact and editable metadata never grant authority. OTP routes return 410; historical phone tables stay preserved.
- Every new profile starts pending. Only verified businesses trade; only verified available owned vehicles accept new bookings. Preserve authorized history and picked-up completion on revocation.
- Public DTOs omit private addresses, owner IDs, GST and non-consented contact. Inquiry/thread/order/job reads are scoped. Team access is separate X-Admin-Token server authority, never a phone role.
- Preserve legacy history; assign owners explicitly with evidence and audit reason. Never infer historical pickup/commission rates. No public claim endpoint.
- Slow calls run in bounded background work. No seeded production businesses, screenshots, logs, uploaded spreadsheets or private references in Git.
- Alembic is the only schema path. Startup never creates tables. Explicit migration/test targets only; never run tests/purge/migrations against hosted data without target review and backup.
- Retain psycopg prepare_threshold=None for transaction pooling. Do not expose service-role/signing secrets or browser bearer storage.
- Owner photos: one optional JPEG/PNG/WebP up to 5 MiB, 20M pixels, normalized WebP up to 1600px/2 MiB. Current business/post ownership, visibility and If-Match authorize mutations; active ordered demand is locked. Private local bucket only; backend Storage authority never reaches frontend. Persist/fence bounded orphan cleanup.
- No Vercel deployment without explicit permission. Both Git deployment guards remain false. Commit/push authorized task changes on codex/staract-network-rebuild; main is untouched.
- Current user decision (2026-10-14): keep the entire platform local until a production backend budget is available. No public preview, hosting provisioning, billing change or hosted Supabase activation/migration for the marketplace/photo update.
- Preserve unrelated user changes/artifacts. Never kill processes merely because they hold familiar ports.

## Commands and layout

Backend: install requirements-dev.txt; python -m compileall -q app; python -m pytest tests -q. TEST_POSTGRES_URL must select disposable local PostgreSQL. Export the intended DATABASE_URL before python -m alembic upgrade head; then uvicorn app.main:app --port 8000.

Frontend: npm ci; npm run test:unit; npm run typecheck; npm run lint; npm run build; npm run test:e2e:local. Do not install dependencies beside a running dev server. The isolated runner owns ports 13000/18000, random secrets and temporary DB/artifacts; Auth integration additionally requires a loopback provider. Never retain credential-bearing Auth traces/screenshots. Test fixtures are not proof of real provider integration.

Backend app/core, api/routers and services separate configuration, transport and domain logic; models.py/schemas.py define persistence/DTOs. Frontend app holds routes, components/features holds domain UI, components/ui and components/layout hold reusable primitives and lib holds gateway/session helpers. Tests are backend/tests, frontend/tests and frontend/e2e.

One-time photo preparation: scripts/prepare-local-photos.ps1 -CheckOnly then reviewed -Apply, with private app/Auth backups and disposable restore/migration rehearsals. Refuse existing objects without reviewed file backup. Normal prepared preview: scripts/start-local.ps1 -Restart -EnableSmtp -EnablePhotos. Full Auth/Storage tests always create a fresh provider on 15421/15422/15424 and disposable app DB; retained-provider reuse is refused. Offline startup guards: python -m unittest scripts.test_local_smtp scripts.test_local_photos.

## UI and tools

One fixed charcoal/green mode across desktop/tablet/mobile and reduced motion. Approved tokens live in Tailwind/globals. Inter is interface text; bundled SIL OFL Michroma is wordmark-only, with no star icon or theme switch. Use shared components, visible focus, accessible names and honest error/empty/pending states. Playwright executes desktop/tablet/mobile and visual checks; dedicated cases prove OS preference and stale theme storage do not alter the product.

Context7 provides current primary docs; Playwright scripted tests are reproducible verification. Sequential-thinking helps complex pipeline debugging; filesystem scope is this workspace. Inspect actual tool availability rather than assuming configured servers are connected. Keep README, this guide and docs synchronized.

Current release gates and evidence belong in docs/audits. Confirmed email/password is the only supported account entry. Retired Google initiation returns410 after mutation guards; independently verify Google is disabled in the hosted provider. Public SMTP and hosted migration/deployment require separate review. Track unpatched development-only braces advisories; production dependency audit must be checked again before deployment.
