# StarAct onboarding

## Managed accounts

Supabase Auth provides Google or confirmed email/password accounts. PKCE uses request-local server clients and HTTP-only cookies with safe internal return paths. No browser bearer storage, phone OTP, demo code or phone-based claiming remains. Retired OTP/session routes return 410; historical tables remain for retention review.

Configure the selected project's site URL and redirect allowlist for the actual frontend origin and /auth/callback. Confirmation/recovery templates must reach the callback with the appropriate code flow. Enable confirmation/custom SMTP and test receipt, expiry, replay and reset. Google requires provider credentials, callback and authorized origins followed by manual consent verification. Never expose service-role/signing secrets.

The default sender only supports team recipients; public email registration needs custom SMTP with verified quota/deliverability. [Official guide](https://supabase.com/docs/guides/auth/auth-smtp). README records current free-tier limits.

## Profiles and field visits

All categories in Meerut are accepted. Businesses and vehicles start pending, including buyers; team verification with a reason enables commerce. Ownership uses account UUIDs, never contact matching. Public contact requires consent; precise addresses/GST stay private.

Transporters manage vehicles/availability and assigned jobs in /transport. Pausing prevents new bookings. Revocation blocks new commerce/acceptance while preserving authorized history and picked-up delivery completion.

Team imports authorized CSV/XLSX using the blank template: maximum 5 MiB, 2,000 rows, bounded expanded ZIP content and validated headers. Row savepoints isolate errors. Persisted background jobs expose queued/running/succeeded/failed/interrupted states, one automatic transient retry and five-minute stale recovery. Terminal processing clears raw bytes.

Import identity keys make repetition idempotent, never update owned profiles or infer ownership. Imported/legacy listings remain owner-null until evidence-backed explicit UUID assignment with an audit reason. Reconcile legacy trades without inventing actors, pickup or commission rates; see TECH.
