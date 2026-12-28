"""Password hashing, access tokens (JWT) and refresh tokens (opaque, rotated, stored hashed)."""

import hashlib
import secrets
from datetime import timedelta

import jwt
from pwdlib import PasswordHash
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from ..db import utcnow
from ..models import RefreshToken, User
from .config import settings

password_hash = PasswordHash.recommended()  # argon2id

# Verifying against this when the email doesn't exist keeps login timing constant,
# so response time doesn't reveal which emails have accounts.
_DUMMY_HASH = password_hash.hash("timing-equaliser")


class InvalidToken(Exception):
    pass


def hash_password(password: str) -> str:
    return password_hash.hash(password)


def verify_password(password: str, hashed: str) -> bool:
    return password_hash.verify(password, hashed)


def authenticate(db: Session, email: str, password: str) -> User | None:
    user = db.scalar(select(User).where(User.email == email.strip().lower()))
    if user is None:
        verify_password(password, _DUMMY_HASH)
        return None
    return user if verify_password(password, user.hashed_password) else None


# ---------- Access tokens ----------

def create_access_token(user_id: int) -> tuple[str, int]:
    """Returns (token, lifetime in seconds)."""
    lifetime = settings.access_token_expire_minutes * 60
    now = utcnow()
    payload = {"sub": str(user_id), "type": "access", "iat": now, "exp": now + timedelta(seconds=lifetime)}
    return jwt.encode(payload, settings.secret_key, algorithm=settings.jwt_algorithm), lifetime


def decode_access_token(token: str) -> int:
    try:
        payload = jwt.decode(token, settings.secret_key, algorithms=[settings.jwt_algorithm])
        if payload.get("type") != "access":
            raise InvalidToken
        return int(payload["sub"])
    except (jwt.InvalidTokenError, KeyError, ValueError) as exc:
        raise InvalidToken from exc


# ---------- Refresh tokens ----------

def _hash_token(raw: str) -> str:
    return hashlib.sha256(raw.encode()).hexdigest()


def issue_refresh_token(db: Session, user_id: int) -> str:
    raw = secrets.token_urlsafe(48)
    db.add(
        RefreshToken(
            user_id=user_id,
            token_hash=_hash_token(raw),
            expires_at=utcnow() + timedelta(days=settings.refresh_token_expire_days),
        )
    )
    return raw


def revoke_all_refresh_tokens(db: Session, user_id: int) -> None:
    db.execute(
        update(RefreshToken)
        .where(RefreshToken.user_id == user_id, RefreshToken.revoked_at.is_(None))
        .values(revoked_at=utcnow())
    )


ROTATION_GRACE = timedelta(seconds=20)


def rotate_refresh_token(db: Session, raw: str) -> tuple[User, str]:
    """Swap a valid refresh token for a new one (single use).

    If a token that was already used is presented again, someone may have stolen it:
    every session for that user is revoked and they must log in again. The one exception
    is a token rotated in the last few seconds, which is what two browser tabs refreshing
    at the same moment look like.
    """
    now = utcnow()
    record = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == _hash_token(raw)))
    if record is None or record.expires_at <= now:
        raise InvalidToken
    if record.revoked_at is not None:
        concurrent = record.rotated_at is not None and now - record.rotated_at <= ROTATION_GRACE
        if not concurrent:
            revoke_all_refresh_tokens(db, record.user_id)
            db.commit()
            raise InvalidToken
    else:
        record.revoked_at = record.rotated_at = now

    new_raw = issue_refresh_token(db, record.user_id)
    db.commit()
    return record.user, new_raw


def revoke_refresh_token(db: Session, raw: str) -> None:
    record = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == _hash_token(raw)))
    if record is not None and record.revoked_at is None:
        record.revoked_at = utcnow()
        db.commit()
