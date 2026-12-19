"""Objections from the public, for the editorial team (B-06).

Editor and political scientist both read and resolve them (admin too).
"""

from typing import Annotated

from fastapi import APIRouter, Query

from app.api.deps import EditorialUser
from app.core.db import DbSession
from app.models.enums import ObjectionState, ObjectionType
from app.schemas.common import Page
from app.schemas.objection import ObjectionOut, ObjectionUpdate
from app.services import objection_service

router = APIRouter(prefix="/admin/objections", tags=["admin: objections"])


@router.get("")
def list_objections(
    user: EditorialUser,
    db: DbSession,
    state: ObjectionState | None = None,
    type: ObjectionType | None = None,
    promise_id: Annotated[int | None, Query(description="Len námietky k jednému sľubu")] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=200)] = 50,
) -> Page[ObjectionOut]:
    """Newest first."""
    return objection_service.search(
        db, state=state, type=type, promise_id=promise_id, page=page, page_size=page_size
    )


@router.get("/{objection_id}")
def get_objection(objection_id: int, user: EditorialUser, db: DbSession) -> ObjectionOut:
    return objection_service.get(db, objection_id)


@router.patch("/{objection_id}")
def update_objection(
    objection_id: int, body: ObjectionUpdate, user: EditorialUser, db: DbSession
) -> ObjectionOut:
    """Change the state and/or write how it was resolved.

    Closing (vyriesena, zamietnuta) needs a resolution, otherwise 422.
    It can't go back to "nova". The change goes to the audit log.
    """
    return objection_service.update_objection(
        db, user, objection_id, state=body.state, resolution=body.resolution
    )
