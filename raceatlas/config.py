"""Environment configuration helpers for database connectivity and runtime mode."""

import os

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
