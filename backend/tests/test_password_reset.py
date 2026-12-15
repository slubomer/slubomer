"""Forgotten password: reset link by e-mail."""

import re
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta

import pyotp
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.core import security
from app.main import app
from app.models import AuditLog, User
from app.models.enums import UserRole
from app.services import auth_service, mail, user_service
from app.services.errors import ServiceError
from tests.test_auth import PASSWORD, login, make_user

FORGOT = "/api/v1/auth/password/forgot"
RESET = "/api/v1/auth/password/reset"
NEW_PASSWORD = "uplne-nove-heslo-456"


@pytest.fixture(autouse=True)
def outbox(monkeypatch) -> list[dict]:
    """E-mails "sent" during the test, instead of a real SMTP server."""
    sent: list[dict] = []
    monkeypatch.setattr(mail, "send", lambda to, subject, body: sent.append(locals()))
    auth_service._last_reset_mail.clear()  # the cooldown must not leak between tests
    return sent


def token_from(email: dict) -> str:
    return re.search(r"obnovenie-hesla\?token=(\S+)", email["body"]).group(1)


def test_forgot_sends_link_only_to_existing_account(empty_factory, outbox):
    make_user(empty_factory, "a@example.com", UserRole.REDAKTOR)
    browser = TestClient(app)

    assert browser.post(FORGOT, json={"email": " A@Example.com "}).status_code == 204
    # An unknown e-mail gets the same answer, but no e-mail goes out.
    assert browser.post(FORGOT, json={"email": "nikto@example.com"}).status_code == 204

    assert [m["to"] for m in outbox] == ["a@example.com"]
    assert "http://localhost:3000/admin/obnovenie-hesla?token=" in outbox[0]["body"]


def test_deactivated_account_gets_no_link(empty_factory, outbox):
    user = make_user(empty_factory, "a@example.com", UserRole.REDAKTOR)
    with empty_factory() as db:
        db.get(User, user.id).is_active = False
        db.commit()

    TestClient(app).post(FORGOT, json={"email": "a@example.com"})

    assert outbox == []


def test_repeated_requests_are_throttled(empty_factory, outbox):
    make_user(empty_factory, "a@example.com", UserRole.REDAKTOR)
    browser = TestClient(app)

    for _ in range(3):
        assert browser.post(FORGOT, json={"email": "a@example.com"}).status_code == 204

    assert len(outbox) == 1


def test_reset_sets_new_password_and_logs_out_everywhere(empty_factory, outbox):
    user = make_user(empty_factory, "a@example.com", UserRole.REDAKTOR)
    logged_in = login("a@example.com")
    TestClient(app).post(FORGOT, json={"email": "a@example.com"})

    body = {"token": token_from(outbox[0]), "new_password": NEW_PASSWORD}
    assert TestClient(app).post(RESET, json=body).status_code == 204

    assert logged_in.get("/api/v1/auth/me").status_code == 401
    assert login("a@example.com").last_status == 401
    assert login("a@example.com", NEW_PASSWORD).last_status == 200
    with empty_factory() as db:
        entry = db.scalar(select(AuditLog).where(AuditLog.action == "reset_password"))
        assert (entry.actor_id, entry.entity_id) == (user.id, user.id)


def test_link_works_only_once(empty_factory, outbox):
    make_user(empty_factory, "a@example.com", UserRole.REDAKTOR)
    TestClient(app).post(FORGOT, json={"email": "a@example.com"})
    body = {"token": token_from(outbox[0]), "new_password": NEW_PASSWORD}

    assert TestClient(app).post(RESET, json=body).status_code == 204
    again = TestClient(app).post(RESET, json={**body, "new_password": "este-ine-heslo-789"})

    assert again.status_code == 400
    assert login("a@example.com", NEW_PASSWORD).last_status == 200


def test_link_works_only_once_for_concurrent_requests(postgres_factory, monkeypatch):
    """Needs PostgreSQL: SQLite has no row locks."""
    user = make_user(postgres_factory, "a@example.com", UserRole.REDAKTOR)
    with postgres_factory() as db:
        token = security.password_reset_token(
            user.id,
            db.get(User, user.id).password_hash,
            security.utcnow() + timedelta(minutes=10),
        )

    # Pause after the token check, so without the lock both requests would pass it.
    check = security.check_password_reset_token

    def slow_check(*args) -> bool:
        result = check(*args)
        time.sleep(0.5)
        return result

    monkeypatch.setattr(security, "check_password_reset_token", slow_check)

    def reset(password: str) -> bool:
        with postgres_factory() as db:
            try:
                auth_service.reset_password(db, token, password)
            except ServiceError:
                return False
            return True

    passwords = [NEW_PASSWORD, "este-ine-heslo-789"]
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(reset, passwords))

    assert sorted(results) == [False, True]
    # The password from the successful request is the one that stays.
    with postgres_factory() as db:
        password_hash = db.get(User, user.id).password_hash
    assert security.verify_password(password_hash, passwords[results.index(True)])


