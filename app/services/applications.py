"""Application lifecycle rules: status history, board ordering and ownership checks."""

from datetime import date

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from ..db import utcnow
from ..models import Application, StatusChange, User
from ..schemas.applications import ApplicationCreate, ApplicationUpdate
from ..schemas.enums import ApplicationStatus

# What board cards need: interviews (next interview) and tasks (open count).
SUMMARY_LOAD = (selectinload(Application.interviews), selectinload(Application.tasks))
DETAIL_LOAD = (
    *SUMMARY_LOAD,
    selectinload(Application.contacts),
    selectinload(Application.status_changes),
)

# Statuses that mean the application has actually been sent.
SENT_STATUSES = {s for s in ApplicationStatus if s != ApplicationStatus.wishlist}


def get_owned(db: Session, user: User, application_id: int, *, detail: bool = False) -> Application:
    stmt = select(Application).where(Application.id == application_id, Application.user_id == user.id)
    # populate_existing: refresh collections even if this object is already in the session.
    stmt = stmt.options(*(DETAIL_LOAD if detail else SUMMARY_LOAD)).execution_options(populate_existing=True)
    app = db.scalar(stmt)
    # 404 rather than 403 for other people's records, so ids can't be probed.
    if app is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Application not found")
    return app


def column_order():
    return (Application.position, Application.id.desc())


def _top_position(db: Session, user_id: int, status_value: str) -> int:
    lowest = db.scalar(
        select(func.min(Application.position)).where(
            Application.user_id == user_id, Application.status == status_value
        )
    )
    return (lowest if lowest is not None else 0) - 1


def _change_status(db: Session, app: Application, new_status: str) -> bool:
    """Record a status move. Returns True if the status actually changed."""
    if app.status == new_status:
        return False
    app.status_changes.append(StatusChange(from_status=app.status, to_status=new_status, changed_at=utcnow()))
    app.status = new_status
    if new_status in SENT_STATUSES and app.date_applied is None:
        app.date_applied = date.today()
    return True


def _clean(data: dict) -> dict:
    if data.get("job_link") is not None:
        data["job_link"] = str(data["job_link"])
    for key in ("company", "role", "location", "source", "notes"):
        if isinstance(data.get(key), str):
            data[key] = data[key].strip() or None
    return data


def create(db: Session, user: User, payload: ApplicationCreate) -> Application:
    data = _clean(payload.model_dump())
    app = Application(**data, user_id=user.id)
    if app.status in SENT_STATUSES and app.date_applied is None:
        app.date_applied = date.today()
    app.position = _top_position(db, user.id, app.status)
    app.status_changes.append(StatusChange(from_status=None, to_status=app.status, changed_at=utcnow()))
    db.add(app)
    db.commit()
    return get_owned(db, user, app.id, detail=True)


def update(db: Session, user: User, app: Application, payload: ApplicationUpdate) -> Application:
    changes = _clean(payload.model_dump(exclude_unset=True))
    new_status = changes.pop("status", None)

    for field, value in changes.items():
        setattr(app, field, value)

    if app.salary_min is not None and app.salary_max is not None and app.salary_min > app.salary_max:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "salary_min cannot be greater than salary_max")

    if new_status is not None:
        target_top = _top_position(db, user.id, new_status)
        if _change_status(db, app, new_status):
            app.position = target_top  # land at the top of the new column

    app.updated_at = utcnow()
    db.commit()
    return get_owned(db, user, app.id, detail=True)


def move(db: Session, user: User, app: Application, new_status: str, index: int) -> Application:
    """Drag and drop: put the card at `index` in the `new_status` column and renumber that column."""
    siblings = list(
        db.scalars(
            select(Application)
            .where(
                Application.user_id == user.id,
                Application.status == new_status,
                Application.id != app.id,
            )
            .order_by(*column_order())
        )
    )
    _change_status(db, app, new_status)
    siblings.insert(min(index, len(siblings)), app)
    for pos, item in enumerate(siblings):
        item.position = pos
    app.updated_at = utcnow()
    db.commit()
    return get_owned(db, user, app.id)


def touch_and_maybe_advance(db: Session, app: Application) -> None:
    """Called when an interview is added: an application that's only 'applied' is now 'interviewing'."""
    if app.status in (ApplicationStatus.wishlist, ApplicationStatus.applied):
        target_top = _top_position(db, app.user_id, ApplicationStatus.interviewing)
        _change_status(db, app, ApplicationStatus.interviewing)
        app.position = target_top
    app.updated_at = utcnow()
