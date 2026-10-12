# StarAct charcoal and green redesign implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans for the recommended Native workflow, or superpowers:subagent-driven-development if the user selects it. Follow the spec and TDD task by task. Approved 2026-10-12 with displayed concept3 (Business Ledger); continue Native execution.

**Goal:** Deliver the approved charcoal/green design across StarAct, with clearer responsive business workflows and email-only managed accounts.

**Architecture:** Restyle the existing shared primitives and domain screens; replace the dual-theme shell with one fixed theme. Keep existing backend/domain interfaces, ownership and transaction rules. Remove theme/OAuth-only code rather than add parallel implementations.

**Tech stack:** Existing Next.js16, React19, Tailwind3, Lucide, Supabase Auth, FastAPI/SQLModel and Playwright. Inter UI typography; proposed Michroma wordmark under SIL OFL1.1.

**Spec:** docs/superpowers/specs/2026-10-12-staract-charcoal-green-design.md

## Global constraints

- Single charcoal theme: green #25D162, surface #1D1D1D, elevated #2B2B2B, white #FFFFFF; supporting tokens and typography are defined in the spec.
- No star icon, theme switch or Google initiation; preserve email confirmation/recovery, HTTP-only/no-store and current UUID authorization.
- Keep all existing business/trade/delivery/team capabilities and honest states. No seeded businesses, fake tracking or database migrations.
- Desktop/mobile360–1440px,200% zoom, reduced motion, keyboard use and computed contrast are acceptance requirements.
- Work only on codex/staract-network-rebuild; preserve main, local development data and unrelated artifacts. Both Vercel guards remain false.
- Reference images, screenshots and credential-bearing artifacts never enter Git. No hosted mutation or deployment.

## Review focus

1. Old light/dark localStorage values and system preference must not change the appearance or hide content — Task1.
2. Long Indian business names, GST/contact descriptions, currency and200% zoom must not cause unreadable truncation or inaccessible actions — Tasks2–5.
3. Mobile bottom navigation, virtual keyboard and safe areas must not obscure focused fields or final actions — Tasks2/3.
4. Removing OAuth must not break email confirmation/recovery callbacks, replay protection or existing UUID ownership — Task3/6.
5. Pending/revoked/legacy records must retain truthful status and legal actions, regardless of green styling or responsive layout — Tasks4–6.

## Task 1: Establish the fixed theme and typography

**Files:** frontend/tailwind.config.ts, frontend/src/app/globals.css, frontend/src/app/layout.tsx, frontend/src/components/layout/{theme-provider.tsx,theme-toggle.tsx,index.ts,site-header.tsx}, frontend/src/components/ui/{button.tsx,card.tsx,badge.tsx,field.tsx,feedback.tsx,tabs.tsx}, frontend/package.json/package-lock.json; frontend/e2e/design.spec.ts; a licence file beside any bundled wordmark font. The header change here removes theme imports/controls only; Task2 owns its navigation redesign.

**Interfaces:** Existing Button/Card/Field/Badge props remain compatible. All pages consume one shared token set; Wordmark uses the logo font only. Body remains Inter. No theme state/provider is exposed.

- [x] RED: Add browser assertions for fixed canvas/text/action colours under both OS preferences and stale theme storage; normal/hover contrast>=4.5, no theme button, visible reduced-motion headings. Run focused design cases and observe failures on the old palette/toggle.
- [x] Implement the exact spec tokens, typography, focus and status states; remove theme controls/provider/dependency and obsolete exports. Audit every domain colour branch, not just the body. Do dependency updates only with the owned frontend stopped.
- [x] GREEN: Run focused cases, `npm run test:unit`, typecheck and lint. Inspect one desktop/mobile shared-component capture outside Git; confirm the wordmark font does not reach body/form text.
- [x] Commit/push the foundation after passing checks.

## Task 2: Rebuild navigation and the business-focused homepage

