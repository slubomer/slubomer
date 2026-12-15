"""Import of glossary terms from JSON (format of data/slovnik.json)."""

import json
from pathlib import Path

import pytest
from pydantic import ValidationError
from sqlalchemy import select

from app.models import AuditLog, GlossaryTerm
from app.schemas.glossary_import import GlossaryImportFile
from app.seed import seed_glossary
from app.services import glossary_service
from app.services.glossary_import_service import import_glossary, stems_for
from tests.test_admin_promises import editor  # noqa: F401

DATA_FILE = Path(__file__).resolve().parents[2] / "data" / "slovnik.json"
SOURCE = {"nazov": "Ministerstvo práce", "url": "https://www.employment.gov.sk/"}
FILE = {
    "meta": {"generovane_ai": True},
    "slova": [
        {"slovo": "dlhová brzda", "vysvetlenie": "Pravidlo o dlhu štátu.", "zdroj": SOURCE},
        {"slovo": "SŠ", "vysvetlenie": "Stredná škola.", "zdroj": None},
        {"slovo": "SS", "vysvetlenie": "Iná skratka s rovnakým slugom."},
    ],
}


def run(db, data: dict = FILE) -> int:
    return import_glossary(db, GlossaryImportFile.model_validate(data), source="test")


def terms(db) -> dict[str, GlossaryTerm]:
    return {t.slug: t for t in db.scalars(select(GlossaryTerm))}


def test_import_adds_terms_with_source(empty_factory):
    with empty_factory() as db:
        assert run(db) == 3

        found = terms(db)
        assert set(found) == {"dlhova-brzda", "ss", "ss-2"}
        term = found["dlhova-brzda"]
        assert (term.name, term.short) == ("dlhová brzda", "Pravidlo o dlhu štátu.")
        assert (term.source_name, term.wiki_url) == (SOURCE["nazov"], SOURCE["url"])
        assert term.example is None
        assert found["ss"].wiki_url is None
        entry = db.scalar(select(AuditLog).where(AuditLog.entity == "glossary_term"))
        assert (entry.action, entry.after["created"]) == ("import", 3)


def test_reimport_keeps_edits_and_deletions(editor, empty_factory):  # noqa: F811
    with empty_factory() as db:
        run(db)
        ids = {slug: t.id for slug, t in terms(db).items()}
    url = "/api/v1/admin/glossary"
    edit = {"name": "Dlhová brzda", "short": "Upravené."}
    assert editor.patch(f"{url}/{ids['dlhova-brzda']}", json=edit).status_code == 200
    assert editor.delete(f"{url}/{ids['ss']}", params={"reason": "Netreba"}).status_code == 204

    with empty_factory() as db:
        assert run(db) == 0
        found = terms(db)
        assert set(found) == {"dlhova-brzda", "ss-2"}
        assert found["dlhova-brzda"].short == "Upravené."


@pytest.mark.parametrize(
    ("name", "stems"),
    [
        ("VO", []),  # abbreviations are matched exactly
        ("eKASA", []),
        ("MPRV SR", []),
        ("inklúzia", ["inklúz"]),
        ("dlhová brzda", [r"dlhov\p{L}*\s+brzd"]),
        ("rovná daň", [r"rovn\p{L}*\s+daň"]),
        ("cirkulárna (obehová) ekonomika", [r"cirkulárn\p{L}*\s+ekonomik"]),
        ("uhlíková stopa / neutralita", [r"uhlíkov\p{L}*\s+stop"]),
    ],
)
def test_stems(name, stems):
    assert stems_for(name) == stems


def test_invalid_file_is_refused():
    with pytest.raises(ValidationError):
        GlossaryImportFile.model_validate({"slova": [{"slovo": "AI"}]})


def test_data_file_is_added_to_the_built_in_terms(empty_factory):
    data = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    with empty_factory() as db:
        seed_glossary(db)
        built_in = {slug: t.short for slug, t in terms(db).items()}

        created = run(db, data)

        found = terms(db)
        assert created > 0 and len(found) == len(built_in) + created
        assert all(found[slug].short == short for slug, short in built_in.items())
        assert len(glossary_service.list_terms(db)) == len(found)
        assert run(db, data) == 0
