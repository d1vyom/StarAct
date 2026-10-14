#!/usr/bin/env python3
"""Inspect an explicitly selected database; deletion requires execute + confirmation.

No settings or .env fallback is used. Example (disposable local target only):
python scripts/purge_db.py --database-url sqlite:///C:/Temp/test.db
python scripts/purge_db.py --database-url sqlite:///C:/Temp/test.db --execute --confirm test.db
"""
import argparse
import sys
from pathlib import Path

from sqlalchemy import MetaData, create_engine, delete, func, select, update
from sqlalchemy.sql.ddl import sort_tables
from sqlalchemy.engine import make_url
from sqlmodel import SQLModel

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app import models  # noqa: E402,F401 — metadata, no application settings


def validate_cleanup_target(url: str, allow_remote: bool = False) -> str:
    target = make_url(url.replace("postgres://", "postgresql://", 1))
    if target.get_backend_name() not in {"sqlite", "postgresql"}:
        raise ValueError("Only SQLite or PostgreSQL targets are supported")
    if not target.database or target.database == ":memory:":
        raise ValueError("An explicit database file or name is required")
    if target.get_backend_name() != "sqlite" and target.host not in {"localhost", "127.0.0.1", "::1"} and not allow_remote:
        raise ValueError("Remote cleanup requires --allow-remote and a separately verified backup")
    if target.drivername == "postgresql":
        target = target.set(drivername="postgresql+psycopg")
    return target.render_as_string(hide_password=False)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--database-url", required=True)
    parser.add_argument("--allow-remote", action="store_true")
    parser.add_argument("--execute", action="store_true")
    parser.add_argument("--confirm", default="")
    args = parser.parse_args()
    try:
        url = validate_cleanup_target(args.database_url, args.allow_remote)
    except Exception:
        parser.error("Invalid or remote target; supply an explicit supported URL and opt in to remote access when intended")
    target = make_url(url)
    database_name = Path(target.database).name
    if args.execute and args.confirm != database_name:
        parser.error("--execute requires --confirm with the exact database file/name")
    options = {"connect_args": {"prepare_threshold": None}} if target.get_backend_name() == "postgresql" else {}
    engine = create_engine(url, **options)
    try:
        metadata = MetaData()
        with engine.begin() as conn:
            metadata.reflect(conn)
            # The current-photo reference is cleared explicitly before deletion.
            ordered = sort_tables(metadata.tables.values(), skip_fn=lambda fk:
                fk.parent.table.name == 'rfq' and fk.parent.name == 'photo_asset_id')
            tables = [table for table in reversed(ordered) if table.name in SQLModel.metadata.tables]
            counts = {table.name: conn.scalar(select(func.count()).select_from(table)) for table in tables}
            print("Target database:", database_name)
            for name, count in counts.items():
                print(f"  {name}: {count}")
            if args.execute:
                posts = metadata.tables.get('rfq')
                if posts is not None and 'photo_asset_id' in posts.c:
                    conn.execute(update(posts).values(photo_asset_id=None))
                for table in tables:
                    conn.execute(delete(table))
                print("Deleted application rows transactionally; migration history preserved.")
            else:
                print("Dry run: no rows deleted. Use --execute with --confirm to delete.")
    finally:
        engine.dispose()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
