"""Import glossary terms from the JSON file (format: app/schemas/glossary_import.py).

Safe to run repeatedly: only new terms are added. Terms that are already in the
glossary keep the editors' changes, and terms the editors deleted don't come back.
"""

import re

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.text import slugify
from app.models import AuditLog, GlossaryTerm
from app.schemas.glossary_import import GlossaryImportFile
from app.services import audit

_ENDING = re.compile(r"(ia|ie|[aeiouyáéíóúý])$")


def stems_for(name: str) -> list[str]:
    """Word starts that also match inflected forms: "dlhová brzda" -> "dlhovej brzde".

    Abbreviations get none. The frontend then looks for the exact name, so "VO"
    doesn't match the word "vo".
    """
    if any(sum(ch.isupper() for ch in word) > 1 for word in name.split()):
        return []
    # "cirkulárna (obehová) ekonomika" -> without the brackets; "a / b" -> only "a".
    plain = re.sub(r"\(.*?\)", " ", name).split("/")[0]
    words = plain.lower().split()
    if not words or not all(re.fullmatch(r"[\w-]+", word) for word in words):
        return []
    # Short words stay whole, their start alone would match too much.
    starts = [_ENDING.sub("", word) if len(word) > 4 else word for word in words]
    return [r"\p{L}*\s+".join(starts)]


def _deleted_slugs(db: Session) -> set[str]:
    """Terms the editors deleted. The audit log keeps the whole deleted row."""
    rows = db.scalars(
        select(AuditLog.before).where(
            AuditLog.entity == "glossary_term", AuditLog.action == "delete"
        )
    )
    return {row["slug"] for row in rows if row}


def import_glossary(db: Session, data: GlossaryImportFile, source: str = "") -> int:
    """Add the new terms in one transaction. Returns how many were added."""
    skip = set(db.scalars(select(GlossaryTerm.slug))) | _deleted_slugs(db)
    in_file: set[str] = set()
    created = 0
    for item in data.slova:
        base = slug = slugify(item.slovo, max_length=90)
        # Different terms may share a slug ("SŠ", "SS"). Numbered by order in the file.
        n = 2
        while slug in in_file:
            slug = f"{base}-{n}"
            n += 1
        in_file.add(slug)
        if slug in skip:
            continue
        db.add(
            GlossaryTerm(
                slug=slug,
                name=item.slovo,
                short=item.vysvetlenie,
                wiki_url=item.zdroj.url if item.zdroj else None,
                source_name=item.zdroj.nazov if item.zdroj else None,
                stems=stems_for(item.slovo),
            )
        )
        created += 1

    if created:
        after = {"created": created, "source": source, "meta": data.meta.model_dump(mode="json")}
        audit.record(db, None, "import", "glossary_term", None, after=after)
    db.commit()
    return created
