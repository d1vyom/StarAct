"""Database engine/session for StarAct.

Uses Postgres when DATABASE_URL is set (Supabase/Neon per user decision),
falls back to a zero-setup SQLite file for instant local demo.
"""
from collections.abc import Generator

from sqlmodel import Session, SQLModel, create_engine

from app.config import settings


def _database_url() -> str:
    if settings.database_url:
        url = settings.database_url
        # Normalize schemes: legacy postgres:// → postgresql://, and force
        # the psycopg3 driver (psycopg[binary] is what we install).
        if url.startswith("postgres://"):
            url = url.replace("postgres://", "postgresql://", 1)
        if url.startswith("postgresql://"):
            url = url.replace("postgresql://", "postgresql+psycopg://", 1)
        return url
    return "sqlite:///./staract.db"


def _engine_kwargs(url: str) -> dict:
    if url.startswith("sqlite"):
        # SQLite needs check_same_thread=False under FastAPI's threadpool
        return {"connect_args": {"check_same_thread": False}, "echo": False}
    return {"pool_pre_ping": True, "pool_size": 5, "max_overflow": 10, "echo": False}


engine = create_engine(_database_url(), **_engine_kwargs(_database_url()))


def create_db_and_tables() -> None:
    """Create tables from SQLModel metadata (Alembic in production later)."""
    SQLModel.metadata.create_all(engine)


def get_session() -> Generator[Session, None, None]:
    with Session(engine) as session:
        yield session
