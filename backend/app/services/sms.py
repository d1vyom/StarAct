"""Pluggable SMS delivery for OTP codes.

The default provider is `demo` — it sends nothing and logs the code, which pairs
with `DEMO_AUTH=true` (the code is returned in the API response for local dev).

Wiring a real provider later is an adapter, not a redesign:

- **Twilio**: implement `SMSSender` against the Twilio REST API using the
  `TWILIO_*` settings that already exist in `core/config.py`.
- **Firebase Phone Auth**: free for the auth *service*, but SMS delivery sits on
  the Blaze (pay-as-you-go) plan and Firebase verifies *client-side* (the web
  app talks to Firebase directly, then the backend should verify the returned
  ID token via `firebase-admin`). That is a different trust model: the backend
  would stop generating OTPs and instead validate Firebase ID tokens in
  `require_phone_session`. Managed Supabase Auth replaces this legacy adapter in the approved cutover.

Nothing in here runs long work inline — sending is a fast HTTP call; if a
provider later needs queuing, move it into `app/tasks.py` (Celery-shaped).

Slow/external calls must never block the request cycle longer than a provider
timeout; each send is bounded and failures degrade to the demo log, never a 500
that would leak whether a phone number is registered.
"""

import logging

from app.core.config import settings

logger = logging.getLogger("staract.sms")


class SMSSender:
    """Interface for OTP delivery. `send` must never raise to the caller."""

    def send_otp(self, phone: str, code: str) -> bool:
        raise NotImplementedError


class DemoSMS(SMSSender):
    """Default. Sends nothing — the code surfaces via DEMO_AUTH in the API."""

    def send_otp(self, phone: str, code: str) -> bool:
        logger.info("DEMO SMS (not sent): otp for %s → %s", phone, code)
        return True


class TwilioSMS(SMSSender):
    """Twilio adapter — enable by setting TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN
    and TWILIO_FROM_NUMBER, and set `sms_provider = "twilio"`.

    Kept as a documented stub until credentials exist: importing twilio at
    module import time would make it a hard dependency for every dev machine.
    """

    def send_otp(self, phone: str, code: str) -> bool:
        if not (settings.twilio_account_sid and settings.twilio_auth_token and settings.twilio_from_number):
            logger.error("sms_provider=twilio but TWILIO_* settings are incomplete")
            return False
        try:
            import httpx

            resp = httpx.post(
                f"https://api.twilio.com/2010-04-01/Accounts/{settings.twilio_account_sid}/Messages.json",
                auth=(settings.twilio_account_sid, settings.twilio_auth_token),
                data={
                    "From": settings.twilio_from_number,
                    "To": phone,
                    "Body": f"StarAct: your verification code is {code}. Valid for 10 minutes.",
                },
                timeout=15,
            )
            return resp.status_code in (200, 201)
        except Exception:  # noqa: BLE001 — delivery must not break the request
            logger.exception("twilio send failed for %s", phone)
            return False


def get_sms_sender() -> SMSSender:
    """Resolve the configured provider. Unknown names fall back to demo."""
    provider = (settings.sms_provider or "demo").strip().lower()
    if provider == "twilio":
        return TwilioSMS()
    if provider != "demo":
        logger.warning("unknown sms_provider %r — falling back to demo", provider)
    return DemoSMS()