**Files:** frontend/src/components/layout/{site-header.tsx,site-footer.tsx}, new focused mobile/account-navigation components only if needed, frontend/src/components/marketing/*, frontend/src/app/page.tsx; frontend/e2e/design.spec.ts.

**Interfaces:** Keep Wordmark() and SiteHeader() consumers; route destinations match the spec. Reuse api.browserSession() for display only, never authority. Bind the user-selected visual concept to these actual components, with a saved local visual target outside Git.

- [x] RED: Assert distinct visitor Log in/Register links, signed-in workspace access, nested-route active state, no star icon, mobile five-item navigation, menu Escape/focus return, no overflow at360/390/768/1024/1440px and200% zoom. Assert bottom content/focus clearance.
- [x] Implement the selected layout, business copy and progressive responsive shell. Preserve the home/skip link, real routes and public/private account boundary. Remove the old abstract hero illustration if the selected direction supersedes it.
- [x] GREEN: Run design/navigation cases across viewports and both system preferences. Check safe-area and reduced-motion behaviour. Inspect desktop/mobile captures against the selected target.
- [x] Commit/push passing navigation and homepage changes.

## Task 3: Deliver the email-only account experience

**Files:** frontend/src/components/features/auth/{auth-form.tsx,account-gate.tsx}, frontend/src/app/{sign-in,register,reset-password}/page.tsx, frontend/src/app/auth/[action]/route.ts, frontend/src/lib/api.ts only where Google-only types exist; frontend/tests/auth.spec.ts, frontend/e2e/onboarding.spec.ts, frontend/e2e/managed-auth.spec.ts.

**Interfaces:** Keep existing email/password actions and callback contract. POST /auth/google returns410 without contacting the provider, after the existing mutation security guard. Existing managed UUID users/history are preserved.

- [x] Review an account-screen example using the selected visual direction before changing the product.
- [x] RED: Assert no Google control, direct Google action410/provider fetch count0, email/password validation, password visibility, correct autocomplete, explicit account creation/confirmation/recovery, unconfirmed denial, clear retry errors and protected return paths. Preserve current cookie/no-store/replay tests.
- [x] Implement responsive account layouts and the smallest form changes. Remove Google-only handler/client/UI code. Explain pending business verification separately from confirmed account identity. No hosted provider changes or account deletion.
- [x] GREEN: Run unit Auth cases and controlled onboarding, then real local email signup/confirmation/reset/sign-in/sign-out. Confirm mobile keyboard does not hide submission/recovery actions and screenshots/traces never capture credentials.
- [x] Commit/push passing email account changes.

## Task 4: Redesign public business discovery, supply/demand and fleet

**Files:** frontend/src/components/features/business/*, marketplace/*, logistics/{fleet-list.tsx,booking-form.tsx}; frontend/src/app/{directory,businesses,marketplace,rfq,logistics} route pages; frontend/e2e/{marketplace,onboarding,logistics}.spec.ts.

**Interfaces:** Existing API DTOs, pagination, URL filters, form payloads and server authorization remain unchanged. Visual grouping follows the selected concept and shared primitives.

- [x] RED: Cover long names/descriptions/categories, empty search, pending states, mobile filter access, malformed/missing optional fields, keyboard labels and wrapping of price/quantity. Assert no public private-address/owner data and no fabricated activity.
- [x] Implement consistent discovery/results/detail/form layouts with green action hierarchy and textual verification/status. Keep real contacts/consent and estimate language. Preserve retry, pagination, filter restoration and inquiry entry points.
- [x] GREEN: Run the affected browser cases; inspect representative list/detail/form states at mobile/desktop and zoom. Confirm all visible controls remain functional.
- [x] Commit/push passing public workflow changes.

## Task 5: Apply the design to private trade, workspaces and team tools

**Files:** frontend/src/components/features/{inquiries,orders,workspace,admin}/*, logistics/{job-list.tsx,job-actions.tsx}; relevant route shells; frontend/e2e/{inquiries,orders,workspaces,admin,logistics}.spec.ts.

**Interfaces:** Existing proposals, agreement fields, order/booking states, commission values, user/team authorization and audit reasons remain intact. Workspace tabs and filters keep existing URL semantics; improve labels without breaking saved routes.

- [x] RED: Cover proposal/message readability, long agreed details, monetary precision, mobile tables/actions, pending/revoked/legacy records and completed-timeline contrast. Check pickup/delivery/cancellation controls remain permission-correct and team forms never capture secrets.
- [x] Implement consistent panels, rows, timelines, forms and responsive workspace/team navigation. Use textual statuses and semantic accents; no decorative delivery stages or live-map claims.
- [x] GREEN: Run affected browser checks and existing backend regression tests against the disposable target. Compare representative private product-only captures outside Git. No schema/API changes should be needed.
- [x] Commit/push passing private workflow changes.

## Task 6: Rehearse the complete working platform and review the diff

**Files:** frontend/playwright.config.ts, frontend/playwright.auth.config.ts, frontend/e2e/{fixtures,auth-support,network-flow,managed-auth}.ts/spec.ts as applicable, frontend/scripts/screenshots.cjs; new dated docs/audits release report.

**Interfaces:** Replace light/dark product projects with viewport coverage; explicitly test both system preferences/stale storage in fixed-theme cases. Auth rehearsal still requires its isolated60-second local provider, throwaway marked DBs and no credential captures; the retained preview provider has3600-second tokens.

- [x] Run `python -m compileall -q app` and `TEST_POSTGRES_URL=<reviewed disposable loopback> python -m pytest tests -q` in backend. Expected: all applicable tests pass; only the documented SQLite privilege skip is intentional.
- [x] Run frontend unit/typecheck/lint/build, `npm audit --omit=dev`, isolated UI and real Auth suites. Rehearse three real accounts through pending registration, team verification, supply/demand, negotiation, order, transporter request/accept/pickup/delivery and forbidden cross-user requests. Expected: all supported flows pass in the one theme and multiple viewports.
- [x] Verify360/390/768/1024/1440px,200% zoom, reduced motion, keyboard traversal, runtime errors and computed contrast. Inspect captures against the chosen visual target; generated concepts are not evidence of implemented functionality.
- [x] Complete Ponytail review, security review focused on Auth/nav changes and an independent whole-diff review; fix material findings through RED/GREEN regression checks. Do not claim test fixtures prove provider integration.
- [x] Commit/push passing verification changes and record exact evidence, remaining external gates and dependency advisories.

## Task 7: Synchronize docs and hand off localhost

**Files:** README.md, AGENTS.md, docs/{DESIGN,ONBOARDING,TECH,PRD}.md where requirements changed, release report, plan checkbox/ignored progress ledger.

- [x] Replace current light/dark/Google guidance with the approved single-theme/email-only experience. Retain public SMTP and backed-up hosted migration/deployment gates; list externally disabling Google where applicable.
- [x] Confirm no obsolete theme imports, next-themes dependency, Google initiation, star symbol or unsupported font claim remains. Preserve historical audit documents as history.
- [x] Rebuild after stopping only verified owned frontend processes, restart against the existing explicitly selected development DB/provider and perform real local email smoke checks. Preserve registrations and unrelated output artifacts.
- [x] Commit/push on the approved branch, verify exact remote SHA/main unchanged/guards false, record CI status honestly, and provide localhost URL plus release evidence. No Vercel deployment.

## Final verification status

Tasks1–7 implemented and locally verified; see the dated release audit and root design-qa.md. The one fresh independent whole-diff review completed ona01436b..4d1e7f8. Its two Important findings plus one keyboard-navigation finding re-graded as Important were fixed in one TDD pass: five new regressions first failed, then the full114-case browser suite,21 unit cases, typecheck, lint and fresh optimized build passed. Production email signup/confirmation/workspace/logout passed again. The account dropdown remaining open after workspace-tab navigation is a deferred Minor; Escape/outside click dismiss it. Hosted release and physical-device gates remain explicit. No deployment is authorized.

## Review gate

The user approved displayed concept3 and continuing on2026-10-12. The selected workspace and email login are the visual target. Native sequential implementation is recommended because tokens, shared primitives, navigation and account screens share interfaces. No product files, dependencies, database or runtime are changed during this design stage.
