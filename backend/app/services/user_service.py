"""User management for admins."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core import security
from app.core.text import sk_sort_key
from app.models import User
from app.models.enums import UserRole
from app.services import audit, auth_service
from app.services.errors import Conflict, Forbidden, NotFound

# What a removed account shows in the history instead of the person's name.
DELETED_NAME = "Zmazaný účet"


def list_users(db: Session) -> list[User]:
    # Sorted in Python: Slovak alphabet, case-insensitive (the team is small).
    users = db.scalars(select(User).where(User.deleted_at.is_(None)))
    return sorted(users, key=lambda u: sk_sort_key(u.name))


def _get(db: Session, user_id: int) -> User:
    """An existing account. A removed one counts as not found."""
    user = db.get(User, user_id)
    if user is None or user.deleted_at is not None:
        raise NotFound("Používateľ sa nenašiel")
    return user


def _check_email_free(db: Session, email: str, *, except_id: int | None = None) -> None:
    taken = db.scalar(select(User.id).where(User.email == email))
    if taken is not None and taken != except_id:
        raise Conflict("Používateľ s týmto e-mailom už existuje")


def create_user(
    db: Session,
    email: str,
    name: str,
    role: UserRole,
    password: str,
    *,
    actor: User | None = None,
) -> User:
    """actor = the admin creating the account, None when created from the CLI."""
    email = auth_service.normalize_email(email)
    _check_email_free(db, email)
    user = User(
        email=email, name=name.strip(), role=role, password_hash=security.hash_password(password)
    )
    db.add(user)
    db.flush()  # assigns user.id for the audit entry
    audit.record(db, actor, "create", "app_user", user.id, after=audit.snapshot(user))
    db.commit()
    return user


def update_user(
    db: Session,
    acting: User,
    user_id: int,
    *,
    email: str | None = None,
    name: str | None = None,
    role: UserRole | None = None,
    is_active: bool | None = None,
    password: str | None = None,
) -> User:
    user = _get(db, user_id)

    # An admin can't lock themselves out by mistake.
    if user.id == acting.id and (is_active is False or (role and role != UserRole.ADMIN)):
        raise Forbidden("Vlastný účet si nemôžeš deaktivovať ani odobrať rolu admina")

    before = audit.snapshot(user)
    if email is not None:
        email = auth_service.normalize_email(email)
        _check_email_free(db, email, except_id=user.id)
        user.email = email
    if name is not None:
        user.name = name.strip()
    if role is not None:
        user.role = role
    if is_active is not None:
        user.is_active = is_active
    if password is not None:
        user.password_hash = security.hash_password(password)
        user.failed_logins = 0
        user.locked_until = None

    old_values, new_values = audit.changes(before, audit.snapshot(user))
    if password is not None:
        new_values["password_reset"] = True  # the hash itself never goes to the log
    if new_values:
        audit.record(db, acting, "update", "app_user", user.id, before=old_values, after=new_values)
    db.commit()

    # A deactivated user or a reset password ends all existing logins.
    if is_active is False or password is not None:
        auth_service.end_all_sessions(db, user)
    return user


def delete_user(db: Session, acting: User, user_id: int, reason: str) -> None:
    """Remove an account: it can't log in, disappears from the list and loses its
    personal data. The row itself stays, because the append-only audit log points
    to it as the author of past changes.
    """
    user = _get(db, user_id)
    if user.id == acting.id:
        raise Forbidden("Vlastný účet si nemôžeš odstrániť")

    before = audit.snapshot(user)
    # A placeholder e-mail frees the real one for a new account.
    user.email = f"zmazany-{user.id}@deleted.invalid"
    user.name = DELETED_NAME
    # Nobody knows this password, so the account can never log in again.
    user.password_hash = security.hash_password(security.new_session_token())
    user.totp_secret = None
    user.totp_enabled = False
    user.is_active = False
    user.failed_logins = 0
    user.locked_until = None
    user.deleted_at = security.utcnow()

    audit.record(db, acting, "delete", "app_user", user.id, before=before, reason=reason)
    db.commit()
    auth_service.end_all_sessions(db, user)
