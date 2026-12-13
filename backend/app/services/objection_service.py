"""Objections from the public (B-06).

- Anyone may send one to a published promise. A hidden field and a limit per IP
  address keep robots and floods out.
- The editorial team moves it nova -> v_rieseni -> vyriesena / zamietnuta.
  Closing it needs a resolution. Every change goes to the audit log.
- GDPR: the e-mail is only for replying. It is wiped 90 days after closing.
"""

from collections import deque
from datetime import datetime, timedelta

from sqlalchemy import func, select, update
from sqlalchemy.orm import Session, selectinload

from app.core import security
from app.models import Objection, Promise, User
from app.models.enums import (
    CLOSED_OBJECTION_STATES,
    ObjectionState,
    ObjectionType,
    PromiseState,
)
from app.schemas.common import Page
from app.schemas.objection import ObjectionCreate, ObjectionOut
from app.services import audit
from app.services.errors import Invalid, NotFound, TooManyAttempts

# Spam protection: at most this many objections per IP address in one hour.
MAX_PER_HOUR = 5
# GDPR: how long the e-mail of a closed objection is kept.
EMAIL_KEPT_DAYS = 90

# When each IP address sent its recent objections. In memory: enough for one
# backend process, resets on restart.
_recent: dict[str, deque[datetime]] = {}


def _check_rate_limit(ip: str) -> None:
    now = security.utcnow()
    times = _recent.setdefault(ip, deque())
    while times and now - times[0] > timedelta(hours=1):
        times.popleft()
    if len(times) >= MAX_PER_HOUR:
        raise TooManyAttempts("Poslal si veľa upozornení za krátky čas, skús to o hodinu")
    times.append(now)


# --- Public -----------------------------------------------------------------


def create(db: Session, slug: str, data: ObjectionCreate, ip: str) -> None:
    """Save an objection to a published promise.

    A filled-in hidden field means a robot: it gets the same answer, but nothing
    is saved, so it can't tell it was caught.
    """
    promise = db.scalar(
        select(Promise).where(Promise.slug == slug, Promise.state == PromiseState.SCHVALENY)
    )
    if promise is None:
        raise NotFound("Sľub sa nenašiel")
    _check_rate_limit(ip)
    if data.website:
        return

    objection = Objection(
        promise=promise,
        type=data.type,
        text=data.text,
        link=str(data.link) if data.link else None,
        email=data.email.lower() if data.email else None,
    )
    db.add(objection)
    db.flush()  # assigns objection.id for the audit entry
    # No e-mail in the log: it must be possible to delete it later (GDPR).
    after = {"promise_id": promise.id, "type": data.type.value}
    audit.record(db, None, "create", "objection", objection.id, after=after)
    db.commit()


# --- Editorial --------------------------------------------------------------


def purge_old_emails(db: Session) -> int:
    """Wipe e-mails of objections closed more than 90 days ago. Returns how many.

    Runs before every editorial read, so an old e-mail is never shown, and can
    run daily as `python -m app.purge_objections`. Not logged in the audit:
    the log would otherwise keep the e-mail it is supposed to delete.
    """
    cutoff = security.utcnow() - timedelta(days=EMAIL_KEPT_DAYS)
    result = db.execute(
        update(Objection)
        .where(Objection.email.is_not(None), Objection.closed_at < cutoff)
        .values(email=None)
    )
    db.commit()
    return result.rowcount


def _get(db: Session, objection_id: int) -> Objection:
    objection = db.get(Objection, objection_id)
    if objection is None:
        raise NotFound("Námietka sa nenašla")
    return objection


def search(
    db: Session,
    *,
    state: ObjectionState | None = None,
    type: ObjectionType | None = None,
    promise_id: int | None = None,
    page: int = 1,
    page_size: int = 50,
) -> Page[ObjectionOut]:
    """Newest first, optionally only one state, type or promise."""
    purge_old_emails(db)
    stmt = select(Objection)
    if state:
        stmt = stmt.where(Objection.state == state)
    if type:
        stmt = stmt.where(Objection.type == type)
    if promise_id is not None:
        stmt = stmt.where(Objection.promise_id == promise_id)

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(
        stmt.options(selectinload(Objection.promise))
        .order_by(Objection.created_at.desc(), Objection.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return Page(
        items=[ObjectionOut.model_validate(o) for o in rows],
        total=total,
        page=page,
        page_size=page_size,
    )


def get(db: Session, objection_id: int) -> ObjectionOut:
    purge_old_emails(db)
    return ObjectionOut.model_validate(_get(db, objection_id))


def update_objection(
    db: Session,
    actor: User,
    objection_id: int,
    *,
    state: ObjectionState | None = None,
    resolution: str | None = None,
) -> ObjectionOut:
    """Change the state and/or the resolution.

    - A new objection can't go back to "nova".
    - Closing (vyriesena, zamietnuta) needs a resolution, sent now or earlier.
    - Reopening (back to v_rieseni) clears the closing time, so the GDPR clock stops.
    """
    objection = _get(db, objection_id)
    new_state = state or objection.state
    if state == ObjectionState.NOVA and objection.state != ObjectionState.NOVA:
        raise Invalid("Námietka sa nedá vrátiť do stavu „nová“")
    if new_state in CLOSED_OBJECTION_STATES and not (resolution or objection.resolution):
        raise Invalid("Pri uzavretí námietky napíš, ako sa vybavila")

    values: dict = {"state": new_state}
    if resolution is not None:
        values["resolution"] = resolution
    was_closed = objection.state in CLOSED_OBJECTION_STATES
    if new_state in CLOSED_OBJECTION_STATES and not was_closed:
        values["closed_at"] = security.utcnow()
    elif new_state not in CLOSED_OBJECTION_STATES:
        values["closed_at"] = None

    # Logs only the changed fields, so the e-mail never gets into the audit log.
    if audit.apply_changes(db, actor, objection, "objection", values):
        objection.updated_at = security.utcnow()
        db.commit()
    return ObjectionOut.model_validate(objection)
