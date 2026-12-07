"""Environment configuration helpers for database connectivity, Neon Auth, and runtime mode."""

import os
from urllib.parse import urlparse

from sqlalchemy.engine import make_url


def database_url() -> str:
    """Read and validate DATABASE_URL using the postgresql+psycopg driver."""
    value = os.environ.get("DATABASE_URL")
    if not value:
        raise RuntimeError("DATABASE_URL is required; see README.md")
    url = make_url(value)
    if url.drivername != "postgresql+psycopg":
        raise RuntimeError("DATABASE_URL must use postgresql+psycopg")
    return value


def environment() -> str:
    """Return the validated RACEATLAS_ENV setting (local, test, or production)."""
    value = os.environ.get("RACEATLAS_ENV", "local")
    if value not in {"local", "test", "production"}:
        raise RuntimeError("RACEATLAS_ENV must be local, test or production")
    return value


def _validate_auth_url(value: str, *, name: str, env: str) -> str:
    parsed = urlparse(value)
    if not parsed.scheme or not parsed.netloc:
        raise RuntimeError(f"{name} must be a valid URL")
    if env == "production" and parsed.scheme != "https":
        raise RuntimeError(f"{name} must use https in production")
    if parsed.scheme not in {"http", "https"}:
        raise RuntimeError(f"{name} must use http or https")
    return value.rstrip("/")


def neon_auth_base_url(env: str | None = None) -> str | None:
    """Return the optional Neon Auth base URL stripped of any trailing slash."""
    raw = (os.environ.get("NEON_AUTH_BASE_URL") or "").strip()
    if not raw:
        return None
    return _validate_auth_url(raw, name="NEON_AUTH_BASE_URL", env=env or environment())


def neon_auth_jwks_url(base_url: str | None, env: str | None = None) -> str | None:
    """Return NEON_AUTH_JWKS_URL or derive the default JWKS endpoint from base_url."""
    raw = (os.environ.get("NEON_AUTH_JWKS_URL") or "").strip()
    if raw:
        return _validate_auth_url(raw, name="NEON_AUTH_JWKS_URL", env=env or environment())
    if not base_url:
        return None
    return f"{base_url.rstrip('/')}/.well-known/jwks.json"
