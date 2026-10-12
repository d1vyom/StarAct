# StarAct localhost release rehearsal

Verification performed 2026-10-12 on `codex/staract-network-rebuild`. Scope: all business categories in Meerut; managed account identity; supply/demand, private negotiation, agreed orders and local transporter delivery. No hosted data, migrations or deployments were accessed. Private design references, browser artifacts and unrelated `output/pitch` files are excluded from Git.

## Review and remediation

One fresh whole-branch reviewer (gpt-6-astra) reviewed baseline `8c4eaac` through product head `3d7273f` plus the Task16 harness. Its two Important findings were inconsistent team order overrides and unbounded sparse XLSX iteration. Ponytail identified optional unused wrappers, deferred below.

Codex Security scan `dcd73eb0-cb2a-4c10-98e5-5c55c234f102` sealed the same immutable product range: 189 changed paths accounted for, including 149 source review items and baseline deletions. Six confirmed findings: public precise coordinates (medium), four stale RFQ-owner read paths (low), and sparse XLSX processing (low). Token usage was unavailable (`scan_thread_unavailable`). The canonical report remains in local Codex scan storage; it describes the pre-fix snapshot, not a clean bill for later commits.

All findings were promoted into the final correctness/privacy fix pass. Regressions first failed on real disclosure, HTTP200 after business transfer, unbounded worksheet iteration, and stranded active booking / bypassed pickup state. They then passed after:

- Public serialization returns no precise coordinates; authorized owner DTOs retain them.
- Private RFQ/post detail, matches, workspace lists/counts require current linked business ownership as well as original RFQ authorship.
- Team transitions update order, unpicked active bookings, demand and audit together. They cannot fabricate pickup/delivery, retire recorded pickup or bypass legacy review.
- XLSX dimensions and physical cell work are bounded before iteration. Tiny sparse formatted workbooks fail safely.

Real provider integration additionally exposed empty streamed POSTs rejected as non-JSON. A gateway unit regression failed HTTP415 then passed HTTP200 after body-size/type validation correctly distinguished empty actions from nonempty payloads. The three-account journey then passed through actual pickup/delivery.

## Verification evidence

| Check | Result |
| --- | --- |
| `python -m compileall -q app` | Passed |
| `TEST_POSTGRES_URL=<disposable loopback staract_test> python -m pytest tests -q` | 125 passed, 1 intentional SQLite-only privilege skip; 14.45s |
| Fresh/baseline migrations, duplicate-history refusal, RLS/grants and concurrent orders/bookings/quotas | Passed within the backend suite against disposable PostgreSQL17 and SQLite |
| E2E database marker refusal and exact-owned cleanup | 2 helper tests passed; missing/wrong marker refuses deletion |
| `npm run test:unit` | 20 passed |
| `npm run lint` | Passed |
| `npm audit --omit=dev --json` | Zero vulnerabilities |
| Full `npm audit --json` | Seven high development-only transitive advisories, rooted in braces<=3.0.3; tracked release gate, [official advisory](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm) |
| `STARACT_AUTH_PROJECT=<dedicated local project> E2E_POSTGRES_URL=<local control DB> npm run test:auth:local` | 12 passed, 7.1min; all real Auth and trade journeys in desktop-light, desktop-dark and mobile |
| `E2E_POSTGRES_URL=<local control DB> npm run test:e2e:local` | 72 passed, 1.5min after timeline contrast fix; real team session/import plus controlled/public UI boundaries |
| `E2E_POSTGRES_URL=<local control DB> node scripts/runner-lifecycle.cjs` | Normal IPC exit0 and interrupted exit130 passed; owned API/frontend ports and UUID databases released |
| Fresh-provider bootstrap without `STARACT_AUTH_PROJECT` | 2 passed, 55.7s after startup: real signup/PKCE/recovery and full dark trade; temporary provider containers automatically stopped |
| `npm run typecheck` / `npm run build` | Passed; optimized Next16.3.8 build, 17 static pages and all dynamic/private handlers generated |
| Production browser chunk authority scan | No access/refresh token, service-role, admin forwarding header or server Auth client strings in `.next/static` |
| Corrected all-context theme network journey | 3 passed, 2.1min; explicit dark assertions for seller, buyer and driver |

