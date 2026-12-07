"""Extend race.ck_race_discipline_type to include cyclosportive, cycling_school, and randonnee."""

from alembic import op

revision = "0002_extend_race_types"
down_revision = "0001_v2_race_starts_schema"
branch_labels = None
depends_on = None

OLD_CHECK = (
    "(discipline = 'road' AND race_type IN ('road_race','time_trial','hill_climb')) OR "
    "(discipline = 'track' AND race_type = 'track') OR "
    "(discipline = 'gravel' AND race_type = 'gravel_race') OR "
    "(discipline = 'mtb' AND race_type IN ('xco','enduro','downhill')) OR "
    "(discipline = 'cyclocross' AND race_type = 'cyclocross')"
)

NEW_CHECK = (
    "(discipline = 'road' AND race_type IN ('road_race','time_trial','hill_climb',"
    "'cyclosportive','cycling_school','randonnee')) OR "
    "(discipline = 'track' AND race_type IN ('track','cycling_school')) OR "
    "(discipline = 'gravel' AND race_type IN "
    "('gravel_race','cyclosportive','randonnee')) OR "
    "(discipline = 'mtb' AND race_type IN ('xco','enduro','downhill',"
    "'cycling_school','randonnee')) OR "
    "(discipline = 'cyclocross' AND race_type IN ('cyclocross','cycling_school'))"
)


def upgrade() -> None:
    """Allow cyclosportive, cycling_school, and randonnee on eligible disciplines."""
    op.drop_constraint(op.f("ck_race_discipline_type"), "race", type_="check")
    op.create_check_constraint(op.f("ck_race_discipline_type"), "race", NEW_CHECK)


def downgrade() -> None:
    """Restore the original 9-type discipline/race_type check constraint."""
    op.drop_constraint(op.f("ck_race_discipline_type"), "race", type_="check")
    op.create_check_constraint(op.f("ck_race_discipline_type"), "race", OLD_CHECK)
