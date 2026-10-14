import importlib.util
import sys
from pathlib import Path

import pytest
from sqlalchemy import text
from sqlmodel import SQLModel, create_engine

from app.models import PhoneSession, utcnow
from app.core.db import _engine_kwargs

spec = importlib.util.spec_from_file_location('cleanup', Path(__file__).parents[1] / 'scripts/purge_db.py')
cleanup = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cleanup)


def test_cleanup_requires_explicit_target(monkeypatch):
    monkeypatch.setattr(sys, 'argv', ['purge_db.py'])
    if hasattr(cleanup, 'dotenv_values'):
        monkeypatch.setattr(cleanup, 'dotenv_values', lambda *_: {'DATABASE_URL': 'postgresql://localhost/never-connect'})
        monkeypatch.setattr(cleanup.psycopg, 'connect', lambda *_a, **_k: pytest.fail('Implicit target attempted a connection'))
    with pytest.raises(SystemExit) as error:
        cleanup.main()
    assert error.value.code == 2


def test_cleanup_refuses_remote_without_opt_in(monkeypatch):
    monkeypatch.setattr(sys, 'argv', ['purge_db.py', '--database-url', 'postgresql://user:private@remote.invalid/staract'])
    if hasattr(cleanup, 'dotenv_values'):
        monkeypatch.setattr(cleanup, 'dotenv_values', lambda *_: {})
    with pytest.raises(SystemExit) as error:
        cleanup.main()
    assert error.value.code == 2


def test_cleanup_process_url_never_reads_dotenv(tmp_path, monkeypatch):
    target = tmp_path / 'explicit.db'
    monkeypatch.setenv('DATABASE_URL', 'postgresql://ignored.invalid/private')
    monkeypatch.setattr(sys, 'argv', ['purge_db.py', '--database-url', f'sqlite:///{target}'])
    if hasattr(cleanup, 'dotenv_values'):
        monkeypatch.setattr(cleanup, 'dotenv_values', lambda *_: pytest.fail('Read .env instead of explicit target'))
    assert cleanup.main() == 0


def test_cleanup_deletes_all_app_rows_preserves_alembic_version(tmp_path, monkeypatch):
    target = tmp_path / 'cleanup.db'
    engine = create_engine(f'sqlite:///{target}')
    SQLModel.metadata.create_all(engine)
    with engine.begin() as conn:
        conn.execute(text('CREATE TABLE alembic_version (version_num varchar(32))'))
        conn.execute(text("INSERT INTO alembic_version VALUES ('baseline')"))
        conn.execute(PhoneSession.__table__.insert().values(phone='9876543210', token_hash='test-only', role='workspace', expires_at=utcnow(), created_at=utcnow()))
    monkeypatch.setattr(sys, 'argv', ['purge_db.py', '--database-url', f'sqlite:///{target}', '--execute', '--confirm', 'cleanup.db'])
    if hasattr(cleanup, 'dotenv_values'):
        monkeypatch.setattr(cleanup, 'dotenv_values', lambda *_: {})
    assert cleanup.main() == 0
    with engine.connect() as conn:
        assert conn.scalar(text('SELECT count(*) FROM phonesession')) == 0
        assert conn.scalar(text('SELECT version_num FROM alembic_version')) == 'baseline'
    engine.dispose()


def test_cleanup_dry_run_does_not_delete(tmp_path, monkeypatch):
    target = tmp_path / 'dry.db'
    engine = create_engine(f'sqlite:///{target}')
    SQLModel.metadata.create_all(engine)
    with engine.begin() as conn:
        conn.execute(PhoneSession.__table__.insert().values(phone='9876543210', token_hash='dry-only', role='workspace', expires_at=utcnow(), created_at=utcnow()))
    monkeypatch.setattr(sys, 'argv', ['purge_db.py', '--database-url', f'sqlite:///{target}'])
    if hasattr(cleanup, 'dotenv_values'):
        monkeypatch.setattr(cleanup, 'dotenv_values', lambda *_: {})
    assert cleanup.main() == 0
    with engine.connect() as conn:
        assert conn.scalar(text('SELECT count(*) FROM phonesession')) == 1
    engine.dispose()


def test_cleanup_active_photo_cycle_preserves_migration_history(migration_db, monkeypatch):
    from sqlalchemy.engine import make_url
    from sqlmodel import Session
    from app.models import RFQ, PostPhotoAsset
    engine, upgrade = migration_db
    upgrade()
    with Session(engine) as session:
        row = RFQ(description='Disposable photo cleanup example')
        session.add(row); session.commit(); session.refresh(row)
        asset = PostPhotoAsset(post_id=row.id, object_key='isolated/cover.webp', width=1,
            height=1, byte_size=10, state='active', lease_until=utcnow())
        session.add(asset); session.commit()
        row.photo_asset_id=asset.id; session.add(row); session.commit()
    url = engine.url.render_as_string(hide_password=False)
    name = Path(make_url(url).database).name
    monkeypatch.setattr(sys, 'argv', ['purge_db.py', '--database-url', url, '--execute', '--confirm', name])
    assert cleanup.main() == 0
    with engine.connect() as conn:
        assert conn.scalar(text('SELECT count(*) FROM rfq')) == 0
        assert conn.scalar(text('SELECT count(*) FROM postphotoasset')) == 0
        assert conn.scalar(text('SELECT version_num FROM alembic_version')) == 'c1014a000007'


def test_pooler_prepared_statements_disabled():
    assert _engine_kwargs('postgresql+psycopg://localhost/test')['connect_args']['prepare_threshold'] is None


def test_alembic_transaction_pooler_options(monkeypatch):
    import runpy
    from contextlib import nullcontext
    from types import SimpleNamespace
    from alembic import context
    import sqlalchemy

    captured = {}

    def engine_factory(section, **kwargs):
        captured.update(kwargs)
        return SimpleNamespace(connect=lambda: nullcontext(object()), dispose=lambda: None)

    monkeypatch.setenv('DATABASE_URL', 'postgresql+psycopg://localhost/disposable')
    monkeypatch.setattr(sqlalchemy, 'engine_from_config', engine_factory)
    monkeypatch.setattr(context, 'config', SimpleNamespace(config_file_name=None, config_ini_section='alembic', get_section=lambda *_: {}), raising=False)
    monkeypatch.setattr(context, 'is_offline_mode', lambda: False)
    monkeypatch.setattr(context, 'configure', lambda **_: None)
    monkeypatch.setattr(context, 'begin_transaction', lambda: nullcontext())
    monkeypatch.setattr(context, 'run_migrations', lambda: None)
    monkeypatch.setattr(context, 'get_x_argument', lambda **_: {})
    runpy.run_path(str(Path(__file__).parents[1] / 'alembic/env.py'))
    assert captured.get('connect_args', {}).get('prepare_threshold', 'missing') is None
