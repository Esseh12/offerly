from typing import Literal

from pydantic import model_validator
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

    # Brute-force protection on /auth/login (per client IP)
    login_rate_limit: int = 10
    login_rate_window_seconds: int = 300

    # CORS: only needed when the frontend is served from a different origin.
    # Set as JSON in env, e.g. CORS_ORIGINS='["https://offerly.example.com"]'
    cors_origins: list[str] = ["http://localhost:5173"]

    autofill_timeout_seconds: float = 8.0

    @model_validator(mode="after")
    def _require_real_secret_in_production(self):
        if self.environment == "production" and (self.secret_key == DEV_SECRET or len(self.secret_key) < 32):
            raise ValueError("SECRET_KEY must be set to a random value of at least 32 characters in production")
        return self

    @property
    def is_sqlite(self) -> bool:
        return self.database_url.startswith("sqlite")


settings = Settings()
