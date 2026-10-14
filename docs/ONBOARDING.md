# StarAct onboarding

## Managed accounts

Supabase Auth provides confirmed email/password accounts. PKCE uses request-local server clients and HTTP-only cookies with safe internal return paths. No browser bearer storage, phone OTP, demo code or phone-based claiming remains. Retired OTP/session routes return 410; historical tables remain for retention review.

Configure the selected project's site URL and redirect allowlist for the actual frontend origin and /auth/callback. Confirmation/recovery templates must reach the callback with the appropriate code flow. Enable confirmation/custom SMTP and test receipt, expiry, replay and reset. The supported application has no Google entry. POST /auth/google returns410 after security guards without contacting the provider. Independently disable Google in the selected hosted provider before public release; this redesign does not change hosted settings. Never expose service-role/signing secrets.

The single charcoal account screen uses labelled email/password fields, a password visibility control and recovery. The register flow confirms email before business/transport setup; profile review stays separate from account confirmation.

The default sender only supports team recipients; public email registration needs custom SMTP with verified quota/deliverability. [Official guide](https://supabase.com/docs/guides/auth/auth-smtp). README records current free-tier limits.

Local delivery is explicitly identified in account feedback and opens the Mailpit test inbox; personal inboxes receive nothing in that mode. Confirmation resend uses the same guarded PKCE flow and remains retryable on failure. For free external SMTP setup and exact credential fields, follow [email setup](EMAIL_SETUP.md). A failed login also offers confirmation resend without exposing whether an account exists.

If the server has no verified delivery mode, account feedback explains that email delivery setup needs attention instead of directing users to a personal inbox. Once the retained provider uses Brevo, restart with -EnableSmtp to reload the ignored credentials; missing settings fail before owned application processes are stopped.

## Profiles and field visits

### Listing photos

Create Supply or Demand from your workspace, or use Marketplace's Post a requirement action for Demand. One optional owner photo is supported per listing: JPEG, PNG or WebP, up to 5 MiB. Animated images and oversized image dimensions are rejected. Preview a selected photo before saving. Clearing a selection keeps the previously saved cover; Remove photo explicitly deletes the cover association.

Text saves first. If photo upload fails, the listing remains saved and Retry photo targets that same listing. You can open the saved listing without a photo. If creating the listing has an uncertain network result, check your workspace before trying again; the form blocks duplicate creation. If another edit wins, open the saved listing to refresh before replacing/removing its photo. Demand with an active order cannot change its photo.

Pending businesses can save private drafts. Public open listings require verified businesses; private covers remain restricted to their authorized owners. Images are normalized to strip embedded metadata and reduce size. No-photo cards show a neutral placeholder. Missing photo storage leaves text browsing and accounts available; the platform team handles storage recovery.

All categories in Meerut are accepted. Businesses and vehicles start pending, including buyers; team verification with a reason enables commerce. Ownership uses account UUIDs, never contact matching. Public contact requires consent; precise coordinates, addresses and GST stay private. Transferring a business profile revokes the former owner's private post access; it does not silently reassign the original author's historical private posts. Those posts remain preserved for separately reviewed reconciliation.

Transporters manage vehicles/availability and assigned jobs in /transport. Pausing prevents new bookings. Revocation blocks new commerce/acceptance while preserving authorized history and picked-up delivery completion.

Team imports authorized CSV/XLSX using the blank template: maximum 5 MiB, 2,000 data rows, bounded expanded ZIP content and validated headers. XLSX sheets also require declared dimensions within 2,001 physical rows and 32 columns, with 64,032 cells across imported sheets; remove trailing formatting or resave dimensionless exports using the template. Row savepoints isolate errors. Persisted background jobs expose queued/running/succeeded/failed/interrupted states, one automatic transient retry and five-minute stale recovery. Terminal processing clears raw bytes.

Audited team order overrides keep order, unpicked active bookings and demand state consistent in one transaction. They cannot record pickup/delivery or cancel recorded pickup; the assigned transporter records those actions. Legacy records use the separate evidence review flow.

Import identity keys make repetition idempotent, never update owned profiles or infer ownership. Imported/legacy listings remain owner-null until evidence-backed explicit UUID assignment with an audit reason. Reconcile legacy trades without inventing actors, pickup or commission rates; see TECH.
