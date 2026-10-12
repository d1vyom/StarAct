# StarAct charcoal/green verification — 2026-10-12

Approved scope: displayed concept3 Business Ledger, one fixed charcoal theme, email-only entry and a free commercial wordmark alternative. Work remains on codex/staract-network-rebuild; main and unrelated output artifacts are preserved. No backend/schema changes, hosted operations or deployment.

## Verified evidence

| Check | Result |
| --- | --- |
| Backend compile and pytest with disposable loopback PostgreSQL control target |125 passed, 1 intentional SQLite-only privilege skip;26.48s |
| Frontend unit/typecheck/lint/optimized build |21 unit cases passed; type/lint/optimized build passed again after final independent-review corrections |
| Production dependency audit |0 vulnerabilities |
| Full dependency audit |7 high development-only transitive braces advisories; no forced framework upgrades |
| Full isolated UI |96 passed initially; 99 after visual corrections; final114 passed after review corrections, including15 new desktop/tablet/mobile cases |
| Full real local Auth and three-account network suite |12 passed, 7.1 min; desktop/tablet/mobile; 6 affected signup/confirmation/recovery/logout and three-account trade cases passed again after final presentation changes; 2.5 min |
| Security diff scan |0 findings; all 51 changed paths/deleted baseline files accounted for; immutablea01436b..6e51aa5 |
| Visual QA |Passed; four initial P2 surfaces corrected and recaptured at matching DPR1 viewports; root design-qa.md |

RED/GREEN evidence includes retired Google410/provider traffic0, fixed theme despite OS/stale storage, public price/filter states, workspace/timestamps and long-private-term overflow. Final navigation regressions reproduced inactive real business-profile paths and an excessive header primary action. Later visual diagnostics measured mobile heading217px,18px logo,2.10:1 input border contrast, supplier band bottom956px and92px listing row. Corrections preserve44px actions/48px fields; final visual/e2e results are recorded below when complete.

Real provider evidence uses fresh isolated Supabase CLI2.120.0, ES256, confirmed email, Mailpit and60-second test JWTs. It covers unconfirmed denial, confirmation, PKCE replay/missing verifier, password replacement, logout, real expired two-tab refresh, provider stop/recovery and no browser bearer storage. Credential screenshots/traces/video remain disabled.

Three independent real accounts rehearse pending business/vehicle registration, reasoned team verification, multiple business profiles, public supply/private demand, private proposal, agreed trade, supplier acceptance, transporter request/decline/cancel/rebook/pickup/delivery after revocation. Cross-user403, transport-only commission and responsive long content are asserted. Controlled UI fixtures are separately identified and do not prove provider integration.

Security scan ID:e2f63523-935c-4822-9425-3ab283a27c76. Canonical report outside Git: `C:/Users/divyo/.codex/state/plugins/codex-security/scans/StarAct/6e51aa5f3ad7a8a64fc4c131addda0fa114fa737_20261012T174140Z__cq023xh/report.md`. Snapshot coverage excludes subsequent Task6/7 changes; the fresh final code review covers that delta. Workbench aggregate usage was9617211total/9577500input/9156224cached input across4threads; this is a workbench aggregate, not isolated redesign-worker usage. Daybreak access was not granted; preflight still passed and canonical scan sealed successfully.

Ponytail review removed next-themes/provider/toggle, obsolete illustration, dead hero-stage rule and Google-only response URL flexibility. Existing shared primitives and Lucide were retained; no new component/animation framework. PasswordInput, FilterPanel and DeliveryTimeline each have multiple actual consumers.

## Public release gates

Local verification is not hosted release approval. Configure/test custom SMTP confirmation/recovery and quotas; local Mailpit does not establish public deliverability. Independently disable Google in the selected hosted Auth provider: application410 does not change dashboard settings or historical identities. Review explicit hosted target/restorable backup and rehearse migrations/conflicts, effective grants, signing and callbacks. Recheck production/development advisories before deployment. Both Vercel Git deployment guards stay false; explicit user deployment permission is still required.

Historical audits remain unchanged as evidence of earlier revisions. Current single-theme/email guidance is synchronized in Task7.

## Localhost handoff preparation

The final optimized build is running at http://localhost:3000; frontend/API health independently returned ok again after the review corrections. Retained development database `staract_e2e_d73aab5879114eca81c2af604d9bd9ac` and original API process were preserved. The exact original local Supabase project was restored from backup with normal3600-second JWTs and unchanged publishable key; no migration or purge was performed.

A separate temporary real account passed production-build email signup, local Mailpit confirmation, UUID workspace access, HTTP-only/no-store/no browser bearer storage and sign-out. Only that Auth account was removed; no profile was created. Confirmation/recovery mail for user review is at http://127.0.0.1:54324. Local credentials remain outside Git. A credential-bearing startup log was redacted after accidental tool-output inspection; the restore helper now discards provider credential stdout.

The revised public screenshot helper completed21 route/viewport captures at desktop/tablet/mobile and observed zero page/console errors. Artifacts: `C:/Users/divyo/AppData/Local/Temp/staract-ui-z3MMHB`. Captures contain anonymous/blank forms only, not credential-bearing Auth actions. Product references/captures/logs are excluded from Git.

The Task6 build was initially reused because Task7 only changed documentation. Following final review corrections, a fresh optimized build replaced it; production email signup/confirmation, private UUID workspace access, cookie/storage checks and logout passed again. Only the new temporary smoke account was removed. No retained business data changed.

## Independent final review

A fresh independent reviewer examined the complete immutable redesign rangea01436b..4d1e7f8, including the delta outside the sealed security scan. No Critical finding or new authorization/credential-handling defect was identified. Two Important findings were reproduced: valid160-character unbroken owned-business names expanded the mobile Edit action beyond the viewport; terminal delivery requests and delivered legacy orders advertised missing stages as future progress.

The reviewer also found a mobile drawer keyboard trap after resizing to desktop and an account dropdown remaining open after same-path workspace-tab navigation. The implementer re-graded the keyboard trap as Important because it blocks backward keyboard navigation. The account dropdown issue remains a deferred Minor; Escape and outside click dismiss it.

The one corrective pass uses concise visible Edit business text with its complete business name retained in the accessible name, terminal-aware shared timelines and breakpoint-driven drawer dismissal. Missing historical timestamps remain Not recorded; no event time is invented. Declined/cancelled request status is explicit, and server-authorized rebooking remains available. Five new controlled regressions first failed against the reviewed source; the full suite subsequently passed114/114 in2.0min. Unit21/typecheck/lint/build and production email smoke checks passed after the fixes. No second review was dispatched.

The reviewer declined to judge hosted Google/SMTP/migration/deployment readiness and physical-device keyboard/cutouts. Those hosted concerns remain explicit release gates. Automated browser viewports, keyboard navigation and safe-area CSS are the available local evidence; native hardware was not tested.

Branch publication is limited to codex/staract-network-rebuild. Main was verified unchanged at8c4eaacbf75102b17e9da8758639d58c4f38ff55; both deployment guards remain false. Exact final remote SHA/CI run status is checked after pushing and recorded in the retained ignored ledger and final handoff, avoiding a documentation-only commit loop. Unrelated output/ and the ignored resumption ledger are preserved.
