"""Query-string parsing and strict filter validation for the V2 catalog API."""

import json
import math
import unicodedata
from dataclasses import dataclass
from datetime import date, datetime
from zoneinfo import ZoneInfo

from raceatlas.catalog.constants import AURA_DEPARTMENTS, DISCIPLINES, RACE_TYPES

PARIS_TZ = ZoneInfo("Europe/Paris")


class CatalogError(Exception):
    """Structured client or availability error raised during catalog query handling."""

    def __init__(self, code: str = "invalid_filter", fields: list[str] | None = None, status=400):
        super().__init__(code)
        self.code = code
        self.fields = fields or []
        self.status = status


@dataclass(frozen=True)
class RaceQuery:
    """Validated filter specification for listing RaceAtlas V2 race starts."""

    date_from: date
    date_to: date
    disciplines: tuple[str, ...]
    types: tuple[str, ...]
    categories: tuple[str, ...]
    category_operator: str
    query: str
    geography: dict


def normalize_search_text(value: str) -> str:
    """Fold French accents and lowercase text to match SQL catalog_normalize()."""
    folded = value.strip().lower().replace("œ", "oe").replace("æ", "ae")
    decomposed = unicodedata.normalize("NFD", folded)
    return "".join(ch for ch in decomposed if unicodedata.category(ch) != "Mn")


def _parse_iso_date(value, field: str) -> date:
    if not isinstance(value, str):
        raise CatalogError(fields=[field])
    try:
        return date.fromisoformat(value)
    except ValueError:
        raise CatalogError(fields=[field]) from None


def _is_real_number(value) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


def _validate_string_list(raw, allowed: set[str] | None, field: str) -> tuple[str, ...]:
    if raw is None:
        return ()
    if not isinstance(raw, list):
        raise CatalogError(fields=[field])
    seen: list[str] = []
    for item in raw:
        if not isinstance(item, str) or not item.strip():
            raise CatalogError(fields=[field])
        if allowed is not None and item not in allowed:
            raise CatalogError(fields=[field])
        if item not in seen:
            seen.append(item)
    return tuple(seen)


def _validate_geography(raw) -> dict:
    if raw is None:
        return {"mode": "all"}
    if not isinstance(raw, dict):
        raise CatalogError(fields=["filter.geography"])
    mode = raw.get("mode")
    if mode == "all":
        if set(raw.keys()) - {"mode"}:
            raise CatalogError(fields=["filter.geography"])
        return {"mode": "all"}
    if mode == "departments":
        if set(raw.keys()) - {"mode", "departments"}:
            raise CatalogError(fields=["filter.geography"])
        departments = _validate_string_list(
            raw.get("departments"), set(AURA_DEPARTMENTS), "filter.geography.departments"
        )
        if not departments:
            raise CatalogError(fields=["filter.geography.departments"])
        return {"mode": "departments", "departments": list(departments)}
    if mode == "radius":
        if set(raw.keys()) - {"mode", "center", "radius_km"}:
            raise CatalogError(fields=["filter.geography"])
        center = raw.get("center")
        radius_km = raw.get("radius_km")
        if (
            not isinstance(center, list)
            or len(center) != 2
            or not _is_real_number(center[0])
            or not _is_real_number(center[1])
            or not (-180 <= center[0] <= 180)
            or not (-90 <= center[1] <= 90)
        ):
            raise CatalogError(fields=["filter.geography.center"])
        if not _is_real_number(radius_km) or not (1 <= radius_km <= 500):
            raise CatalogError(fields=["filter.geography.radius_km"])
        return {
            "mode": "radius",
            "center": [float(center[0]), float(center[1])],
            "radius_km": float(radius_km),
        }
    raise CatalogError(fields=["filter.geography.mode"])


def parse_query(args) -> RaceQuery:
    """Parse Flask request.args into a validated RaceQuery object."""
    raw_filter = args.get("filter")
    if raw_filter is None or raw_filter == "":
        current_year = datetime.now(PARIS_TZ).year
        payload = {"from": f"{current_year}-01-01", "to": f"{current_year}-12-31"}
    else:
        try:
            payload = json.loads(raw_filter)
        except ValueError:
            raise CatalogError(fields=["filter"]) from None
    if not isinstance(payload, dict):
        raise CatalogError(fields=["filter"])

    allowed_keys = {
        "from",
        "to",
        "disciplines",
        "types",
        "categories",
        "category_operator",
        "query",
        "geography",
    }
    unknown = set(payload.keys()) - allowed_keys
    if unknown:
        raise CatalogError(fields=[f"filter.{key}" for key in sorted(unknown)])

    current_year = datetime.now(PARIS_TZ).year
    date_from = _parse_iso_date(payload.get("from", f"{current_year}-01-01"), "filter.from")
    date_to = _parse_iso_date(payload.get("to", f"{current_year}-12-31"), "filter.to")
    if date_from > date_to:
        raise CatalogError(fields=["filter.from", "filter.to"])

    disciplines = _validate_string_list(
        payload.get("disciplines"), set(DISCIPLINES), "filter.disciplines"
    )
    types = _validate_string_list(payload.get("types"), set(RACE_TYPES), "filter.types")
    categories = _validate_string_list(payload.get("categories"), None, "filter.categories")

    operator = payload.get("category_operator", "or")
    if operator not in {"or", "and"}:
        raise CatalogError(fields=["filter.category_operator"])

    raw_query = payload.get("query", "")
    if not isinstance(raw_query, str) or len(raw_query) > 200:
        raise CatalogError(fields=["filter.query"])
    normalized_query = normalize_search_text(raw_query)

    geography = _validate_geography(payload.get("geography"))

    return RaceQuery(
        date_from=date_from,
        date_to=date_to,
        disciplines=disciplines,
        types=types,
        categories=categories,
        category_operator=operator,
        query=normalized_query,
        geography=geography,
    )
