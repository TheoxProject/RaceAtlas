"""SQLAlchemy engine and read-only session helpers compatible with Neon and local Postgres."""

from contextlib import contextmanager

from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session


def create_db_engine(url: str) -> Engine:
    """Create a SQLAlchemy engine with pre-ping enabled for serverless PostgreSQL."""
    return create_engine(
        url,
        pool_pre_ping=True,
        connect_args={"connect_timeout": 5},
    )


@contextmanager
def readonly_session(engine: Engine):
    """Yield a read-only REPEATABLE READ session for consistent catalog reads."""
    with Session(engine) as session:
        session.execute(text("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY"))
        try:
            yield session
        finally:
            session.rollback()


@contextmanager
def write_session(engine: Engine):
    """Yield a transactional read-write session for authenticated user season writes."""
    with Session(engine) as session, session.begin():
        yield session
