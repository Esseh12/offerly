from datetime import timedelta

from app.api.deps import login_limiter
from app.core import security
from app.core.config import settings

from .conftest import PASSWORD, register_and_login


def test_register_normalises_email_and_hides_password(client):
    r = client.post("/auth/register", json={"email": "  Ada@Example.com", "password": PASSWORD})
    assert r.status_code == 201
    body = r.json()
    assert body["email"] == "ada@example.com"
    assert "password" not in body and "hashed_password" not in body


def test_duplicate_email_conflicts(client):
    register_and_login(client)
    r = client.post("/auth/register", json={"email": "ADA@example.com", "password": PASSWORD})
    assert r.status_code == 409


def test_short_password_rejected(client):
    r = client.post("/auth/register", json={"email": "a@example.com", "password": "short"})
    assert r.status_code == 422


def test_login_wrong_password(client):
    register_and_login(client)
    r = client.post("/auth/login", data={"username": "ada@example.com", "password": "nope-nope"})
    assert r.status_code == 401


def test_protected_routes_need_a_valid_token(client):
    assert client.get("/users/me").status_code == 401
    assert client.get("/users/me", headers={"Authorization": "Bearer garbage"}).status_code == 401


def test_login_sets_httponly_refresh_cookie(client):
    register_and_login(client)
    r = client.post("/auth/login", data={"username": "ada@example.com", "password": PASSWORD})
    cookie = r.headers["set-cookie"]
    assert settings.refresh_cookie_name in cookie
    assert "httponly" in cookie.lower()
    assert r.json()["expires_in"] == settings.access_token_expire_minutes * 60


def _refresh_with(client, token: str):
    """Call /auth/refresh presenting exactly this token (bypassing the client's cookie jar)."""
    client.cookies.clear()
    return client.post("/auth/refresh", headers={"Cookie": f"{settings.refresh_cookie_name}={token}"})


def test_refresh_rotates_and_detects_reuse(client, monkeypatch):
    monkeypatch.setattr(security, "ROTATION_GRACE", timedelta(0))  # as if the grace window has passed
    register_and_login(client)
    old = client.cookies.get(settings.refresh_cookie_name)

    r = _refresh_with(client, old)
    assert r.status_code == 200
    assert r.json()["access_token"]
    new = r.cookies.get(settings.refresh_cookie_name)
    assert new and new != old

    # Replaying the old (already used) token is treated as theft: every session is revoked...
    assert _refresh_with(client, old).status_code == 401
    # ...including the newest one.
    assert _refresh_with(client, new).status_code == 401


def test_two_tabs_refreshing_at_once_both_succeed(client):
    register_and_login(client)
    token = client.cookies.get(settings.refresh_cookie_name)
    first = _refresh_with(client, token)
    second = _refresh_with(client, token)  # same token, moments later: another tab
    assert first.status_code == 200 and second.status_code == 200
    # Both new tokens keep working.
    assert _refresh_with(client, first.cookies.get(settings.refresh_cookie_name)).status_code == 200
    assert _refresh_with(client, second.cookies.get(settings.refresh_cookie_name)).status_code == 200


def test_refresh_without_cookie(client):
    assert client.post("/auth/refresh").status_code == 401


def test_logout_revokes_refresh_token(client):
    register_and_login(client)
    token = client.cookies.get(settings.refresh_cookie_name)
    assert client.post("/auth/logout").status_code == 204
    assert _refresh_with(client, token).status_code == 401


def test_login_is_rate_limited(client):
    register_and_login(client)
    login_limiter.clear()
    for _ in range(settings.login_rate_limit):
        client.post("/auth/login", data={"username": "ada@example.com", "password": "wrong-pass"})
    r = client.post("/auth/login", data={"username": "ada@example.com", "password": PASSWORD})
    assert r.status_code == 429
    assert int(r.headers["retry-after"]) > 0


def test_update_profile_and_change_password(client, auth):
    r = client.patch("/users/me", json={"full_name": "Ada Lovelace"}, headers=auth)
    assert r.json()["full_name"] == "Ada Lovelace"

    r = client.post(
        "/users/me/password", json={"current_password": "wrong", "new_password": "another-pass-123"}, headers=auth
    )
    assert r.status_code == 400

    r = client.post(
        "/users/me/password", json={"current_password": PASSWORD, "new_password": "another-pass-123"}, headers=auth
    )
    assert r.status_code == 204
    # This session keeps working (it was issued a fresh refresh cookie)...
    assert client.post("/auth/refresh").status_code == 200
    # ...and the new password is the one that works.
    ok = client.post("/auth/login", data={"username": "ada@example.com", "password": "another-pass-123"})
    assert ok.status_code == 200
