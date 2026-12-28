import os

# Configure before the app is imported, so nothing touches a real database file.
os.environ["ENVIRONMENT"] = "test"
os.environ["DATABASE_URL"] = "sqlite://"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.deps import login_limiter
from app.db import Base, get_db
from app.main import app

PASSWORD = "correct-horse-battery"


@pytest.fixture
def db_session():
    # One in-memory database per test; StaticPool shares the single connection across threads.
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    TestingSession = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    yield TestingSession
    engine.dispose()


@pytest.fixture
def client(db_session):
    def override_get_db():
        db = db_session()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    login_limiter.clear()
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def register_and_login(client: TestClient, email: str = "ada@example.com") -> dict[str, str]:
    r = client.post("/auth/register", json={"email": email, "password": PASSWORD, "full_name": "Ada"})
    assert r.status_code == 201, r.text
    r = client.post("/auth/login", data={"username": email, "password": PASSWORD})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture
def auth(client) -> dict[str, str]:
    return register_and_login(client)


@pytest.fixture
def make_app(client, auth):
    def _make(**overrides):
        body = {"company": "Acme", "role": "Backend Engineer", **overrides}
        r = client.post("/applications", json=body, headers=auth)
        assert r.status_code == 201, r.text
        return r.json()

    return _make
