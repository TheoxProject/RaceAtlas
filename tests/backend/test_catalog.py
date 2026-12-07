"""Tests for V2 catalog options, filtering, multi-start sorting, and radius queries."""

import json


def request_races(client, filter_payload=None):
    """Query /api/v1/races with an optional JSON filter payload."""
    if filter_payload is None:
        return client.get("/api/v1/races")
    return client.get("/api/v1/races", query_string={"filter": json.dumps(filter_payload)})


def test_catalog_options_contract(seeded, client):
    """Return ordered categories, disciplines, race types, and all 12 AURA departments."""
    response = client.get("/api/v1/catalog/options")
    assert response.status_code == 200
    data = response.get_json()
    assert data["contract_version"] == "2.0.0"
    assert [c["code"] for c in data["categories"][:3]] == ["elite", "open_1", "open_2"]
    assert len(data["departments"]) == 12
    assert any(rt["code"] == "time_trial" for rt in data["race_types"])
    assert any(rt["code"] == "cyclosportive" for rt in data["race_types"])
    assert any(rt["code"] == "cycling_school" for rt in data["race_types"])
    assert any(rt["code"] == "randonnee" for rt in data["race_types"])


def test_same_day_starts_sorted_chronologically_and_grouped_by_event(seeded, client):
    """Sort staggered same-day starts at Thonon by start_time and expose event_name."""
    response = request_races(
        client,
        {
            "from": "2026-05-16",
            "to": "2026-05-16",
            "geography": {"mode": "departments", "departments": ["74"]},
        },
    )
    assert response.status_code == 200
    data = response.get_json()
    assert data["total"] == 3
    assert [item["id"] for item in data["items"]] == [
        "demo-thonon-access",
        "demo-thonon-u17-women",
        "demo-thonon-elite-open",
    ]
    assert [item["start_time"] for item in data["items"]] == ["09:00", "13:15", "15:00"]
    assert all(item["event_name"] == "Grand Prix de la Ville de Thonon" for item in data["items"])


def test_category_or_and_filtering_per_race_start(seeded, client):
    """Evaluate OR and AND category operators directly on each individual start."""
    and_resp = request_races(
        client,
        {
            "from": "2026-05-16",
            "to": "2026-05-16",
            "categories": ["u17", "women"],
            "category_operator": "and",
        },
    )
    assert and_resp.status_code == 200
    assert [item["id"] for item in and_resp.get_json()["items"]] == ["demo-thonon-u17-women"]

    or_resp = request_races(
        client,
        {
            "from": "2026-05-16",
            "to": "2026-05-16",
            "categories": ["access_1", "elite"],
            "category_operator": "or",
        },
    )
    assert or_resp.status_code == 200
    assert [item["id"] for item in or_resp.get_json()["items"]] == [
        "demo-thonon-access",
        "demo-thonon-elite-open",
    ]


def test_accent_insensitive_search_and_discipline_filters(seeded, client):
    """Support accent-folded search on race, event, organizer, and commune names."""
    by_commune = request_races(
        client,
        {"from": "2026-01-01", "to": "2026-12-31", "query": "chambery"},
    )
    assert by_commune.status_code == 200
    assert {item["id"] for item in by_commune.get_json()["items"]} == {
        "demo-chambery-clm",
        "demo-chambery-route",
    }

    by_organizer = request_races(
        client,
        {"from": "2026-01-01", "to": "2026-12-31", "query": "UC Thonon"},
    )
    assert by_organizer.status_code == 200
    assert len(by_organizer.get_json()["items"]) == 3

    by_type = request_races(
        client,
        {"from": "2026-01-01", "to": "2026-12-31", "types": ["time_trial"]},
    )
    assert by_type.status_code == 200
    assert {item["id"] for item in by_type.get_json()["items"]} == {
        "demo-chambery-clm",
        "demo-vichy-clm",
    }

    for rtype, expected_id in (
        ("cyclosportive", "demo-aubenas-cyclo"),
        ("cycling_school", "demo-bourg-ec"),
        ("randonnee", "demo-grenoble-rando"),
    ):
        resp = request_races(
            client,
            {"from": "2026-01-01", "to": "2026-12-31", "types": [rtype]},
        )
        assert resp.status_code == 200
        assert {item["id"] for item in resp.get_json()["items"]} == {expected_id}


def test_radius_excludes_unlocated_from_total_while_exposing_candidates(seeded, client):
    """Filter located communes by Haversine distance and keep unlocated races in candidates."""
    response = request_races(
        client,
        {
            "from": "2026-01-01",
            "to": "2026-12-31",
            "geography": {"mode": "radius", "center": [6.4792, 46.3705], "radius_km": 10},
        },
    )
    assert response.status_code == 200
    data = response.get_json()
    assert data["total"] == 3
    assert all(item["location"]["commune_id"] == "commune-thonon" for item in data["items"])
    assert data["unlocated_count"] == 1
    assert data["unlocated_ids"] == ["demo-unlocated-74"]
    assert data["unlocated_items"][0]["id"] == "demo-unlocated-74"


def test_invalid_filters_and_single_race_detail(seeded, client):
    """Reject malformed filters with 400 invalid_filter and serve single race details."""
    for bad in (
        {"from": "2026-12-31", "to": "2026-01-01"},
        {"categories": ["unknown_cat"]},
        {"geography": {"mode": "departments", "departments": ["75"]}},
        {"geography": {"mode": "radius", "center": [4.9, 45.5], "radius_km": 0}},
        {"geography": {"mode": "radius", "center": [4.9, 45.5], "radius_km": 0.5}},
        {"unexpected": True},
    ):
        resp = request_races(client, bad)
        assert resp.status_code == 400
        assert resp.get_json()["code"] == "invalid_filter"

    detail = client.get("/api/v1/races/demo-thonon-access")
    assert detail.status_code == 200
    assert detail.get_json()["organizer"] == "UC Thonon"