def test_malformed_token_is_refused(empty_factory):
    user = make_user(empty_factory, "a@example.com", UserRole.REDAKTOR)
    with empty_factory() as db:
        password_hash = db.get(User, user.id).password_hash
    valid = security.password_reset_token(
        user.id, password_hash, security.utcnow() + timedelta(minutes=10)
    )
    user_id, expiry, signature = valid.split(".")

    malformed = [
        f"².{expiry}.{signature}",  # isdigit() is True, but int() fails
        f"{user_id}.²{expiry}.{signature}",
        f"{2**31}.{expiry}.{signature}",  # doesn't fit the database INTEGER
        f"{'9' * 100}.{expiry}.{signature}",
        f"{user_id}.{expiry}.{'é' * 64}",  # not ASCII
        f"{user_id}.{expiry}.{'g' * 64}",  # not hexadecimal
        f"{user_id}.{expiry}.{signature[:-1]}",
        f"{user_id}.{expiry}.{signature}0",
        f"{valid}\n",
        f"{valid}.x",
    ]
    for token in malformed:
        response = TestClient(app).post(RESET, json={"token": token, "new_password": NEW_PASSWORD})
        assert response.status_code == 400, token
        assert not security.check_password_reset_token(token, password_hash), token
    assert login("a@example.com", PASSWORD).last_status == 200


def test_expired_or_forged_token_is_refused(empty_factory):
    user = make_user(empty_factory, "a@example.com", UserRole.REDAKTOR)
    with empty_factory() as db:
        password_hash = db.get(User, user.id).password_hash
    expired = security.password_reset_token(
        user.id, password_hash, security.utcnow() - timedelta(minutes=1)
    )
    valid = security.password_reset_token(
        user.id, password_hash, security.utcnow() + timedelta(minutes=10)
    )
    user_id, expiry, signature = valid.split(".")
    other_user = f"{user_id}9.{expiry}.{signature}"
    bad_signature = f"{user_id}.{expiry}.{'0' * len(signature)}"

    for token in [expired, other_user, bad_signature, "nezmysel", ""]:
        response = TestClient(app).post(RESET, json={"token": token, "new_password": NEW_PASSWORD})
        assert response.status_code == 400, token
    assert login("a@example.com", PASSWORD).last_status == 200


def test_reset_keeps_2fa_and_unlocks_account(empty_factory, outbox):
    user = make_user(empty_factory, "a@example.com", UserRole.ADMIN, totp=True)
    with empty_factory() as db:
        db.get(User, user.id).locked_until = security.utcnow() + timedelta(minutes=10)
        db.commit()
    TestClient(app).post(FORGOT, json={"email": "a@example.com"})

    body = {"token": token_from(outbox[0]), "new_password": NEW_PASSWORD}
    assert TestClient(app).post(RESET, json=body).status_code == 204

    # No longer locked, but the code from the app is still required.
    assert login("a@example.com", NEW_PASSWORD).last_status == 401
    code = pyotp.TOTP(user.totp_secret).now()
    assert login("a@example.com", NEW_PASSWORD, code).last_status == 200


def test_short_new_password_is_refused(empty_factory, outbox):
    make_user(empty_factory, "a@example.com", UserRole.REDAKTOR)
    TestClient(app).post(FORGOT, json={"email": "a@example.com"})

    body = {"token": token_from(outbox[0]), "new_password": "kratke"}
    assert TestClient(app).post(RESET, json=body).status_code == 422


def test_password_change_invalidates_old_link(empty_factory, outbox):
    user = make_user(empty_factory, "a@example.com", UserRole.REDAKTOR)
    TestClient(app).post(FORGOT, json={"email": "a@example.com"})
    with empty_factory() as db:
        admin = make_user(empty_factory, "admin@example.com", UserRole.ADMIN)
        user_service.update_user(db, db.get(User, admin.id), user.id, password=NEW_PASSWORD)

    body = {"token": token_from(outbox[0]), "new_password": "este-ine-heslo-789"}
    assert TestClient(app).post(RESET, json=body).status_code == 400
