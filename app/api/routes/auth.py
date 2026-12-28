from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.responses import JSONResponse
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select

from ...core import security
from ...core.config import settings
from ...models import User
from ...schemas.auth import TokenOut, UserCreate, UserOut
from ..deps import DbSession, client_ip, login_limiter

router = APIRouter(prefix="/auth", tags=["auth"])


def set_refresh_cookie(response: Response, raw: str) -> None:
    response.set_cookie(
        key=settings.refresh_cookie_name,
        value=raw,
        max_age=settings.refresh_token_expire_days * 24 * 3600,
        httponly=True,  # not readable from JavaScript, so XSS can't steal it
        secure=settings.cookie_secure,
        samesite="lax",
        path="/",
    )


def _tokens(response: Response, db: DbSession, user: User) -> TokenOut:
    raw = security.issue_refresh_token(db, user.id)
    db.commit()
    set_refresh_cookie(response, raw)
    access, lifetime = security.create_access_token(user.id)
    return TokenOut(access_token=access, expires_in=lifetime)


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(payload: UserCreate, db: DbSession):
    email = payload.email.strip().lower()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists")
    user = User(
        email=email,
        full_name=(payload.full_name or "").strip() or None,
        hashed_password=security.hash_password(payload.password),
    )
    db.add(user)
    db.commit()
    return user


@router.post("/login", response_model=TokenOut)
def login(
    request: Request,
    response: Response,
    form: Annotated[OAuth2PasswordRequestForm, Depends()],
    db: DbSession,
):
    """OAuth2 password flow: send `username` (your email) and `password` as form data.

    Returns a short-lived access token and sets a long-lived, httpOnly refresh cookie.
    """
    # Failed attempts are limited per IP, and per account too: IPs can be rotated or spoofed, but guessing
    # one account's password stays bounded either way. The demo account's password is public, so it
    # skips the account limit (otherwise one person could lock everyone out of the demo).
    email = form.username.strip().lower()
    keys = [f"login:ip:{client_ip(request)}"]
    if email != settings.demo_email:
        keys.append(f"login:account:{email}")
    waits = [w for k in keys if (w := login_limiter.retry_after(k)) is not None]
    if waits:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "Too many login attempts. Try again shortly.",
            headers={"Retry-After": str(max(waits))},
        )

    user = security.authenticate(db, form.username, form.password)
    if user is None:
        for k in keys:
            login_limiter.record(k)
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED, "Incorrect email or password", headers={"WWW-Authenticate": "Bearer"}
        )
    return _tokens(response, db, user)


@router.post("/refresh", response_model=TokenOut)
def refresh(request: Request, response: Response, db: DbSession):
    """Exchange the refresh cookie for a new access token. The cookie is rotated each time."""
    raw = request.cookies.get(settings.refresh_cookie_name)
    if not raw:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not logged in")
    try:
        user, new_raw = security.rotate_refresh_token(db, raw)
    except security.InvalidToken:
        # Return (not raise) so the cookie deletion is actually sent.
        expired = JSONResponse({"detail": "Session expired. Please log in again."}, status.HTTP_401_UNAUTHORIZED)
        expired.delete_cookie(settings.refresh_cookie_name, path="/")
        return expired
    set_refresh_cookie(response, new_raw)
    access, lifetime = security.create_access_token(user.id)
    return TokenOut(access_token=access, expires_in=lifetime)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(request: Request, response: Response, db: DbSession):
    raw = request.cookies.get(settings.refresh_cookie_name)
    if raw:
        security.revoke_refresh_token(db, raw)
    response.delete_cookie(settings.refresh_cookie_name, path="/")
