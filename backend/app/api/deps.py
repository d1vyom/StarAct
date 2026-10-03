"""Shared request dependencies."""

from fastapi import Header, HTTPException

from app.core.config import settings
from app.core.db import get_session

__all__ = ["get_session", "require_admin"]


def require_admin(x_admin_token: str | None = Header(default=None, alias="X-Admin-Token")) -> None:
    """Dependency form — for routes that are always admin-only."""
    assert_admin(x_admin_token)
