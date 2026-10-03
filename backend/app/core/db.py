"""Database engine/session — Supabase Postgres + pgvector ready."""

from collections.abc import Generator

from sqlmodel import Session, SQLModel, create_engine

from app.core.config import settings


def _database_url() -> str:
    url = settings.database_url.strip()
    if url:
        if url.startswith("postgres://"):
            url = url.replace("postgres://", "postgresql://", 1)
        if url.startswith("postgresql://") and "+psycopg" not in url:
            url = url.replace("postgresql://", "postgresql+psycopg://", 1)
        return url
    if settings.allow_sqlite:
        return "sqlite:///./staract.db"
    raise RuntimeError(
        "DATABASE_URL is not set. Add your Supabase pooled URI to backend/.env "
        "(see .env.example). For offline dev set ALLOW_SQLITE=true."
    )


def _engine_kwargs(url: str) -> dict:
    if url.startswith("sqlite"):
        return {"connect_args": {"check_same_thread": False}, "echo": False}
    return {
        "pool_pre_ping": True,
        "pool_size": 5,
        "max_overflow": 10,
        "echo": False,
        # Supabase's transaction pooler (port 6543) multiplexes many clients onto
        # one Postgres backend. Server-side prepared statements created by one
        # client then collide with the next ("prepared statement _pg3_0 already
        # exists"), so psycopg3 must not prepare. prepare_threshold=None disables it.
        "connect_args": {"prepare_threshold": None},
    }


def get_engine():
    url = _database_url()
    return create_engine(url, **_engine_kwargs(url))


engine = None


def _get_engine():
    global engine
    if engine is None:
        engine = get_engine()
    return engine


def create_db_and_tables() -> None:
    from app import models  # noqa: F401 — register tables

    eng = _get_engine()
    if str(eng.url).startswith("postgresql"):
        try:
            with eng.connect() as conn:
                conn.exec_driver_sql("CREATE EXTENSION IF NOT EXISTS vector")
                conn.commit()
        except Exception:
            pass
    SQLModel.metadata.create_all(eng)


def get_session() -> Generator[Session, None, None]:
    with Session(_get_engine()) as session:
        yield session
