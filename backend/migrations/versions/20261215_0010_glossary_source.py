"""Glossary: optional example, named source, placeholder terms from the prototype removed.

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

# Loaded by older versions at every Docker start. The real terms come from data/slovnik.json.
PLACEHOLDERS = (
    "parlament",
    "legislativa",
    "statny-rozpocet",
    "kompetencia",
    "vlada",
    "koalicia",
    "opozicia",
    "poslanec",
    "verdikt",
    "dokaz",
    "verejne-obstaravanie",
    "ustava",
    "zakon",
    "region",
    "samosprava",
    "infrastruktura",
    "volebne-obdobie",
    "verejne-sluzby",
    "zdravotna-starostlivost",
    "digitalizacia",
    "byrokracia",
)


def upgrade() -> None:
    op.alter_column("glossary_term", "example", existing_type=sa.String(300), nullable=True)
    op.add_column("glossary_term", sa.Column("source_name", sa.String(length=200), nullable=True))
    # A term with an audit entry was written or edited by the team, so it stays.
    op.execute(
        sa.text(
            "DELETE FROM glossary_term t WHERE t.slug IN :slugs AND NOT EXISTS ("
            "SELECT 1 FROM audit_log a WHERE a.entity = 'glossary_term' AND a.entity_id = t.id)"
        ).bindparams(sa.bindparam("slugs", PLACEHOLDERS, expanding=True))
    )


def downgrade() -> None:
    op.drop_column("glossary_term", "source_name")
    op.execute("UPDATE glossary_term SET example = '' WHERE example IS NULL")
    op.alter_column("glossary_term", "example", existing_type=sa.String(300), nullable=False)
