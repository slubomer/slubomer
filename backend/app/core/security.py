"""Passwords, session tokens and 2FA codes. No database access here."""

import hashlib
import hmac
import re
import secrets
from datetime import UTC, datetime

import pyotp
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError

from app.core.config import settings

_hasher = PasswordHasher()

# Hash of a random password: lets a login with an unknown email take as long
# as one with a wrong password, so attackers can't tell which emails exist.
_DUMMY_HASH = _hasher.hash(secrets.token_urlsafe(16))

TOTP_ISSUER = "Sľubomer"

# Used when SECRET_KEY is not set: reset links then work only until the next start.
_FALLBACK_KEY = secrets.token_urlsafe(32)


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password_hash: str | None, password: str) -> bool:
    """Check a password. password_hash=None (unknown user) still costs one hash check."""
    try:
        _hasher.verify(password_hash or _DUMMY_HASH, password)
    except (VerifyMismatchError, InvalidHashError):
        return False
    return password_hash is not None


def password_needs_rehash(password_hash: str) -> bool:
    """True when the hash uses older argon2 parameters than the current ones."""
    return _hasher.check_needs_rehash(password_hash)


def new_session_token() -> str:
    """Random token for the cookie. Only its hash goes to the database."""
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def new_totp_secret() -> str:
    return pyotp.random_base32()


def totp_uri(secret: str, email: str) -> str:
    """otpauth:// link for authenticator apps (shown as a QR code by the frontend)."""
    return pyotp.TOTP(secret).provisioning_uri(name=email, issuer_name=TOTP_ISSUER)


def verify_totp(secret: str, code: str) -> bool:
    # valid_window=1 accepts the previous and next 30 s code (clock drift).
    return pyotp.TOTP(secret).verify(code.strip(), valid_window=1)


def utcnow() -> datetime:
    return datetime.now(UTC)


def as_utc(value: datetime) -> datetime:
    """SQLite returns datetimes without a time zone; treat them as UTC."""
    return value if value.tzinfo else value.replace(tzinfo=UTC)


# --- Password reset links ---
# The token is "<user id>.<expiry>.<signature>". The signature covers the current
# password hash, so the link stops working once the password changes (single use),
# and nothing has to be stored in the database.

# ASCII digits only: \d and isdigit() also accept characters that int() refuses.
_RESET_TOKEN = re.compile(r"([0-9]{1,10})\.([0-9]{1,12})\.([0-9a-f]{64})")
_MAX_USER_ID = 2**31 - 1  # app_user.id is a PostgreSQL INTEGER


def _reset_signature(payload: str, password_hash: str) -> str:
    key = (settings.secret_key or _FALLBACK_KEY).encode()
    return hmac.new(key, f"{payload}.{password_hash}".encode(), hashlib.sha256).hexdigest()


def password_reset_token(user_id: int, password_hash: str, expires: datetime) -> str:
    payload = f"{user_id}.{int(expires.timestamp())}"
    return f"{payload}.{_reset_signature(payload, password_hash)}"


def password_reset_user_id(token: str) -> int | None:
    """The user id in a well-formed, not expired token. The signature is checked
    separately (check_password_reset_token), because it needs the user's password hash.
    """
    match = _RESET_TOKEN.fullmatch(token)
    if match is None:
        return None
    user_id, expires = int(match[1]), int(match[2])
    if user_id > _MAX_USER_ID or expires <= utcnow().timestamp():
        return None
    return user_id


def check_password_reset_token(token: str, password_hash: str) -> bool:
    if not _RESET_TOKEN.fullmatch(token):
        return False  # compare_digest raises an error on non-ASCII text
    payload, _, signature = token.rpartition(".")
    return hmac.compare_digest(signature, _reset_signature(payload, password_hash))
