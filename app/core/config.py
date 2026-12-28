from typing import Literal

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

DEV_SECRET = "dev-only-insecure-secret-change-me-in-production"  # noqa: S105  (refused in production)


class Settings(BaseSettings):
    """App configuration, read from environment variables or a .env file."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    environment: Literal["development", "test", "production"] = "development"
    database_url: str = "sqlite:///./offerly.db"

    # Auth
    secret_key: str = DEV_SECRET
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 30
    refresh_cookie_name: str = "offerly_refresh"
    cookie_secure: bool = False  # set true when served over HTTPS

    # Brute-force protection on /auth/login: failed attempts are limited per client IP and per account.
    login_rate_limit: int = 10
    login_rate_window_seconds: int = 300

    # How many proxies in front of the app append to X-Forwarded-For. 0 = use the socket address (local dev).
    # Behind Render alone it's 1; behind Vercel's /api rewrite and then Render it's 2.
    trusted_proxy_hops: int = 0

    # The public demo account. Its password is published, so it is exempt from the per-account login limit
    # (otherwise anyone could lock everyone out of the demo).
    demo_email: str = "demo@offerly.dev"

    # CORS: only needed when the frontend is served from a different origin.
    # Set as JSON in env, e.g. CORS_ORIGINS='["https://offerly.example.com"]'
    cors_origins: list[str] = ["http://localhost:5173"]

    autofill_timeout_seconds: float = 8.0

    @field_validator("database_url")
    @classmethod
    def _name_the_postgres_driver(cls, url: str) -> str:
        """Hosts hand out postgres:// or postgresql:// URLs. SQLAlchemy would pick psycopg2, which isn't
        installed, so name psycopg (v3) explicitly."""
        for prefix in ("postgres://", "postgresql://"):
            if url.startswith(prefix):
                return "postgresql+psycopg://" + url.removeprefix(prefix)
        return url

    @model_validator(mode="after")
    def _require_real_secret_in_production(self):
        if self.environment == "production" and (self.secret_key == DEV_SECRET or len(self.secret_key) < 32):
            raise ValueError("SECRET_KEY must be set to a random value of at least 32 characters in production")
        return self

    @property
    def is_sqlite(self) -> bool:
        return self.database_url.startswith("sqlite")


settings = Settings()
