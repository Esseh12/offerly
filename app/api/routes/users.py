from fastapi import APIRouter, HTTPException, Response, status

from ...core import security
from ...schemas.auth import PasswordChange, UserOut, UserUpdate
from ..deps import CurrentUser, DbSession
from .auth import set_refresh_cookie

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me", response_model=UserOut)
def read_me(user: CurrentUser):
    return user


@router.patch("/me", response_model=UserOut)
def update_me(payload: UserUpdate, user: CurrentUser, db: DbSession):
    if "full_name" in payload.model_fields_set:
        user.full_name = (payload.full_name or "").strip() or None
    db.commit()
    return user


@router.post("/me/password", status_code=status.HTTP_204_NO_CONTENT)
def change_password(payload: PasswordChange, user: CurrentUser, db: DbSession, response: Response):
    """Changing your password signs out every other session; this one gets a fresh refresh cookie."""
    if not security.verify_password(payload.current_password, user.hashed_password):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Current password is incorrect")
    user.hashed_password = security.hash_password(payload.new_password)
    security.revoke_all_refresh_tokens(db, user.id)
    raw = security.issue_refresh_token(db, user.id)
    db.commit()
    set_refresh_cookie(response, raw)
