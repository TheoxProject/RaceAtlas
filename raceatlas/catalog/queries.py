"""PostgreSQL query engine for filtering and sorting RaceAtlas V2 race starts."""

from sqlalchemy import and_, distinct, func, select
from sqlalchemy.orm import joinedload, selectinload

from raceatlas.catalog.constants import AURA_DEPARTMENTS
from raceatlas.catalog.serializers import serialize_options, serialize_race
from raceatlas.catalog.validation import CatalogError, RaceQuery
from raceatlas.models import Category, Commune, Race, RaceCategory


def _haversine_km(center: list[float]):
    longitude, latitude = center
    half_dlat = func.radians(Commune.latitude - latitude) / 2
    half_dlon = func.radians(Commune.longitude - longitude) / 2
    h = func.pow(func.sin(half_dlat), 2) + (
        func.cos(func.radians(latitude))
        * func.cos(func.radians(Commune.latitude))
        * func.pow(func.sin(half_dlon), 2)
    )
    return 2 * 6371.0088 * func.asin(func.sqrt(func.least(1.0, func.greatest(0.0, h))))


def _filtered_statement(session, query: RaceQuery):
    if query.categories:
        known = set(
            session.scalars(select(Category.code).where(Category.code.in_(query.categories)))
        )
        if known != set(query.categories):
            raise CatalogError(fields=["filter.categories"])

    statement = (
        select(Race)
        .join(Commune, Race.commune_id == Commune.id)
        .where(
            Race.race_date >= query.date_from,
            Race.race_date <= query.date_to,
            Commune.department.in_(tuple(AURA_DEPARTMENTS)),
        )
        .options(
            joinedload(Race.commune),
            selectinload(Race.categories),
        )
    )

    if query.disciplines:
        statement = statement.where(Race.discipline.in_(query.disciplines))
    if query.types:
        statement = statement.where(Race.race_type.in_(query.types))
    if query.categories:
        matching_races = select(RaceCategory.race_id).where(
            RaceCategory.category_code.in_(query.categories)
        )
        if query.category_operator == "and":
            matching_races = matching_races.group_by(RaceCategory.race_id).having(
                func.count(distinct(RaceCategory.category_code)) == len(query.categories)
            )
        statement = statement.where(Race.id.in_(matching_races))
    if query.query:
        searchable = func.catalog_normalize(
            func.concat(
                Race.name,
                " ",
                func.coalesce(Race.event_name, ""),
                " ",
                func.coalesce(Race.organizer, ""),
                " ",
                Commune.name,
            )
        )
        statement = statement.where(searchable.contains(query.query, autoescape=True))

    geography = query.geography
    if geography["mode"] == "departments":
        statement = statement.where(Commune.department.in_(geography["departments"]))

    return statement


def get_catalog_options(session) -> dict:
    """Return reference categories, disciplines, race types, and AURA departments."""
    categories = session.scalars(
        select(Category).order_by(Category.sort_order, Category.code)
    ).all()
    return serialize_options(categories)


def list_races(session, query: RaceQuery) -> dict:
    """Execute a filtered catalog query and return located and unlocated race starts."""
    base = _filtered_statement(session, query)
    order = (Race.race_date.asc(), Race.start_time.asc().nulls_last(), Race.id.asc())
    has_coords = and_(Commune.longitude.is_not(None), Commune.latitude.is_not(None))

    if query.geography["mode"] == "radius":
        located_stmt = base.where(
            has_coords,
            _haversine_km(query.geography["center"]) <= query.geography["radius_km"],
        ).order_by(*order)
        unlocated_stmt = base.where(~has_coords).order_by(*order)
        located_races = session.scalars(located_stmt).all()
        unlocated_races = session.scalars(unlocated_stmt).all()
        items = [serialize_race(race) for race in located_races]
        unlocated_items = [serialize_race(race) for race in unlocated_races]
        unlocated_ids = [race.id for race in unlocated_races]
    else:
        races = session.scalars(base.order_by(*order)).all()
        items = [serialize_race(race) for race in races]
        unlocated_items = []
        unlocated_ids = [
            race.id
            for race in races
            if race.commune.longitude is None or race.commune.latitude is None
        ]

    return {
        "contract_version": "2.0.0",
        "total": len(items),
        "unlocated_count": len(unlocated_ids),
        "unlocated_ids": unlocated_ids,
        "items": items,
        "unlocated_items": unlocated_items,
    }


def get_race(session, race_id: str) -> dict | None:
    """Fetch and serialize a single race start by ID, or return None if absent."""
    race = session.scalar(
        select(Race)
        .where(Race.id == race_id)
        .options(joinedload(Race.commune), selectinload(Race.categories))
    )
    return serialize_race(race) if race is not None else None
