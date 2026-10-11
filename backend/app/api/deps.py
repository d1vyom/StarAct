"""Shared request dependencies."""

from secrets import compare_digest

from fastapi import Header, HTTPException

from app.core.config import settings
from app.core.db import get_session
from app.services.identity import Principal, verify_access_token

__all__ = ["get_session", "require_admin", "assert_admin", "require_user"]


def require_user(authorization: str | None = Header(default=None)) -> Principal:
    if not authorization or not authorization.startswith('Bearer '):
        raise HTTPException(status_code=401, detail='Sign in to continue')
    return verify_access_token(authorization[7:])


def optional_user(authorization: str | None = Header(default=None)) -> Principal | None:
    return require_user(authorization) if authorization else None


def assert_admin(token: str | None) -> None:
    """Imperative form — for routes where the check is conditional on a query param."""
    if not settings.admin_token or not token or not compare_digest(token.encode(), settings.admin_token.encode()):
        raise HTTPException(status_code=401, detail="Admin token required")


def require_admin(x_admin_token: str | None = Header(default=None, alias="X-Admin-Token")) -> None:
    """Dependency form — for routes that are always admin-only."""
    assert_admin(x_admin_token)
