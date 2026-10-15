# StarAct

A B2B network for **all business categories in Meerut**: discover supply/demand, negotiate privately, agree orders and connect with verified local transport. Commission applies only to transport fees.

## Stack and identity

Next.js 16 / React 19 / Tailwind 3; FastAPI / SQLModel / Pydantic; Supabase Postgres / Alembic; Supabase Auth with confirmed email/password. HTTP-only server cookies and independently verified API identity replace phone sessions. Phone is contact data, never ownership evidence. Team access uses a separate secret and server cookie.

No seeded businesses. Registration creates pending profiles; imports remain owner-null until explicit audited assignment. See [requirements](docs/PRD.md), [architecture and migration runbook](docs/TECH.md), [design](docs/DESIGN.md) and [onboarding](docs/ONBOARDING.md).

## Local development

For the configured retained localhost preview with Brevo and prepared photos, run `pwsh -NoProfile -File scripts/start-local.ps1 -Restart -EnableSmtp -EnablePhotos` from the repository root (Docker, Node24, Python3.13 and a built frontend are required). The ignored .local/preview.json explicitly selects the existing local database/Auth project; startup never migrates or creates a database. Restart applies only to its recorded owned processes. See [verification email setup](docs/EMAIL_SETUP.md) and the [local photo preparation runbook](docs/TECH.md#local-owner-photos).

Use Node 24 and Python 3.13. Copy both environment examples to ignored local files and select a development database/Auth project explicitly.

```powershell
cd backend
pip install -r requirements-dev.txt
# Export DATABASE_URL for the selected development target first.
python -m alembic upgrade head
python -m uvicorn app.main:app --reload --port 8000
```

In another terminal:

```powershell
cd frontend
npm ci
npm run dev
```

Frontend: APP_ORIGIN=http://localhost:3000, API_URL=http://127.0.0.1:8000, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY. Backend: DATABASE_URL, ADMIN_TOKEN, matching Supabase identity settings and FRONTEND_ORIGIN. No frontend service-role key/signing secret is needed. Preserve pooler prepare_threshold=None. Offline API work requires explicit ALLOW_SQLITE=true and a SQLite URL.

Configure Auth redirects, confirmation/recovery templates, email confirmation, custom SMTP and externally disabling Google before release; see onboarding.

## Interface

The approved Business Ledger design uses one charcoal/green mode on desktop, tablet and mobile. Inter provides readable interface text; the bundled SIL OFL Michroma font is used only for the STARACT wordmark. No star icon or appearance switch remains. Email login, confirmation, recovery and profile verification are separate steps. See [design QA](design-qa.md) and [redesign verification](docs/audits/2026-10-12-charcoal-green-verification.md).

The Trade Desk marketplace adds Supply/Demand/All posts, search/category/locality filters and responsive cover cards. Owners may add one JPEG, PNG or WebP photo up to 5 MiB per listing; missing photos use neutral placeholders. Saving/retrying a photo preserves the saved listing. See [owner instructions](docs/ONBOARDING.md#listing-photos) and [photo verification](docs/audits/2026-10-14-marketplace-photos-verification.md).

## Routes and verification

Directory: /directory and /businesses/[id]. Supply/demand: /marketplace and /rfq. Private trade: /inquiries and /orders/[id]. Fleet/jobs: /logistics and /transport. Owned activity: /workspace. Managed accounts: /register, /sign-in and /reset-password. Team: /admin.

Distances/fares are labeled estimates. Goods payments, GPS, automated GST and external routing are outside this build.

```powershell
cd backend
python -m compileall -q app
python -m pytest tests -q
# Optional TEST_POSTGRES_URL must select disposable local PostgreSQL only.
cd ../frontend
npm run test:unit
npm run typecheck
npm run lint
npm run build
npm run test:e2e:local
```

Browser tests own temporary SQLite, random credentials, marked loopback services on 13000/18000 and private temporary artifacts. Controlled UI fixtures do not prove provider integration. Real Auth tests require an isolated loopback provider and disable credential-bearing screenshots/traces.

For real account, trade, logistics and photo rehearsals, start Docker and export `E2E_POSTGRES_URL` selecting only a disposable loopback PostgreSQL `staract_test` control database, then run `npm run test:auth:local`. The pinned Supabase CLI creates a fresh temporary Auth/Storage project with ES256 signing, confirmed email, Mailpit and short test tokens. Its API/DB/inbox use 15421/15422/15424; application services use 13000/18000. The runner creates/migrates a separate UUID database and removes it only after verifying its ownership marker. It stops/removes only its owned provider on exit. Retained-provider reuse through `STARACT_AUTH_PROJECT` is refused. Test quotas/cooldowns are not public service capacity. Do not point this command at hosted or retained data.

Fresh Auth rehearsals use a one-second email cooldown for confirmation resend. The normal retained preview keeps its one-minute provider cooldown. Run `python -m unittest scripts.test_local_smtp scripts.test_local_photos` from the repository root for offline SMTP/photo startup and target guards; Windows-only cases skip elsewhere.

`node scripts/screenshots.cjs` captures the fixed charcoal localhost preview at desktop, tablet and mobile sizes to a temporary directory outside Git. Override `SCREENSHOT_BASE_URL` only for another loopback preview.

## Capacity and release

Verified 2026-10-12: Supabase Free includes unlimited registered users, **50,000 monthly active users**, 500 MB database and 5 GB egress. Projects pause after one inactive week; two active projects are allowed. These are separate capacity limits. [Official pricing](https://supabase.com/pricing). Public email registration requires custom SMTP with its own quota; the default sender only supports team recipients. [SMTP guide](https://supabase.com/docs/guides/auth/auth-smtp).

The entire platform stays local until a production backend budget is available, as selected on 14 October 2026. No public preview or hosted Supabase activation/migration is authorized for this update. Before any future hosted migration, select the target, obtain a restorable backup and review legacy conflicts, email Auth/SMTP, hosted Google-disabled settings and release gates. **No Vercel deployment without explicit permission.** Git deployment guards remain disabled at both roots; authorized rebuild-branch pushes leave main unchanged.
