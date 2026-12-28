from typing import Annotated

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from ..core.config import settings
from ..core.rate_limit import SlidingWindowLimiter
from ..core.security import InvalidToken, decode_access_token
from ..db import get_db
from ..models import User

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")
login_limiter = SlidingWindowLimiter(settings.login_rate_limit, settings.login_rate_window_seconds)

DbSession = Annotated[Session, Depends(get_db)]


def client_ip(request: Request) -> str:
    """The caller's IP address, accounting for `trusted_proxy_hops` reverse proxies.

    Each trusted proxy appends the address it received the request from to X-Forwarded-For, so the client
    is the entry `hops` places from the right. Entries further left are whatever the caller sent and can't
    be trusted. With fewer entries than hops, a proxy layer was skipped (e.g. someone calling the API host
    directly), so take the leftmost entry: the one the first real proxy wrote.
    """
    hops = settings.trusted_proxy_hops
    if hops > 0:
        chain = [part.strip() for part in request.headers.get("x-forwarded-for", "").split(",") if part.strip()]
        if chain:
            return chain[-hops] if len(chain) >= hops else chain[0]
    return request.client.host if request.client else "unknown"


def get_current_user(token: Annotated[str, Depends(oauth2_scheme)], db: DbSession) -> User:
    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        user_id = decode_access_token(token)
    except InvalidToken:
        raise unauthorized from None
    user = db.get(User, user_id)
    if user is None:
        raise unauthorized
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]
