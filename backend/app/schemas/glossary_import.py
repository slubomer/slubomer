"""Format of the glossary file (data/slovnik.json).

{"meta": {...}, "slova": [{"slovo": ..., "vysvetlenie": ..., "zdroj": {"nazov": ..., "url": ...}}]}

Field names stay in Slovak, the same as in the file the AI team prepares.
"""

from pydantic import BaseModel, Field

from app.schemas.admin import Url
from app.schemas.promise_import import ImportMeta


class TermSourceIn(BaseModel):
    nazov: str = Field(min_length=1, max_length=200)
    url: Url = Field(max_length=500)


class TermIn(BaseModel):
    slovo: str = Field(min_length=1, max_length=100)
    vysvetlenie: str = Field(min_length=1, max_length=300)
    zdroj: TermSourceIn | None = None


class GlossaryImportFile(BaseModel):
    meta: ImportMeta = Field(default_factory=ImportMeta)
    slova: list[TermIn]
