"""Tests own their database; never fall back to the developer's .env."""
import os
import tempfile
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
def db():
    engine = create_engine('sqlite://', connect_args={'check_same_thread': False}, poolclass=StaticPool)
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