Real Auth tests use local Supabase CLI2.120.0, ES256 keys, confirmed email/password, Mailpit and 60-second test JWTs. They exercise confirmation, unconfirmed denial, PKCE replay/missing verifier, password recovery/replacement, real expired two-tab refresh, provider stop/recovery and sign-out. HTTP-only cookies, no-store and absence of browser bearer storage are asserted. Credential-bearing traces/screenshots/video are disabled.

The network journey uses three separate real accounts/contexts: pending business/vehicle registration, reasoned team verification, multiple businesses, supply plus private demand matching, private proposal, agreed order, supplier acceptance, transport estimate/request, decline/cancel/rebook, pickup and delivery after revocation. It checks cross-user denial, transport-only commission, long content, empty owned lists and responsive overflow. Product-only captures after authentication remain outside Git.

Visual inspection caught a harness gap: secondary buyer/driver contexts inherited the dark browser preference but the product deliberately defaults to light. The final journey explicitly selects/asserts dark mode in all three contexts, and captures from the top of the page so sticky navigation is represented accurately.

That corrected capture exposed an undefined `primary-950` timeline background: completed stages had nearly white text on an ice background. A browser contrast regression failed at1.00:1; the component now uses the existing dark `primary-900` token. The full default browser suite passed72 checks with this regression in every project. Real team sign-in also disables traces/failure screenshots/video; its explicit product-only capture occurs after the secret input is gone.

## Localhost handoff

The optimized production build is running at **http://localhost:3000**, with its API at http://127.0.0.1:8000/api/health and local confirmation/recovery mail at http://127.0.0.1:54324. Independent frontend/API health checks returned `ok`. A separate, initially empty UUID development database was explicitly created and migrated; it is retained for user registrations, separate from disposable test databases. No business fixtures were seeded.

A real temporary confirmed local account passed production-build sign-in, workspace identity, HTTP-only/no-store checks and sign-out. The account was deleted afterward, with no profile writes or credential captures. Preview Auth uses normal 3600-second tokens; the expired-token test harness requires its own 60-second provider settings. Google remains an external configuration gate.

The screenshot helper reproduced a first-page capture race: opacity was0 and document height1000 before capture, then opacity1 and height2502 afterward. Waiting for fonts, finite entrance animations and two layout frames resolved it without changing product code. The final28 public-route captures completed in both themes and viewport sizes; desktop landing/directory and mobile dark sign-in were visually inspected. Captures remain under the temporary `staract-ui-*` directories outside Git. Real authenticated trade captures also remain outside Git.

Local process metadata, selected target configuration and the generated team token remain in a private temporary `staract-preview-*` directory. Never commit them or replace this retained development database with a test cleanup target. The initial helper readiness timeout did not establish failure of the running services; the independent health and real browser checks above establish the current result.

## Capacity and external release gates

Supabase Free was checked against [official pricing](https://supabase.com/pricing) on 2026-10-12: unlimited registered users, 50,000 monthly active users, 500MB database, 5GB egress, two active projects and inactivity pausing after one week. Storage, active usage and email-provider quotas remain separate constraints. Public email requires [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp); local Mailpit delivery does not establish public deliverability.

Before any hosted release:

1. Review the selected hosted target and restorable backup; rehearse migration/conflict resolution and verify effective grants, identity signing and callbacks.
2. Configure/test real Google consent and public SMTP confirmation/recovery, including provider quotas and deliverability.
3. Recheck production dependencies and the tracked development-only braces advisories. The patched selector parser is pinned; forced unrelated framework changes were avoided.
4. Obtain explicit deployment permission. Both `vercel.json` Git deployment guards remain false; main is unchanged.

## Decisions and deferred review notes

The execution ledger remains the full task/decision record. Final handoff includes every ruling and its cost if wrong. Deferred minors: refresh testing uses one account/two tabs rather than a second account during the same simultaneous refresh; approximately16 lines of unused API wrappers could be deleted in a later cleanup. Independent-account privacy is exercised by the three-context trade journey, without claiming the narrower refresh isolation case.
