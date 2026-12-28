"""Behaviour that only matters once the app runs behind proxies on a host: database URLs, client IPs and
the login limits that depend on them."""

import pytest
from starlette.requests import Request

from app.api.deps import client_ip
from app.core.config import Settings, settings

from .conftest import PASSWORD


@pytest.mark.parametrize(
    ("given", "expected"),
    [
        ("postgres://u:p@db:5432/offerly", "postgresql+psycopg://u:p@db:5432/offerly"),
        ("postgresql://u:p@db/offerly", "postgresql+psycopg://u:p@db/offerly"),
        ("postgresql+psycopg://u:p@db/offerly", "postgresql+psycopg://u:p@db/offerly"),
        ("sqlite:///./offerly.db", "sqlite:///./offerly.db"),
    ],
)
def test_database_url_names_the_psycopg_driver(given, expected):
    assert Settings(database_url=given).database_url == expected


def _request(xff: str | None, peer: str = "10.0.0.1") -> Request:
    headers = [(b"x-forwarded-for", xff.encode())] if xff is not None else []
    return Request({"type": "http", "headers": headers, "client": (peer, 1234)})


@pytest.mark.parametrize(
    ("hops", "xff", "expected"),
    [
        (0, "1.1.1.1", "10.0.0.1"),  # no trusted proxies: the header is ignored
        (1, "1.1.1.1", "1.1.1.1"),  # Render alone
        (1, "6.6.6.6, 1.1.1.1", "1.1.1.1"),  # spoofed entry on the left is ignored
        (2, "1.1.1.1, 76.76.21.21", "1.1.1.1"),  # client -> Vercel -> Render
        (2, "6.6.6.6, 1.1.1.1, 76.76.21.21", "1.1.1.1"),  # spoof attempt through Vercel
        (2, "1.1.1.1", "1.1.1.1"),  # Vercel skipped (API called directly): first real proxy's entry
        (2, None, "10.0.0.1"),  # no header at all
    ],
)
def test_client_ip_counts_trusted_proxies_from_the_right(monkeypatch, hops, xff, expected):
    monkeypatch.setattr(settings, "trusted_proxy_hops", hops)
    assert client_ip(_request(xff)) == expected


def _fail_login(client, email: str, ip: str):
    return client.post(
        "/auth/login", data={"username": email, "password": "wrong-password"}, headers={"X-Forwarded-For": ip}
    )


def test_failed_logins_are_limited_per_ip_behind_a_proxy(client, monkeypatch):
    monkeypatch.setattr(settings, "trusted_proxy_hops", 1)
    for i in range(settings.login_rate_limit):
        assert _fail_login(client, f"user{i}@example.com", "1.1.1.1").status_code == 401
    assert _fail_login(client, "someone@example.com", "1.1.1.1").status_code == 429
    # A different visitor behind the same proxy is unaffected.
    assert _fail_login(client, "someone@example.com", "2.2.2.2").status_code == 401


def test_failed_logins_are_limited_per_account_across_ips(client, monkeypatch):
    monkeypatch.setattr(settings, "trusted_proxy_hops", 1)
    client.post("/auth/register", json={"email": "ada@example.com", "password": PASSWORD})
    for i in range(settings.login_rate_limit):
        assert _fail_login(client, "ada@example.com", f"9.9.9.{i}").status_code == 401
    r = _fail_login(client, "ADA@example.com", "8.8.8.8")  # new IP, same account (any casing)
    assert r.status_code == 429
    assert int(r.headers["Retry-After"]) > 0
    # Other accounts can still log in.
    assert _fail_login(client, "grace@example.com", "8.8.8.8").status_code == 401


def test_demo_account_is_exempt_from_the_account_limit(client, monkeypatch):
    monkeypatch.setattr(settings, "trusted_proxy_hops", 1)
    client.post("/auth/register", json={"email": settings.demo_email, "password": PASSWORD})
    for i in range(settings.login_rate_limit + 3):
        assert _fail_login(client, settings.demo_email, f"9.9.9.{i}").status_code == 401
    r = client.post(
        "/auth/login",
        data={"username": settings.demo_email, "password": PASSWORD},
        headers={"X-Forwarded-For": "7.7.7.7"},
    )
    assert r.status_code == 200
