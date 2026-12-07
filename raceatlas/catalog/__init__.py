"""Public exports for the RaceAtlas V2 catalog query and validation package."""

from .constants import AURA_DEPARTMENTS, DISCIPLINES, RACE_STATUSES, RACE_TYPES
from .queries import get_catalog_options, get_race, list_races
from .serializers import serialize_options, serialize_race
from .validation import CatalogError, RaceQuery, normalize_search_text, parse_query

__all__ = [
    "AURA_DEPARTMENTS",
    "CatalogError",
    "DISCIPLINES",
    "RACE_STATUSES",
    "RACE_TYPES",
    "RaceQuery",
    "get_catalog_options",
    "get_race",
    "list_races",
    "normalize_search_text",
    "parse_query",
    "serialize_options",
    "serialize_race",
]
