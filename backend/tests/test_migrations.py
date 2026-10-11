import os
from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, inspect, text

from app.core.config import settings
from app.core.db import _engine_kwargs

BASELINE = 'a1b2c3d4e5f6'


@pytest.fixture(params=['sqlite', 'postgres'])
def migration_db(request, tmp_path, monkeypatch):
    admin = None
    name = None
    if request.param == 'sqlite':
        url = f'sqlite:///{tmp_path / "migration.db"}'
    else:
        from sqlalchemy.engine import make_url
        selected = os.environ.get('TEST_POSTGRES_URL')
        if not selected:
            pytest.skip('TEST_POSTGRES_URL not configured for disposable PostgreSQL')
        parsed = make_url(selected)
        assert parsed.host in {'localhost', '127.0.0.1'} and parsed.database == 'staract_test'
        name = 'staract_test_' + uuid4().hex
        admin = create_engine(parsed, isolation_level='AUTOCOMMIT', **_engine_kwargs(str(parsed)))
        with admin.connect() as conn:
            conn.execute(text(f'CREATE DATABASE "{name}"'))
        url = parsed.set(database=name).render_as_string(hide_password=False)
    monkeypatch.setenv('DATABASE_URL', url)
    monkeypatch.setattr(settings, 'database_url', url)
    engine = create_engine(url, **_engine_kwargs(url))
    config = Config('alembic.ini')
    yield engine, lambda revision='head': command.upgrade(config, revision)
    engine.dispose()
    if admin:
        with admin.connect() as conn:
            conn.execute(text(f'DROP DATABASE "{name}" WITH (FORCE)'))
        admin.dispose()


def legacy_rows(engine):
    with engine.begin() as conn:
        conn.execute(text("INSERT INTO business (id,name,phone,created_at) VALUES (7,'Legacy business','9876543210',CURRENT_TIMESTAMP)"))
        conn.execute(text("INSERT INTO rfq (id,buyer_id,phone,created_at) VALUES (8,7,'9876543210',CURRENT_TIMESTAMP)"))
        conn.execute(text('INSERT INTO "order" (id,rfq_id,supplier_id,status,created_at) VALUES (9,8,7,\'in_transit\',CURRENT_TIMESTAMP)'))
        conn.execute(text("INSERT INTO transportpartner (id,name,created_at) VALUES (10,'Legacy vehicle',CURRENT_TIMESTAMP)"))
        conn.execute(text("INSERT INTO booking (id,order_id,transport_partner_id,created_at) VALUES (11,9,10,CURRENT_TIMESTAMP)"))


def test_upgrade_preserves_legacy_rows_and_null_owners(migration_db):
    engine, upgrade = migration_db
    upgrade(BASELINE)
    legacy_rows(engine)
    upgrade()
    with engine.connect() as conn:
        row = conn.execute(text('SELECT id,phone,owner_id,city FROM business')).one()
        assert tuple(row) == (7, '9876543210', None, 'Meerut')
        assert conn.scalar(text('SELECT status FROM "order" WHERE id=9')) == 'in_transit'


def test_fresh_upgrade_has_owner_indexes(migration_db):
    engine, upgrade = migration_db
    upgrade()
    inspector = inspect(engine)
    for table in ['business', 'rfq', 'transportpartner']:
        assert any(index['column_names'] == ['owner_id'] for index in inspector.get_indexes(table))
    assert 'adminaudit' in inspector.get_table_names()


def test_no_phone_owner_backfill(migration_db):
    engine, upgrade = migration_db
    upgrade(BASELINE)
    legacy_rows(engine)
    upgrade()
    with engine.connect() as conn:
        for table in ['business', 'rfq', 'transportpartner']:
            assert conn.scalar(text(f'SELECT owner_id FROM {table} LIMIT 1')) is None


def test_legacy_bookings_require_review(migration_db):
    engine, upgrade = migration_db
    upgrade(BASELINE)
    legacy_rows(engine)
    upgrade()
    with engine.connect() as conn:
        row = conn.execute(text('SELECT status,needs_review,picked_up_at FROM booking WHERE id=11')).one()
        assert row.status == 'legacy_booked' and row.needs_review and row.picked_up_at is None
        assert conn.scalar(text('SELECT needs_review FROM "order" WHERE id=9'))


def test_migration_target_requires_explicit_database(tmp_path, monkeypatch):
    # Settings may know a .env target. Lack of explicit process selection must refuse.
    monkeypatch.setenv('DATABASE_URL', '')
    target = tmp_path / 'must-not-be-created.db'
    monkeypatch.setattr(settings, 'database_url', f'sqlite:///{target}')
    with pytest.raises((RuntimeError, ValueError), match='explicit'):
        command.upgrade(Config('alembic.ini'), 'head')
    assert not target.exists()


def test_hosted_migration_requires_backup_and_opt_in():
    from scripts.check_migration_target import check_migration_target
    target = 'postgresql://user:private@remote.invalid/app'
    for options in [{}, {'allow_remote': True}, {'backup_reference': 'reviewed-backup'}]:
        with pytest.raises(ValueError, match='backup'):
            check_migration_target(target, **options)
    assert check_migration_target(target, True, 'reviewed-backup').startswith('postgresql+psycopg:')


def test_api_startup_never_changes_schema(monkeypatch):
    from fastapi.testclient import TestClient
    from sqlmodel import SQLModel
    from app.main import app
    monkeypatch.setattr(SQLModel.metadata, 'create_all', lambda *_: pytest.fail('Startup mutated schema'))
    with TestClient(app) as client:
        assert client.get('/api/health').status_code == 200


def test_postgres_app_tables_are_closed_to_data_api(migration_db):
    engine, upgrade = migration_db
    if engine.dialect.name != 'postgresql':
        pytest.skip('Postgres privilege semantics')
    with engine.begin() as conn:
        for role in ['anon', 'authenticated']:
            conn.execute(text(f'DO $$ BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname=\'{role}\') THEN CREATE ROLE {role}; END IF; END $$'))
    upgrade(BASELINE)
    with engine.begin() as conn:
        conn.execute(text('GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO anon,authenticated'))
    upgrade()
    with engine.connect() as conn:
        tables = conn.execute(text("SELECT relname,relrowsecurity FROM pg_class JOIN pg_namespace n ON n.oid=relnamespace WHERE n.nspname='public' AND relkind='r' AND relname!='alembic_version'"))
        for table, enabled in tables:
            assert enabled, table
            for role in ['anon', 'authenticated']:
                assert not conn.scalar(text("SELECT has_table_privilege(:role,:table,'SELECT,INSERT,UPDATE,DELETE')"), {'role': role, 'table': f'"{table}"'})
