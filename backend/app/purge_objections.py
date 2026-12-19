"""Wipe e-mails of objections closed more than 90 days ago (GDPR).

Run it daily, e.g. from cron:
    docker compose exec backend python -m app.purge_objections
"""

from app.core.db import SessionLocal
from app.services.objection_service import purge_old_emails


def main() -> None:
    with SessionLocal() as db:
        print(f"Zmazané e-maily: {purge_old_emails(db)}")


if __name__ == "__main__":
    main()
