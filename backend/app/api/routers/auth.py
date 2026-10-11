"""Phone authentication — OTP issue/verify + hashed bearer sessions.

Workspaces (`/supplier`, `/transport`) require proving ownership of the phone
they registered with. The flow:

1. `POST /api/auth/request-otp` — rate-limited per phone; the code is stored and
   sent via the configured `sms_provider` (demo sends nothing; the code appears
   in the response only while `DEMO_AUTH=true`).
2. `POST /api/auth/verify-otp` — code checked, session row created, raw token
   returned once. It is stored hashed; only the hash ever lives in the DB.
3. Workspaces present `X-Session-Token: <token>`; `require_phone_session`
   (api/deps.py) resolves it back to a normalized phone.

The raw token is a 32-byte URL-safe secret; the hash is SHA-256. This means a
database leak does not yield usable session credentials.
"""

import hashlib
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from sqlmodel import Session, func, select

from app.core.config import settings
from app.core.db import get_session
from app.models import OtpCode, PhoneSession
from app.schemas import OTPRequest, OTPVerify, SessionInfo
from app.services.phone import normalize_phone
from app.services.sms import get_sms_sender
from app.api.deps import require_user
from app.services.identity import Principal

router = APIRouter(prefix="/api/auth", tags=["auth"])

@router.get('/me')
def managed_identity(principal: Principal = Depends(require_user)):
    return {'user_id': str(principal.user_id)}

OTP_TTL_MINUTES = 10
SESSION_TTL_HOURS = 12

# Throttling: at most 3 codes per phone per 15 minutes, and a 45-second gap
# between consecutive sends. These are cheap DB counts, not in-memory state, so
# they survive restarts and work across workers.
OTP_WINDOW_MINUTES = 15
OTP_MAX_PER_WINDOW = 3
OTP_RESEND_GAP_SECONDS = 45


def _hash_token(raw: str) -> str:
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


@router.post("/request-otp")
def request_otp(payload: OTPRequest, session: Session = Depends(get_session)) -> dict:
    phone = normalize_phone(payload.phone)
    if len(phone) != 10:
        raise HTTPException(status_code=400, detail="Enter a valid 10-digit phone number")

    now = _utcnow()
    window_start = now - timedelta(minutes=OTP_WINDOW_MINUTES)

    recent = session.exec(
        select(OtpCode).where(OtpCode.phone == phone, OtpCode.created_at >= window_start)
    ).all()
    if len(recent) >= OTP_MAX_PER_WINDOW:
        raise HTTPException(
            status_code=429,
            detail=f"Too many codes requested. Try again after {OTP_WINDOW_MINUTES} minutes.",
        )
    if recent:
        newest = max(recent, key=lambda r: r.created_at)
        gap = (now - newest.created_at).total_seconds()
        if gap < OTP_RESEND_GAP_SECONDS:
            raise HTTPException(
                status_code=429,
                detail=f"Please wait {int(OTP_RESEND_GAP_SECONDS - gap) + 1}s before requesting another code.",
            )

    code = f"{secrets.randbelow(900000) + 100000}"
    expires_at = now + timedelta(minutes=OTP_TTL_MINUTES)
    session.add(OtpCode(phone=phone, code=code, expires_at=expires_at))
    session.commit()

    # Delivery must never raise to the caller — a provider outage must not
    # reveal whether a phone is registered, nor 500 the login screen.
    sent = False
    if not settings.demo_auth:
        sent = get_sms_sender().send_otp(phone, code)

    if settings.demo_auth:
        return {
            "message": "OTP generated (dev mode)",
            "demo_code": code,
            "expires_in_minutes": OTP_TTL_MINUTES,
        }
    return {
        "message": "OTP sent" if sent else "If the number is reachable, an OTP has been sent",
        "expires_in_minutes": OTP_TTL_MINUTES,
    }


@router.post("/verify-otp", response_model=SessionInfo)
def verify_otp(payload: OTPVerify, session: Session = Depends(get_session)) -> SessionInfo:
    phone = normalize_phone(payload.phone)
    row = session.exec(
        select(OtpCode).where(OtpCode.phone == phone).order_by(OtpCode.created_at.desc())
    ).first()
    now = _utcnow()
    if not row or row.code != payload.code.strip():
        raise HTTPException(status_code=400, detail="Invalid or expired OTP")
    if row.expires_at.replace(tzinfo=timezone.utc) < now:
        raise HTTPException(status_code=400, detail="Invalid or expired OTP")

    session.delete(row)

    raw_token = secrets.token_urlsafe(32)
    session.add(
        PhoneSession(
            phone=phone,
            token_hash=_hash_token(raw_token),
            role="workspace",
            expires_at=now + timedelta(hours=SESSION_TTL_HOURS),
        )
    )
    session.commit()
    return SessionInfo(phone=phone, role="workspace", token=raw_token)


@router.get("/session")
def whoami(
    x_session_token: str | None = Header(default=None, alias="X-Session-Token"),
    session: Session = Depends(get_session),
) -> SessionInfo:
    """Validate a session token and return the phone it belongs to."""
    if not x_session_token:
        raise HTTPException(status_code=401, detail="Session token required")
    info = require_phone_session(x_session_token=x_session_token, session=session)
    return SessionInfo(phone=info.phone, role=info.role, token=None)


def require_phone_session(
    x_session_token: str | None = Header(default=None, alias="X-Session-Token"),
    session: Session = Depends(get_session),
):
    """FastAPI dependency — resolves the caller's proven phone or raises 401."""
    if not x_session_token:
        raise HTTPException(status_code=401, detail="Sign in with your phone number to continue")
    token_hash = _hash_token(x_session_token)
    row = session.exec(
        select(PhoneSession).where(PhoneSession.token_hash == token_hash)
    ).first()
    if not row or row.expires_at.replace(tzinfo=timezone.utc) < _utcnow():
        raise HTTPException(status_code=401, detail="Session expired. Sign in again.")
    return row


# Cleanup helper used by tests/scripts; expired sessions are harmless but should
# not accumulate forever. Wired as a background task by callers that care.
def purge_expired_sessions(session: Session) -> int:
    result = session.exec(
        select(PhoneSession).where(PhoneSession.expires_at < _utcnow())
    ).all()
    for row in result:
        session.delete(row)
    session.commit()
    return len(result)
