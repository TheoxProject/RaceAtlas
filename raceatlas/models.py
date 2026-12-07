"""SQLAlchemy ORM models for the 4-table RaceAtlas V2 race-start schema."""

from datetime import date, datetime, time
from uuid import uuid4

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    String,
    Time,
    func,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

AURA_DEPARTMENT_SQL = "'01','03','07','15','26','38','42','43','63','69','73','74'"


def opaque_id() -> str:
    """Return a UUID4 string for primary keys without an explicit synthetic ID."""
    return str(uuid4())


class Base(DeclarativeBase):
    """Declarative base with deterministic constraint naming conventions."""

    metadata = MetaData(
        naming_convention={
            "ix": "ix_%(table_name)s_%(column_0_name)s",
            "uq": "uq_%(table_name)s_%(column_0_name)s",
            "ck": "ck_%(table_name)s_%(constraint_name)s",
            "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
            "pk": "pk_%(table_name)s",
        }
    )


class Commune(Base):
    """AURA commune hosting one or more race starts via commune-center coordinates."""

    __tablename__ = "commune"
    __table_args__ = (
        CheckConstraint(f"department IN ({AURA_DEPARTMENT_SQL})", name="department"),
        CheckConstraint("(longitude IS NULL) = (latitude IS NULL)", name="coordinate_pair"),
        CheckConstraint("longitude BETWEEN -180 AND 180", name="longitude"),
        CheckConstraint("latitude BETWEEN -90 AND 90", name="latitude"),
    )

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=opaque_id)
    insee_code: Mapped[str | None] = mapped_column(String(5), unique=True)
    name: Mapped[str] = mapped_column(String, nullable=False)
    department: Mapped[str] = mapped_column(String(2), nullable=False, index=True)
    longitude: Mapped[float | None] = mapped_column(Float)
    latitude: Mapped[float | None] = mapped_column(Float)


class Category(Base):
    """Rider category accepted by one or more race starts."""

    __tablename__ = "category"

    code: Mapped[str] = mapped_column(String(64), primary_key=True)
    label: Mapped[str] = mapped_column(String, nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)


class Race(Base):
    """Single race start belonging to an organizing entity and hosted by a commune."""

    __tablename__ = "race"
    __table_args__ = (
        CheckConstraint(
            "discipline IN ('road','track','gravel','mtb','cyclocross')",
            name="discipline",
        ),
        CheckConstraint(
            "(discipline = 'road' AND race_type IN ('road_race','time_trial','hill_climb',"
            "'cyclosportive','cycling_school','randonnee')) OR "
            "(discipline = 'track' AND race_type IN ('track','cycling_school')) OR "
            "(discipline = 'gravel' AND race_type IN "
            "('gravel_race','cyclosportive','randonnee')) OR "
            "(discipline = 'mtb' AND race_type IN ('xco','enduro','downhill',"
            "'cycling_school','randonnee')) OR "
            "(discipline = 'cyclocross' AND race_type IN ('cyclocross','cycling_school'))",
            name="discipline_type",
        ),
        CheckConstraint(
            "status IN ('scheduled','cancelled','postponed')",
            name="status",
        ),
        Index("ix_race_date_time", "race_date", "start_time"),
    )

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=opaque_id)
    name: Mapped[str] = mapped_column(String, nullable=False)
    event_name: Mapped[str | None] = mapped_column(String)
    race_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    start_time: Mapped[time | None] = mapped_column(Time)
    discipline: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    race_type: Mapped[str] = mapped_column(String(32), nullable=False)
    organizer: Mapped[str | None] = mapped_column(String)
    commune_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("commune.id"), nullable=False, index=True
    )
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="scheduled")
    source_url: Mapped[str | None] = mapped_column(String)

    commune: Mapped[Commune] = relationship()
    categories: Mapped[list[Category]] = relationship(
        secondary="race_category",
        order_by="Category.sort_order, Category.code",
        viewonly=True,
    )
    category_links: Mapped[list["RaceCategory"]] = relationship(
        cascade="all, delete-orphan",
    )


class RaceCategory(Base):
    """Association linking a race start to each accepted rider category."""

    __tablename__ = "race_category"

    race_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("race.id", ondelete="CASCADE"), primary_key=True
    )
    category_code: Mapped[str] = mapped_column(
        String(64), ForeignKey("category.code", ondelete="CASCADE"), primary_key=True, index=True
    )


class SavedRace(Base):
    """Saved race entry owned by an authenticated Neon Auth user (sub)."""

    __tablename__ = "saved_race"
    __table_args__ = (
        CheckConstraint(
            "status IN ('interested','planned','registered','completed')",
            name="status",
        ),
        Index("ix_saved_race_user_updated", "user_id", "updated_at"),
    )

    user_id: Mapped[str] = mapped_column(String(128), primary_key=True)
    race_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("race.id", ondelete="CASCADE"), primary_key=True, index=True
    )
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="interested")
    note: Mapped[str | None] = mapped_column(String(500))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )

    race: Mapped[Race] = relationship(viewonly=True)
