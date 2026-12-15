"""Objections from the public: the public form and the editorial queue."""

from datetime import datetime
from typing import Annotated

from pydantic import (
    AfterValidator,
    BaseModel,
    EmailStr,
    Field,
    HttpUrl,
    StringConstraints,
    field_validator,
)

from app.models.enums import ObjectionState, ObjectionType
from app.models.objection import LINK_MAX_LENGTH
from app.schemas.common import ApiModel


def _empty_to_none(value: object) -> object:
    """The form sends "" for fields left empty."""
    return None if isinstance(value, str) and not value.strip() else value


def _check_link_length(link: HttpUrl) -> HttpUrl:
    """Measure the link as it is stored: encoding "á" as "%C3%A1" makes it longer."""
    if len(str(link)) > LINK_MAX_LENGTH:
        raise ValueError(f"Odkaz môže mať najviac {LINK_MAX_LENGTH} znakov")
    return link


class ObjectionCreate(BaseModel):
    """The public form "Našiel si chybu?" (no login)."""

    type: ObjectionType
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=10, max_length=2000)]
    link: Annotated[HttpUrl, AfterValidator(_check_link_length)] | None = Field(
        default=None, description="Odkaz na dôkaz, nepovinný"
    )
    email: EmailStr | None = Field(default=None, description="Len na odpoveď, nepovinný")
    # Hidden in the form, people never see it. Robots fill in every field.
    website: str = Field(default="", max_length=500, description="Skryté pole, musí ostať prázdne")

    _empty = field_validator("link", "email", mode="before")(_empty_to_none)


class ObjectionPromise(ApiModel):
    id: int
    slug: str
    title: str


class ObjectionOut(ApiModel):
    id: int
    promise: ObjectionPromise
    type: ObjectionType
    text: str
    link: str | None
    email: str | None  # None also after the GDPR clean-up
    state: ObjectionState
    resolution: str | None
    created_at: datetime
    updated_at: datetime | None
    closed_at: datetime | None


class ObjectionUpdate(BaseModel):
    """Move the objection along. Closing it (vyriesena, zamietnuta) needs a resolution."""

    state: ObjectionState | None = None
    resolution: (
        Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=2000)]
        | None
    ) = Field(default=None, description="Ako sa námietka vybavila")
