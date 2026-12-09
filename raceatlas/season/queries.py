"""Validated query, upsert, and delete helpers for per-user saved races."""

from typing import Any

from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.orm import Session, joinedload

from raceatlas.catalog.serializers import serialize_race
from raceatlas.models import Race, SavedRace

VALID_SEASON_STATUSES = ("interested", "planned", "registered", "completed")
MAX_NOTE_LENGTH = 500


class SeasonError(Exception):
    """Domain validation or missing-resource error for My Season endpoints."""

    def __init__(self, code: str, status: int = 400, fields: list[str] | None = None):
        super().__init__(code)
        self.code = code
        self.status = status
        self.fields = fields or []


def parse_save_payload(payload: Any) -> tuple[str | None, str | None, bool, bool]:
    """Validate PUT /api/v1/me/season/<race_id> JSON body."""
    if payload is None:
        return None, None, False, False
    if not isinstance(payload, dict):
        raise SeasonError("invalid_season_input", 400, ["body"])

    unknown = sorted(set(payload.keys()) - {"status", "note"})
    if unknown:
        raise SeasonError("invalid_season_input", 400, unknown)

    has_status = "status" in payload
    status_value: str | None = None
    if has_status:
        raw_status = payload["status"]
        if not isinstance(raw_status, str) or raw_status not in VALID_SEASON_STATUSES:
            raise SeasonError("invalid_season_input", 400, ["status"])
        status_value = raw_status

    has_note = "note" in payload
    note_value: str | None = None
    if has_note:
        raw_note = payload["note"]
        if raw_note is None:
            note_value = None
        elif isinstance(raw_note, str):
            trimmed = raw_note.strip()
            if len(trimmed) > MAX_NOTE_LENGTH:
                raise SeasonError("invalid_season_input", 400, ["note"])
            note_value = trimmed or None
        else:
            raise SeasonError("invalid_season_input", 400, ["note"])

    return status_value, note_value, has_status, has_note


def serialize_saved_race(row: SavedRace) -> dict:
    """Serialize a SavedRace row together with its nested Race object."""
    return {
        "race_id": row.race_id,
        "status": row.status,
        "note": row.note,
        "created_at": row.created_at.isoformat(),
        "updated_at": row.updated_at.isoformat(),
        "race": serialize_race(row.race),
    }


def list_saved_races(session: Session, user_id: str) -> dict:
    """Return all saved race entries for user_id ordered chronologically with status counts."""
    stmt = (
        select(SavedRace)
        .join(SavedRace.race)
        .options(
            joinedload(SavedRace.race).joinedload(Race.commune),
            joinedload(SavedRace.race).selectinload(Race.categories),
        )
        .where(SavedRace.user_id == user_id)
        .order_by(Race.race_date.asc(), Race.start_time.asc().nulls_last(), Race.id.asc())
    )
    rows = session.scalars(stmt).unique().all()
    counts = {status: 0 for status in VALID_SEASON_STATUSES}
    items = []
    for row in rows:
        counts[row.status] = counts.get(row.status, 0) + 1
        items.append(serialize_saved_race(row))

    return {
        "contract_version": "2.0.0",
        "total": len(items),
        "counts": counts,
        "items": items,
    }


def upsert_saved_race(
    session: Session, user_id: str, race_id: str, payload: Any
) -> tuple[dict, bool]:
    """Create or update a saved race entry for user_id and return (item, created)."""
    status_value, note_value, has_status, has_note = parse_save_payload(payload)

    race_exists = session.scalar(select(Race.id).where(Race.id == race_id))
    if race_exists is None:
        raise SeasonError("not_found", 404, ["race_id"])

    existing_id = session.scalar(
        select(SavedRace.race_id).where(
            SavedRace.user_id == user_id,
            SavedRace.race_id == race_id,
        )
    )
    created = existing_id is None

    insert_values = {
        "user_id": user_id,
        "race_id": race_id,
        "status": status_value if has_status else "interested",
        "note": note_value if has_note else None,
    }
    update_values: dict[str, Any] = {"updated_at": func.now()}
    if has_status:
        update_values["status"] = status_value
    if has_note:
        update_values["note"] = note_value

    upsert_stmt = (
        pg_insert(SavedRace)
        .values(**insert_values)
        .on_conflict_do_update(
            index_elements=[SavedRace.user_id, SavedRace.race_id],
            set_=update_values,
        )
    )
    session.execute(upsert_stmt)
    session.flush()
    session.expire_all()

    row = session.scalars(
        select(SavedRace)
        .options(
            joinedload(SavedRace.race).joinedload(Race.commune),
            joinedload(SavedRace.race).selectinload(Race.categories),
        )
        .where(SavedRace.user_id == user_id, SavedRace.race_id == race_id)
    ).one()
    return serialize_saved_race(row), created


def delete_saved_race(session: Session, user_id: str, race_id: str) -> dict:
    """Remove a saved race entry for user_id idempotently."""
    existing = session.get(SavedRace, (user_id, race_id))
    if existing is not None:
        session.delete(existing)
        session.flush()
    return {
        "contract_version": "2.0.0",
        "deleted": True,
        "race_id": race_id,
    }


def delete_all_saved_races(session: Session, user_id: str) -> dict:
    """Remove all saved race entries for user_id idempotently and return the count."""
    result = session.execute(delete(SavedRace).where(SavedRace.user_id == user_id))
    session.flush()
    return {
        "contract_version": "2.0.0",
        "deleted_count": int(result.rowcount or 0),
    }
