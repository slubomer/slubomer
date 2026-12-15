"""Glossary: the example is optional, the source has a name.

Revision ID: 0010
Revises: 0009
Create Date: 2026-12-15
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0010"
down_revision: str | None = "0009"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.alter_column("glossary_term", "example", existing_type=sa.String(300), nullable=True)
    op.add_column("glossary_term", sa.Column("source_name", sa.String(length=200), nullable=True))


def downgrade() -> None:
    op.drop_column("glossary_term", "source_name")
    op.execute("UPDATE glossary_term SET example = '' WHERE example IS NULL")
    op.alter_column("glossary_term", "example", existing_type=sa.String(300), nullable=False)
