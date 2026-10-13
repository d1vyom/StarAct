# Email delivery and local account recovery

The user reports signup says to check email but nothing reaches the personal inbox, and asks to fix account access and prepare a free email provider. This corrects the approved confirmed-email design; verification and UUID ownership remain mandatory.

Evidence: local Supabase captures emails in Mailpit instead of sending to personal inboxes. The existing UI does not distinguish that delivery mode. Docker and application processes stopped after the earlier handoff; ignored environment files lack current Auth settings, so a normal restart cannot reproduce the configured preview. The screenshot refers to old commit5d5ac15; currentd5effe3 CI passed all jobs.

Requirements: explicitly explain local inbox delivery and provide its link only when server configuration and both origins are loopback. SMTP mode must never advertise Mailpit. Add guarded, non-enumerating confirmation resend with the existing PKCE callback, validation, no-store and HTTP-only cookies. Preserve pending-account denial, recovery, logout and all trade permissions. Existing registrations/business data survive. No auto-confirm, demo identity, hosted migration or deployment.

Prepare Brevo Free SMTP (300 daily sends, verified2026-10-13 from official pricing). Account creation, sender/domain verification and the actual SMTP key require the user. Store secrets only in ignored local files. A local configuration tool validates selected project identity, writes only the SMTP config section using environment references, preserves all other Auth settings and backs up before changes. Missing credentials must cause a clean error, never silent Mailpit fallback. Real external receipt remains unverified until provider credentials and sender activation are supplied.

Persist the reviewed local runtime configuration and offer a repeatable Windows start command with explicit local database/provider validation, no migrations, no arbitrary process termination and no secret output. Restore the retained database/provider; preserve old environment configuration in private backups.

Acceptance: failing regressions for local/SMTP/hosted inbox hints, guarded resend/PKCE/rate-limit behavior, readable responsive feedback and safe runtime/SMTP configuration. Full unit/UI/build checks; actual local signup, resend, confirmation, login, recovery and private trade rehearsal. No credential-bearing captures. Record current CI and external delivery gate honestly.

Real-inbox rehearsal: the user received confirmation, opened it in a different browser and then encountered invalid credentials. Preserve PKCE and generic account-error privacy. Explain the same-browser requirement on initial signup and place password recovery beside the failed-login feedback before confirmation resend, preserving the entered email. No personal password/account change is performed by the agent.

Invalid browser email callbacks return to the existing sign-in screen with a fixed generic explanation and recovery actions, rather than displaying raw JSON. Non-HTML clients keep the existing400 error response; no invalid callback creates a session or carries provider details, authorization codes or unsafe destinations into the recovery URL.
