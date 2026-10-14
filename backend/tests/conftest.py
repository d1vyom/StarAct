"""Tests own their database; never fall back to the developer's .env."""
import os
import tempfile
from contextlib import contextmanager
from pathlib import Path
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlmodel import SQLModel, Session, create_engine
from sqlalchemy.pool import StaticPool
from sqlalchemy import text
from alembic import command
from alembic.config import Config

os.environ['DATABASE_URL'] = f"sqlite:///{Path(tempfile.gettempdir()) / ('staract-pytest-' + uuid4().hex + '.db')}"
os.environ['ALLOW_SQLITE'] = 'true'
os.environ['ADMIN_TOKEN'] = 'isolated-pytest-admin'
os.environ['COMMISSION_RATE'] = '0.10'
os.environ['SUPABASE_URL'] = ''
os.environ['SUPABASE_PUBLISHABLE_KEY'] = ''
os.environ['SUPABASE_STORAGE_KEY'] = ''
os.environ['OPENAI_API_KEY'] = ''

from app.core.db import get_session  # noqa: E402
from app.core.config import settings  # noqa: E402
from app.core.db import _engine_kwargs  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture
def db(monkeypatch):
    engine = create_engine('sqlite://', connect_args={'check_same_thread': False}, poolclass=StaticPool)
    import app.core.db as database
    monkeypatch.setattr(database, 'engine', engine)
    SQLModel.metadata.create_all(engine)
    with Session(engine) as session:
        yield session
    engine.dispose()


@pytest.fixture
def client(db):
    app.dependency_overrides[get_session] = lambda: db
    # No TestClient lifespan: test schema is already initialized in the isolated engine.
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def as_user(client):
    from app.api.deps import require_user, optional_user
    from app.services.identity import Principal
    @contextmanager
    def signed_in(user_id):
        previous = app.dependency_overrides.get(require_user)
        previous_optional = app.dependency_overrides.get(optional_user)
        app.dependency_overrides[require_user] = lambda: Principal(user_id)
        app.dependency_overrides[optional_user] = lambda: Principal(user_id)
        try:
            yield client
        finally:
            if previous:
                app.dependency_overrides[require_user] = previous
            else:
                app.dependency_overrides.pop(require_user, None)
            if previous_optional:
                app.dependency_overrides[optional_user] = previous_optional
            else:
                app.dependency_overrides.pop(optional_user, None)
    return signed_in


@pytest.fixture
def business(db):
    from app.models import Business
    def create(owner, verified=False, type='both', **fields):
        values = dict(owner_id=owner, name='Isolated business', type=type, category='general',
            phone='9876543210', locality='Shastri Nagar', address='Private exact address', gst_number='PRIVATE-GST',
            verification_state='verified' if verified else 'unverified')
        values.update(fields)
        row = Business(**values); db.add(row); db.commit(); db.refresh(row)
        return row
    return create


@pytest.fixture
def post(db):
    from app.models import RFQ
    def create(owner, business, **fields):
        values = dict(owner_id=owner, buyer_id=business.id, business_id=business.id, description='Isolated requirement for business supplies', category='general', status='matched')
        values.update(fields)
        row = RFQ(**values); db.add(row); db.commit(); db.refresh(row)
        return row
    return create


@pytest.fixture
def admin_headers():
    return {'X-Admin-Token': 'isolated-pytest-admin'}


@pytest.fixture
def user_a():
    return uuid4()


@pytest.fixture
def user_b():
    return uuid4()


@pytest.fixture
def user_c():
    return uuid4()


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
