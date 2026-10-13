# StarAct verification email setup

Local Mailpit captures verification/recovery messages at http://127.0.0.1:54324. It does not send to personal inboxes. The account screen identifies this mode. Email confirmation remains required; no automatic verification or demo account is used.

## Free external email provider

Brevo Free includes300 daily sends with transactional email, verified2026-10-13 against [official pricing](https://help.brevo.com/hc/en-us/articles/208589409-About-Brevo-s-pricing-plans). Signup, resend and recovery share this quota with other email use;300 sends does not guarantee300 registrations. Provider activation, verified sender/domain, throttling and recipient filtering also affect delivery.

Create a [free Brevo account](https://onboarding.brevo.com/account/register). Choose **I don't have a website** if the project is still local. No StarAct deployment is required for preparing this integration. In Settings → Senders, Domains & IPs, verify a sender address. Authenticate a domain you control for reliable delivery; do not invent a website/domain. Brevo may require transactional-account activation before it accepts SMTP messages.

Copy config/smtp.env.example to the ignored root .env.smtp.local, then fill:

```env
STARACT_SMTP_HOST=smtp-relay.brevo.com
STARACT_SMTP_PORT=587
STARACT_SMTP_USER=the Login shown in Brevo SMTP settings
STARACT_SMTP_PASSWORD=the SMTP key generated for StarAct
STARACT_SMTP_FROM=your verified sender email
STARACT_SMTP_SENDER_NAME=StarAct
```

The SMTP Login is shown under Settings → SMTP & API → SMTP. The password is an SMTP key, not an API key or your Brevo account password. Store only in the ignored file; never paste credentials into chat, source, screenshots or browser code. See [Brevo SMTP keys](https://help.brevo.com/hc/en-us/articles/7959631848850-Create-and-manage-your-SMTP-keys) and [SMTP troubleshooting](https://help.brevo.com/hc/en-us/articles/115000188150-Troubleshooting-Issues-with-Brevo-SMTP).

If login is rejected with525 Unauthorized IP address, open Settings → Security → Authorized IPs and approve only the recognized outgoing IP for this computer's SMTP attempt. Brevo can also send a security email for the blocked attempt. Keep IP protection enabled. The authorized IP list is shared across API/SMTP keys; review the exact entry before approving it. See [Brevo IP security](https://help.brevo.com/hc/en-us/articles/5740111683858-Authorize-and-block-IP-addresses-for-API-and-SMTP-security).

## Apply to the selected local provider

This checkout's ignored .local/preview.json selects the retained local database, local Auth project and private team-token file. It is machine-specific and is not a distribution template. A fresh checkout requires explicit local database/provider initialization and Alembic migration review; the start script never creates or migrates a database.

From the repository root, after building frontend:

```powershell
# Start the retained local platform and configure real SMTP.
pwsh -NoProfile -File scripts/start-local.ps1 -Restart -EnableSmtp
```

The script validates credentials before stopping its own previously recorded processes. It backs up the selected Auth configuration, changes only auth.email.smtp using environment references, and restarts the same local project with data retained. Confirmation, signing keys, redirects and UUID ownership remain unchanged. Missing/invalid SMTP settings fail explicitly; there is no silent Mailpit fallback. Logs and runtime state remain ignored in .local/. Foreign/hosted database targets and unowned occupied ports are refused.

Without SMTP configured, start with `pwsh -NoProfile -File scripts/start-local.ps1`; verification goes to the local inbox. Once SMTP is enabled, continue using -EnableSmtp so the provider can load its private credentials.

Register using an inbox you control, wait for the message and check Spam/Junk. Use **Resend confirmation email** if needed, respecting the one-minute normal provider cooldown. Open the latest link in the same browser that requested it; PKCE binds the flow to that browser. Verify confirmed login, password recovery and logout. Provider acceptance alone does not prove inbox receipt; record real receipt and callback completion before calling external delivery ready. If you opened a confirmation link in another browser, the address may already be confirmed even though automatic sign-in failed. Try ordinary email/password login first. Links are single-use; repeatedly opening an old link can return an incomplete or expired-link error. If your account remains unconfirmed, request the latest link and open it in the same browser/profile that requested it. Use password recovery if you cannot log in with the registered password.

## Hosted release

Local SMTP configuration does not update hosted Supabase. Separately review the hosted target and configure its custom SMTP, confirmation, signing/redirect settings and Google-disabled state. Never copy service-role/signing keys into the frontend. No migration/deployment is authorized by this setup. See [Supabase SMTP](https://supabase.com/docs/guides/auth/auth-smtp).
