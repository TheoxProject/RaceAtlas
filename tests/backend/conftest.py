"""Pytest fixtures managing disposable PostgreSQL migrations, truncation, and Flask app setup."""

import os
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session

ROOT = Path(__file__).resolve().parents[2]


@pytest.fixture(scope="session")
def database():
    """Verify disposable test database and run Alembic upgrade/downgrade/upgrade round-trip."""
    value = os.environ.get("TEST_DATABASE_URL")
    if not value:
        pytest.fail("TEST_DATABASE_URL is required; use a disposable PostgreSQL database")
    url = make_url(value)
    if url.drivername != "postgresql+psycopg" or not url.database.endswith(("_test", "_review")):
        pytest.fail("Tests require postgresql+psycopg and a database ending _test or _review")
    if os.environ.get("RACEATLAS_DISPOSABLE_DB") != "1":
        pytest.fail("Set RACEATLAS_DISPOSABLE_DB=1 for the disposable test database")
    os.environ["DATABASE_URL"] = value
    os.environ["RACEATLAS_ENV"] = "test"
    config = Config(str(ROOT / "alembic.ini"))
    command.upgrade(config, "head")
    command.check(config)
    command.downgrade(config, "base")
    command.upgrade(config, "head")
    command.check(config)
    engine = create_engine(value, pool_pre_ping=True)
    yield engine
    engine.dispose()


@pytest.fixture()
def session(database):
    """Provide a clean SQLAlchemy session with all V2 tables truncated before each test."""
    with database.begin() as connection:
        connection.execute(
            text("TRUNCATE saved_race, race_category, race, category, commune CASCADE")
        )
    with Session(database) as db_session:
        yield db_session
        db_session.rollback()


@pytest.fixture()
def seeded(session):
    """Populate the realistic AURA demo dataset in the disposable test database."""
    from raceatlas.seed import seed_demo

    seed_demo(session)
    session.commit()
    return session


@pytest.fixture()
def app(database):
    """Create a Flask test app connected to the disposable PostgreSQL database."""
    from raceatlas import create_app

    flask_app = create_app({"TESTING": True})
    yield flask_app
    flask_app.extensions["database"].dispose()


@pytest.fixture()
def client(app):
    """Return a Flask test client bound to the test app."""
    return app.test_client()
