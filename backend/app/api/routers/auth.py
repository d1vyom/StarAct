import random
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from app.core.config import settings
from app.core.db import get_session
from app.models import OtpCode
from app.schemas import OTPRequest, OTPVerify, SessionInfo

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/request-otp")
def request_otp(payload: OTPRequest, session: Session = Depends(get_session)) -> dict:
    code = f"{random.randint(100000, 999999)}"
    session.add(
        OtpCode(
            phone=payload.phone,
            code=code,
            expires_at=datetime.now(timezone.utc) + timedelta(minutes=10),
        )
    )
    session.commit()
    if settings.demo_auth:
        return {"message": "OTP generated (dev mode)", "demo_code": code}
    return {"message": "OTP sent"}


@router.post("/verify-otp", response_model=SessionInfo)
def verify_otp(payload: OTPVerify, session: Session = Depends(get_session)) -> SessionInfo:
    row = session.exec(
        select(OtpCode).where(OtpCode.phone == payload.phone).order_by(OtpCode.created_at.desc())
    ).first()
    now = datetime.now(timezone.utc)
    if not row or row.code != payload.code or row.expires_at.replace(tzinfo=timezone.utc) < now:
        raise HTTPException(status_code=400, detail="Invalid or expired OTP")
    session.delete(row)
    session.commit()
    return SessionInfo(phone=payload.phone, role="buyer")
