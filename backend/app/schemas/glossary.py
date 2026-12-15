"""Glossary responses."""

from app.schemas.common import ApiModel


class GlossaryTermOut(ApiModel):
    slug: str
    name: str
    short: str
    long: str | None
    example: str | None
    wiki_url: str | None
    source_name: str | None
    stems: list[str]
