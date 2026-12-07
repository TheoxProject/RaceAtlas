"""JSON serializers for RaceAtlas V2 race starts and catalog filter options."""

from raceatlas.catalog.constants import AURA_DEPARTMENTS, DISCIPLINES, RACE_TYPES


def serialize_race(race) -> dict:
    """Serialize a Race ORM instance and its commune and categories into a JSON dict."""
    commune = race.commune
    coordinates = (
        [commune.longitude, commune.latitude]
        if commune.longitude is not None and commune.latitude is not None
        else None
    )
    return {
        "id": race.id,
        "name": race.name,
        "event_name": race.event_name,
        "race_date": race.race_date.isoformat(),
        "start_time": race.start_time.strftime("%H:%M") if race.start_time else None,
        "discipline": race.discipline,
        "race_type": race.race_type,
        "organizer": race.organizer,
        "status": race.status,
        "source_url": race.source_url,
        "location": {
            "commune_id": commune.id,
            "insee_code": commune.insee_code,
            "commune_name": commune.name,
            "department": commune.department,
            "coordinates": coordinates,
        },
        "categories": [
            {"code": category.code, "label": category.label} for category in race.categories
        ],
    }


def serialize_options(categories) -> dict:
    """Serialize reference options for categories, disciplines, race types, and departments."""
    return {
        "contract_version": "2.0.0",
        "categories": [{"code": category.code, "label": category.label} for category in categories],
        "disciplines": [{"code": code, "label": label} for code, label in DISCIPLINES.items()],
        "race_types": [
            {"code": code, "discipline": discipline, "label": label}
            for code, (disciplines, label) in RACE_TYPES.items()
            for discipline in disciplines
        ],
        "departments": [{"code": code, "name": name} for code, name in AURA_DEPARTMENTS.items()],
    }
