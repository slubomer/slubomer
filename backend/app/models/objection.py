"""An objection from the public: "this promise, verdict or evidence is wrong".

Anyone may send one from the public web, without logging in. The editorial
team works through them and records how each one was resolved.
"""

from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base
from app.models.enums import ObjectionState, ObjectionType, db_enum

LINK_MAX_LENGTH = 2000  # the form checks the same limit (app/schemas/objection.py)


class Objection(Base):
    __tablename__ = "objection"

    id: Mapped[int] = mapped_column(primary_key=True)
    promise_id: Mapped[int] = mapped_column(ForeignKey("promise.id"), index=True)
    type: Mapped[ObjectionType] = mapped_column(db_enum(ObjectionType))
    text: Mapped[str] = mapped_column(Text)
    # E.g. a document that proves it.
    link: Mapped[str | None] = mapped_column(String(LINK_MAX_LENGTH))
    # Only for replying (GDPR). Wiped 90 days after the objection is closed.
    email: Mapped[str | None] = mapped_column(String(254))

    state: Mapped[ObjectionState] = mapped_column(
        db_enum(ObjectionState), default=ObjectionState.NOVA, index=True
    )
    resolution: Mapped[str | None] = mapped_column(Text)  # how the team resolved it

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), index=True)

    promise: Mapped["Promise"] = relationship()  # noqa: F821
