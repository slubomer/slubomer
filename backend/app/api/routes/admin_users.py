"""User management. Admins only (with 2FA)."""

from typing import Annotated

from fastapi import APIRouter, Query, status

from app.api.deps import AdminUser
from app.core.db import DbSession
from app.schemas.admin import Reason
from app.schemas.user import UserCreate, UserOut, UserUpdate
from app.services import user_service

router = APIRouter(prefix="/admin/users", tags=["admin: users"])


@router.get("")
def list_users(admin: AdminUser, db: DbSession) -> list[UserOut]:
    return user_service.list_users(db)


@router.post("", status_code=status.HTTP_201_CREATED)
def create_user(body: UserCreate, admin: AdminUser, db: DbSession) -> UserOut:
    """New team member. They set up 2FA themselves after the first login."""
    return user_service.create_user(
        db, body.email, body.name, body.role, body.password, actor=admin
    )


@router.patch("/{user_id}")
def update_user(user_id: int, body: UserUpdate, admin: AdminUser, db: DbSession) -> UserOut:
    """Change e-mail, name, role, active state or reset the password.

    Deactivation and a password reset end the user's sessions.
    """
    return user_service.update_user(db, admin, user_id, **body.model_dump(exclude_unset=True))


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(
    user_id: int,
    admin: AdminUser,
    db: DbSession,
    reason: Annotated[Reason, Query(description="Prečo sa účet maže")],
) -> None:
    """Remove the account. Its personal data is wiped and it can't log in again.

    Removing your own account is refused (403). The old values stay in the audit log.
    """
    user_service.delete_user(db, admin, user_id, reason)
