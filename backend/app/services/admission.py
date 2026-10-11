"""Transactional database admission counters, shared by all API processes."""
import time
from uuid import UUID
from fastapi import HTTPException
from sqlmodel import Session
from app.models import AdmissionWindow


def consume_quota(session: Session, user_id: UUID, action: str, limit: int, window_seconds: int) -> None:
    now = int(time.time()); start = now // window_seconds * window_seconds
    if session.get_bind().dialect.name == 'postgresql':
        from sqlalchemy.dialects.postgresql import insert
    else:
        from sqlalchemy.dialects.sqlite import insert
    table = AdmissionWindow.__table__
    statement = insert(table).values(user_id=user_id, action=action, window_start=start, count=1)
    statement = statement.on_conflict_do_update(index_elements=['user_id','action','window_start'],
        set_={'count': table.c.count + 1}, where=table.c.count < limit).returning(table.c.count)
    if session.execute(statement).scalar_one_or_none() is None:
        raise HTTPException(429, 'Please wait before trying this action again.', headers={'Retry-After': str(start + window_seconds - now)})
