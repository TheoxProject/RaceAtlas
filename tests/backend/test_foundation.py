"""Tests for health probes, security headers, database constraints, and error handling."""

from datetime import date

import pytest
from sqlalchemy.exc import IntegrityError

from raceatlas.models import Category, Commune, Race, RaceCategory


def test_health_endpoints_and_security_headers(seeded, client):
    """Verify health routes return expected JSON with strict HTTP security headers."""
    live = client.get("/api/health/live")
    assert live.status_code == 200
    assert live.get_json() == {"status": "ok"}
    assert live.headers["Cache-Control"] == "no-store"
    assert live.headers["X-Content-Type-Options"] == "nosniff"
    assert live.headers["X-Request-ID"]

    ready = client.get("/api/health/ready")
    assert ready.status_code == 200
    assert ready.get_json() == {"status": "ready"}

    missing = client.get("/api/v1/races/nonexistent-id")
    assert missing.status_code == 404
    body = missing.get_json()
    assert body["code"] == "not_found"
    assert body["request_id"] == missing.headers["X-Request-ID"]


def test_commune_department_and_coordinate_constraints(session):
    """Enforce AURA department restriction and paired coordinate nullability on Commune."""
    session.add(
        Commune(
            id="bad-dept",
            name="Paris",
            department="75",
            longitude=2.35,
            latitude=48.85,
        )
    )
    with pytest.raises(IntegrityError):
        session.flush()
    session.rollback()

    session.add(
        Commune(
            id="half-coords",
            name="Lyon",
            department="69",
            longitude=4.83,
            latitude=None,
        )
    )
    with pytest.raises(IntegrityError):
        session.flush()
    session.rollback()


def test_race_discipline_type_constraint_and_category_cascade(session):
    """Enforce valid discipline/race_type pairs and cascade delete on race_category."""
    commune = Commune(
        id="c-test",
        name="Annecy",
        department="74",
        longitude=6.12,
        latitude=45.90,
    )
    cat = Category(code="elite", label="Élite", sort_order=1)
    session.add_all([commune, cat])
    session.flush()

    session.add(
        Race(
            id="bad-type",
            name="Invalid race",
            race_date=date(2026, 5, 10),
            discipline="mtb",
            race_type="time_trial",
            commune_id="c-test",
            status="scheduled",
        )
    )
    with pytest.raises(IntegrityError):
        session.flush()
    session.rollback()

    session.add(
        Race(
            id="bad-track-cyclo",
            name="Invalid track race",
            race_date=date(2026, 5, 10),
            discipline="track",
            race_type="cyclosportive",
            commune_id="c-test",
            status="scheduled",
        )
    )
    with pytest.raises(IntegrityError):
        session.flush()
    session.rollback()

    session.add_all([commune, cat])
    for race_id, disc, rtype in (
        ("ok-cx-ec", "cyclocross", "cycling_school"),
        ("ok-road-cyclo", "road", "cyclosportive"),
        ("ok-mtb-rando", "mtb", "randonnee"),
    ):
        session.add(
            Race(
                id=race_id,
                name=f"Valid {rtype}",
                race_date=date(2026, 5, 10),
                discipline=disc,
                race_type=rtype,
                commune_id="c-test",
                status="scheduled",
            )
        )
    session.flush()

    race = Race(
        id="ok-race",
        name="Valid race",
        race_date=date(2026, 5, 10),
        discipline="road",
        race_type="time_trial",
        commune_id="c-test",
        status="scheduled",
        category_links=[RaceCategory(race_id="ok-race", category_code="elite")],
    )
    session.add(race)
    session.flush()
    session.delete(race)
    session.flush()
    assert session.query(RaceCategory).count() == 0
