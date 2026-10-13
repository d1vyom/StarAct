# Email delivery fix implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans inline, task-by-task, then one independent final review.

**Goal:** Make the confirmation destination clear and recoverable, restore repeatable local account access, and prepare real free SMTP delivery.
**Architecture:** Reuse request-local Supabase SSR clients and existing account UI. Add explicit server-only delivery metadata, guarded resend and small local operational scripts. No backend/schema rewrite.
**Tech Stack:** Next.js16/React19, Supabase Auth, PowerShell/Python standard libraries.
**Spec:** docs/superpowers/specs/2026-10-13-email-delivery-fix.md

## Global Constraints
Confirmed UUID authority, pending profiles, CSRF/Origin/no-store/PKCE/HTTP-only cookies, no browser bearer secrets, no guessed history. Existing local data preserved; explicit loopback targets only. No hosted operations/deployment. Push authorized changes on codex/staract-network-rebuild; main untouched. Brevo credentials live only in ignored .env.smtp.local; external delivery cannot be claimed from local Mailpit tests.

## Review Focus
1. Hosted origin or provider paired with local mode must never expose the local inbox.
2. Resend must create a fresh PKCE challenge without revealing account existence or credentials.
3. SMTP errors/rate limits must not become success or silent local delivery.
4. Restart must reject hosted database URLs, foreign project IDs and occupied unowned ports.
5. User-supplied SMTP values must not inject TOML/env lines, leak in logs or overwrite unrelated Auth settings.

### Task 1: Correct account delivery feedback and confirmation resend
**Files:** frontend/src/lib/auth/email-delivery.ts; frontend/src/app/auth/[action]/route.ts; frontend/src/lib/api.ts; frontend/src/components/features/auth/auth-form.tsx; frontend/tests/auth.spec.ts; frontend/e2e/email-delivery.spec.ts; frontend/e2e/managed-auth.spec.ts.
**Interfaces:** emailDelivery() returns a public mode/local inbox descriptor without credentials; api.auth exposes that descriptor. POST resend-confirmation accepts email/next, using the same security guards and callback.
- [x] Add failing unit cases for local descriptor, SMTP/hosted suppression, resend validation/provider payload/PKCE cookies and429.
- [x] Run npm run test:unit; expected missing metadata/resend failures, then implement the minimal shared behavior.
- [x] Add controlled browser cases for local inbox explanation/link, SMTP absence of local link and resend interaction; watch fail then update account UI.
- [x] Run unit/typecheck/lint and affected isolated browser cases; expected green. Commit.

### Task 2: Reproducible local startup and SMTP preparation
**Files:** scripts/start-local.ps1; scripts/configure-local-smtp.py; scripts/test_local_smtp.py; config/smtp.env.example; .gitignore; frontend/.env.example; README.md; docs/ONBOARDING.md; docs/EMAIL_SETUP.md.
**Interfaces:** ignored .local/preview.json selects the existing database/Auth project/token file; ignored .env.smtp.local holds Brevo values. SMTP tool --check validates only, --apply writes the selected local SMTP section and private backup. Start command exports those values before starting local Auth/API/frontend, never creating/migrating a database.
- [x] Add failing Python tests for missing credentials, unsafe values, foreign project/provider and preserving unrelated TOML plus backup on apply; run python -m unittest scripts.test_local_smtp.
- [x] Implement minimal configuration validation/rendering; expected all tests green.
- [x] Add startup -CheckOnly/-RuntimeFile target validation and test refusal of hosted URLs/foreign projects/occupied ports using temporary fixtures. Preserve old private environment files before selecting reviewed local settings.
- [x] Restore local runtime, verify health and document exact user steps. Commit.

### Task 3: Verify complete account and platform flows; review and handoff
**Files:** dated docs/audits evidence, plan and ignored ledger only, plus any verified review corrections.
- [x] Extend real local Auth test: signup/unconfirmed denial, guarded resend, consume newest Mailpit link, verify confirmation/login/recovery/logout/PKCE replay without captures. Run whole real Auth/trade suite on fresh isolated provider/database, preserving the preview provider/data.
- [x] Run backend suite on disposable loopback PostgreSQL; full frontend unit/UI/type/lint/build and production audit. Expected green.
- [x] One fresh independent whole-change review. Re-grade findings, one TDD corrective pass for Important/Critical, ledger Minor and rulings.
- [x] Restore final localhost build, production account smoke and exact branch/remote/main/guard/CI checks. Push and record remaining external SMTP credential/receipt gate honestly.
