"""Add saved_race table for per-user My Season race tracking."""

import sqlalchemy as sa
from alembic import op

revision = "0003_saved_race_table"
down_revision = "0002_extend_race_types"
branch_labels = None
depends_on = None


def upgrade() -> None:
    """Create the saved_race table, constraints, and lookup indexes."""
    op.create_table(
        "saved_race",
        sa.Column("user_id", sa.String(length=128), nullable=False),
        sa.Column("race_id", sa.String(length=64), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False),
        sa.Column("note", sa.String(length=500), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.CheckConstraint(
            "status IN ('interested','planned','registered','completed')",
            name=op.f("ck_saved_race_status"),
        ),
        sa.ForeignKeyConstraint(
            ["race_id"],
            ["race.id"],
            name=op.f("fk_saved_race_race_id_race"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("user_id", "race_id", name=op.f("pk_saved_race")),
    )
    op.create_index(op.f("ix_saved_race_race_id"), "saved_race", ["race_id"], unique=False)
    op.create_index(
        "ix_saved_race_user_updated", "saved_race", ["user_id", "updated_at"], unique=False
    )


def downgrade() -> None:
    """Drop the saved_race table and its indexes."""
    op.drop_index("ix_saved_race_user_updated", table_name="saved_race")
    op.drop_index(op.f("ix_saved_race_race_id"), table_name="saved_race")
    op.drop_table("saved_race")
