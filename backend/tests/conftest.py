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

os.environ['DATABASE_URL'] = f"sqlite:///{Path(tempfile.gettempdir()) / ('staract-pytest-' + uuid4().hex + '.db')}"
os.environ['ALLOW_SQLITE'] = 'true'
os.environ['ADMIN_TOKEN'] = 'isolated-pytest-admin'
os.environ['DEMO_AUTH'] = 'true'
os.environ['OPENAI_API_KEY'] = ''

from app.core.db import get_session  # noqa: E402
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
    from app.api.deps import require_user
    from app.services.identity import Principal
    @contextmanager
    def signed_in(user_id):
        previous = app.dependency_overrides.get(require_user)
        app.dependency_overrides[require_user] = lambda: Principal(user_id)
        try:
            yield client
        finally:
            if previous:
                app.dependency_overrides[require_user] = previous
            else:
                app.dependency_overrides.pop(require_user, None)
    return signed_in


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
