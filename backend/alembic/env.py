"""Alembic environment for StarAct.

Requires DATABASE_URL explicitly in the process environment, before settings load .env.
Hosted upgrades additionally require -x allow_remote=true and
-x backup_reference=<confirmed-backup>. API and migrations share pooler options.

NOTE: the URL is deliberately NOT put through `config.set_main_option` —
Supabase passwords routinely contain `%` (e.g. `%40` for `@`), which explodes
ConfigParser interpolation. The engine is built directly from the settings.
"""

from logging.config import fileConfig
import os

# Capture BEFORE app settings loads .env. Only process selection is authoritative.
selected_url = os.environ.get("DATABASE_URL")

from alembic import context
from sqlalchemy import engine_from_config, pool

from app import models  # noqa: F401 — register SQLModel tables on the metadata
from app.core.db import _engine_kwargs
from scripts.check_migration_target import check_migration_target

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# Single source of truth for schema: SQLModel.metadata.
target_metadata = models.SQLModel.metadata


def migration_url():
    options = context.get_x_argument(as_dictionary=True)
    return check_migration_target(selected_url, options.get('allow_remote') == 'true', options.get('backup_reference', ''))


def run_migrations_offline() -> None:
    """Emit SQL to stdout without a DBAPI (alembic upgrade --sql)."""
    context.configure(
        url=migration_url(),
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        compare_type=True,
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """Run migrations with a real connection."""
    section = config.get_section(config.config_ini_section, {})
    # Injected programmatically — engine_from_config does NOT apply
    # ConfigParser interpolation, so the URL needs no % escaping.
    section["sqlalchemy.url"] = migration_url()
    options = _engine_kwargs(section["sqlalchemy.url"])
    options.pop("pool_size", None)
    options.pop("max_overflow", None)
    connectable = engine_from_config(
        section,
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
        **options,
    )
    try:
        with connectable.connect() as connection:
            context.configure(
                connection=connection,
                target_metadata=target_metadata,
                compare_type=True,
            )
            with context.begin_transaction():
                context.run_migrations()
    finally:
        connectable.dispose()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
