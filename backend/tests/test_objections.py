"""Objections from the public and how the editorial team resolves them (B-06)."""

from datetime import timedelta

import pyotp
import pytest
from fastapi.testclient import TestClient

from app.core import security
from app.main import app
from app.models import Objection
from app.models.enums import UserRole
from app.models.objection import LINK_MAX_LENGTH
from app.services import objection_service
from tests.test_admin_promises import API, audit_entries, editor, sourced_promise  # noqa: F401
from tests.test_auth import login, make_user

ADMIN = "/api/v1/admin/objections"
SEND = "/api/v1/promises/nove-cyklotrasy/objections"
VALID = {
    "type": "dokaz",
    "text": "Zákon už platí, pozrite si Slov-Lex.",
    "link": "https://www.slov-lex.sk/zakon/1",
    "email": "Obcan@Example.com",
}


@pytest.fixture(autouse=True)
def _reset_rate_limit():
    objection_service._recent.clear()  # the limit must not leak between tests


@pytest.fixture
def promise_id(editor) -> int:  # noqa: F811
    """A published promise "nove-cyklotrasy"."""
    promise_id = editor.post(f"{API}/promises", json=sourced_promise(editor)).json()["id"]
    editor.post(f"{API}/promises/{promise_id}/approve")
    return promise_id


def send(body: dict = VALID) -> int:
    return TestClient(app).post(SEND, json=body).status_code


def test_public_sends_objection_and_editor_sees_it(promise_id, editor):  # noqa: F811
    assert send() == 204

    page = editor.get(ADMIN).json()
    assert page["total"] == 1
    item = page["items"][0]
    assert item["promise"] == {
        "id": promise_id,
        "slug": "nove-cyklotrasy",
        "title": "Nové cyklotrasy",
    }
    assert (item["type"], item["state"], item["email"]) == ("dokaz", "nova", "obcan@example.com")
    assert item["link"] == "https://www.slov-lex.sk/zakon/1"
    assert editor.get(f"{ADMIN}/{item['id']}").json()["text"] == VALID["text"]


def test_form_sends_empty_optional_fields(promise_id, editor):  # noqa: F811
    assert send({**VALID, "link": "", "email": "  "}) == 204

    item = editor.get(ADMIN).json()["items"][0]
    assert (item["link"], item["email"]) == (None, None)


@pytest.mark.parametrize(
    "change",
    [
        {"type": "nieco"},
        {"text": "Kratke"},
        {"text": "         x         "},  # spaces don't count
        {"text": "x" * 2001},
        {"link": "nie-je-odkaz"},
        {"email": "nie-je-email"},
    ],
)
def test_invalid_objection_is_refused(promise_id, change):
    assert send({**VALID, **change}) == 422


def test_link_length_matches_the_database_column(promise_id, editor):  # noqa: F811
    start = "https://example.com/"
    longest = start + "a" * (LINK_MAX_LENGTH - len(start))

    assert send({**VALID, "link": longest}) == 204
    assert editor.get(ADMIN).json()["items"][0]["link"] == longest
    assert send({**VALID, "link": longest + "a"}) == 422
    # Short enough as typed, but too long once "á" is stored as "%C3%A1".
    assert send({**VALID, "link": start + "á" * 1000}) == 422


def test_objection_needs_a_published_promise(editor):  # noqa: F811
    editor.post(f"{API}/promises", json=sourced_promise(editor))  # a draft, not public

    assert send() == 404


def test_rate_limit_per_ip(promise_id):
    for _ in range(objection_service.MAX_PER_HOUR):
        assert send() == 204

    assert send() == 429


def test_robot_filling_hidden_field_is_ignored(promise_id, editor):  # noqa: F811
    assert send({**VALID, "website": "https://spam.example"}) == 204

    assert editor.get(ADMIN).json()["total"] == 0


def test_editor_resolves_objection(promise_id, editor, empty_factory):  # noqa: F811
    send()
    objection_id = editor.get(ADMIN).json()["items"][0]["id"]
    url = f"{ADMIN}/{objection_id}"

    assert editor.patch(url, json={"state": "v_rieseni"}).json()["state"] == "v_rieseni"
    # Closing needs to say how it was resolved.
    assert editor.patch(url, json={"state": "vyriesena"}).status_code == 422
    closed = editor.patch(url, json={"state": "vyriesena", "resolution": "Doplnili sme dôkaz."})
    assert closed.status_code == 200
    assert closed.json()["closed_at"] is not None
    # It can't go back to "nova".
    assert editor.patch(url, json={"state": "nova"}).status_code == 422

    assert [o["id"] for o in editor.get(ADMIN, params={"state": "vyriesena"}).json()["items"]] == [
        objection_id
    ]
    assert editor.get(ADMIN, params={"state": "nova"}).json()["total"] == 0

    entries = audit_entries(empty_factory, "objection")
    assert [e.action for e in entries] == ["create", "update", "update"]
    # The e-mail never goes to the audit log (it has to be deletable).
    assert all("email" not in str(e.before) + str(e.after) for e in entries)


def test_reopening_clears_closing_time(promise_id, editor):  # noqa: F811
    send()
    url = f"{ADMIN}/{editor.get(ADMIN).json()['items'][0]['id']}"
    editor.patch(url, json={"state": "zamietnuta", "resolution": "Dôkaz je v poriadku."})

    reopened = editor.patch(url, json={"state": "v_rieseni"}).json()

    assert (reopened["state"], reopened["closed_at"]) == ("v_rieseni", None)
    assert reopened["resolution"] == "Dôkaz je v poriadku."


def test_email_is_wiped_90_days_after_closing(promise_id, editor, empty_factory):  # noqa: F811
    send()
    send({**VALID, "email": "druhy@example.com"})
    old, recent = (o["id"] for o in reversed(editor.get(ADMIN).json()["items"]))
    for objection_id, days in ((old, 91), (recent, 30)):
        editor.patch(
            f"{ADMIN}/{objection_id}", json={"state": "vyriesena", "resolution": "Hotovo."}
        )
        with empty_factory() as db:
            db.get(Objection, objection_id).closed_at = security.utcnow() - timedelta(days=days)
            db.commit()

    assert editor.get(f"{ADMIN}/{old}").json()["email"] is None
    assert editor.get(f"{ADMIN}/{recent}").json()["email"] == "druhy@example.com"


def test_who_may_handle_objections(promise_id, empty_factory):
    send()
    assert TestClient(app).get(ADMIN).status_code == 401

    make_user(empty_factory, "p@example.com", UserRole.OVEROVATEL)
    assert login("p@example.com").get(ADMIN).status_code == 200

    admin = make_user(empty_factory, "a@example.com", UserRole.ADMIN, totp=True)
    browser = login("a@example.com", totp_code=pyotp.TOTP(admin.totp_secret).now())
    assert browser.get(ADMIN).status_code == 200
