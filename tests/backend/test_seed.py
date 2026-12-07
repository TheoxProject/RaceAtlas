"""Tests verifying idempotency, coverage, and multi-start richness of the demo seeder."""

from sqlalchemy import func, select

from raceatlas.catalog.constants import AURA_DEPARTMENTS, RACE_TYPES
from raceatlas.models import Category, Commune, Race
from raceatlas.seed import DEMO_RACES, seed_demo


def test_seed_demo_is_idempotent_and_covers_all_aura_departments(session):
    """Seed demo data once, verify re-running adds zero rows, and check AURA coverage."""
    added_first = seed_demo(session)
    session.commit()
    assert added_first == len(DEMO_RACES)

    added_second = seed_demo(session)
    session.commit()
    assert added_second == 0

    assert session.scalar(select(func.count(Category.code))) == 12
    assert session.scalar(select(func.count(Race.id))) == len(DEMO_RACES)

    departments = set(session.scalars(select(Commune.department)).all())
    assert departments == set(AURA_DEPARTMENTS)

    race_types = set(session.scalars(select(Race.race_type)).all())
    assert race_types == set(RACE_TYPES)

    thonon_count = session.scalar(
        select(func.count(Race.id)).where(Race.event_name == "Grand Prix de la Ville de Thonon")
    )
    assert thonon_count == 3
