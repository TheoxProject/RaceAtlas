"""Initial V2 Alembic migration creating the 4-table race-start schema."""

import sqlalchemy as sa
from alembic import op

revision = "0001_v2_race_starts_schema"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    """Create catalog_normalize SQL helper and the four V2 catalog tables."""
    op.execute(
        """
        CREATE OR REPLACE FUNCTION catalog_normalize(input_text text)
        RETURNS text
        LANGUAGE sql
        IMMUTABLE
        PARALLEL SAFE
        AS $$
            SELECT translate(
                replace(replace(lower(coalesce(input_text, '')), 'œ', 'oe'), 'æ', 'ae'),
                'àáâãäåçèéêëìíîïñòóôõöùúûüýÿ',
                'aaaaaaceeeeiiiinooooouuuuyy'
            );
        $$;
        """
    )

    op.create_table(
        "commune",
        sa.Column("id", sa.String(length=64), nullable=False),
        sa.Column("insee_code", sa.String(length=5), nullable=True),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("department", sa.String(length=2), nullable=False),
        sa.Column("longitude", sa.Float(), nullable=True),
        sa.Column("latitude", sa.Float(), nullable=True),
        sa.CheckConstraint(
            "department IN ('01','03','07','15','26','38','42','43','63','69','73','74')",
            name=op.f("ck_commune_department"),
        ),
        sa.CheckConstraint(
            "(longitude IS NULL) = (latitude IS NULL)",
            name=op.f("ck_commune_coordinate_pair"),
        ),
        sa.CheckConstraint(
            "longitude BETWEEN -180 AND 180",
            name=op.f("ck_commune_longitude"),
        ),
        sa.CheckConstraint(
            "latitude BETWEEN -90 AND 90",
            name=op.f("ck_commune_latitude"),
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_commune")),
        sa.UniqueConstraint("insee_code", name=op.f("uq_commune_insee_code")),
    )
    op.create_index(op.f("ix_commune_department"), "commune", ["department"], unique=False)

    op.create_table(
        "category",
        sa.Column("code", sa.String(length=64), nullable=False),
        sa.Column("label", sa.String(), nullable=False),
        sa.Column("sort_order", sa.Integer(), nullable=False),
        sa.PrimaryKeyConstraint("code", name=op.f("pk_category")),
    )

    op.create_table(
        "race",
        sa.Column("id", sa.String(length=64), nullable=False),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("event_name", sa.String(), nullable=True),
        sa.Column("race_date", sa.Date(), nullable=False),
        sa.Column("start_time", sa.Time(), nullable=True),
        sa.Column("discipline", sa.String(length=32), nullable=False),
        sa.Column("race_type", sa.String(length=32), nullable=False),
        sa.Column("organizer", sa.String(), nullable=True),
        sa.Column("commune_id", sa.String(length=64), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("source_url", sa.String(), nullable=True),
        sa.CheckConstraint(
            "discipline IN ('road','track','gravel','mtb','cyclocross')",
            name=op.f("ck_race_discipline"),
        ),
        sa.CheckConstraint(
            "(discipline = 'road' AND race_type IN ('road_race','time_trial','hill_climb')) OR "
            "(discipline = 'track' AND race_type = 'track') OR "
            "(discipline = 'gravel' AND race_type = 'gravel_race') OR "
            "(discipline = 'mtb' AND race_type IN ('xco','enduro','downhill')) OR "
            "(discipline = 'cyclocross' AND race_type = 'cyclocross')",
            name=op.f("ck_race_discipline_type"),
        ),
        sa.CheckConstraint(
            "status IN ('scheduled','cancelled','postponed')",
            name=op.f("ck_race_status"),
        ),
        sa.ForeignKeyConstraint(
            ["commune_id"], ["commune.id"], name=op.f("fk_race_commune_id_commune")
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_race")),
    )
    op.create_index(op.f("ix_race_commune_id"), "race", ["commune_id"], unique=False)
    op.create_index("ix_race_date_time", "race", ["race_date", "start_time"], unique=False)
    op.create_index(op.f("ix_race_discipline"), "race", ["discipline"], unique=False)
    op.create_index(op.f("ix_race_race_date"), "race", ["race_date"], unique=False)

    op.create_table(
        "race_category",
        sa.Column("race_id", sa.String(length=64), nullable=False),
        sa.Column("category_code", sa.String(length=64), nullable=False),
        sa.ForeignKeyConstraint(
            ["category_code"],
            ["category.code"],
            name=op.f("fk_race_category_category_code_category"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["race_id"],
            ["race.id"],
            name=op.f("fk_race_category_race_id_race"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("race_id", "category_code", name=op.f("pk_race_category")),
    )
    op.create_index(
        op.f("ix_race_category_category_code"),
        "race_category",
        ["category_code"],
        unique=False,
    )


def downgrade() -> None:
    """Drop all V2 catalog tables and the catalog_normalize SQL helper."""
    op.drop_index(op.f("ix_race_category_category_code"), table_name="race_category")
    op.drop_table("race_category")
    op.drop_index(op.f("ix_race_race_date"), table_name="race")
    op.drop_index(op.f("ix_race_discipline"), table_name="race")
    op.drop_index("ix_race_date_time", table_name="race")
    op.drop_index(op.f("ix_race_commune_id"), table_name="race")
    op.drop_table("race")
    op.drop_table("category")
    op.drop_index(op.f("ix_commune_department"), table_name="commune")
    op.drop_table("commune")
    op.execute("DROP FUNCTION IF EXISTS catalog_normalize(text);")
