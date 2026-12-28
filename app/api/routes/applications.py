import csv
import io
from datetime import date
from typing import Annotated, Literal

from fastapi import APIRouter, Query, Response, status
from sqlalchemy import func, or_, select

from ...models import Application, Contact, Interview, Task
from ...schemas import applications as s
from ...schemas.enums import ApplicationStatus, Priority, WorkMode
from ...services import applications as svc
from ..deps import CurrentUser, DbSession

router = APIRouter(prefix="/applications", tags=["applications"])

SORTS = {
    "-updated_at": (Application.updated_at.desc(),),
    "-date_applied": (Application.date_applied.desc().nulls_last(), Application.id.desc()),
    "date_applied": (Application.date_applied.asc().nulls_last(), Application.id),
    "company": (func.lower(Application.company), Application.id),
    "-created_at": (Application.created_at.desc(),),
}


def _filtered(
    user_id: int,
    statuses: list[ApplicationStatus] | None,
    q: str | None,
    source: str | None,
    work_mode: WorkMode | None,
    priority: Priority | None,
):
    stmt = select(Application).where(Application.user_id == user_id)
    if statuses:
        stmt = stmt.where(Application.status.in_([x.value for x in statuses]))
    if q and q.strip():
        like = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(Application.company.ilike(like), Application.role.ilike(like), Application.location.ilike(like))
        )
    if source:
        stmt = stmt.where(Application.source == source)
    if work_mode:
        stmt = stmt.where(Application.work_mode == work_mode.value)
    if priority:
        stmt = stmt.where(Application.priority == priority.value)
    return stmt


@router.get("", response_model=s.ApplicationPage)
def list_applications(
    db: DbSession,
    user: CurrentUser,
    status_: Annotated[list[ApplicationStatus] | None, Query(alias="status")] = None,
    q: Annotated[str | None, Query(max_length=200, description="Search company, role or location")] = None,
    source: Annotated[str | None, Query(max_length=100)] = None,
    work_mode: WorkMode | None = None,
    priority: Priority | None = None,
    sort: Literal["-updated_at", "-date_applied", "date_applied", "company", "-created_at"] = "-updated_at",
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
):
    stmt = _filtered(user.id, status_, q, source, work_mode, priority)
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    items = db.scalars(stmt.options(*svc.SUMMARY_LOAD).order_by(*SORTS[sort]).limit(limit).offset(offset)).all()
    return s.ApplicationPage(items=items, total=total, limit=limit, offset=offset)


@router.get("/board", response_model=s.Board)
def board(
    db: DbSession,
    user: CurrentUser,
    q: Annotated[str | None, Query(max_length=200)] = None,
    priority: Priority | None = None,
):
    """Every application grouped into status columns, in the user's drag-and-drop order."""
    stmt = _filtered(user.id, None, q, None, None, priority)
    apps = db.scalars(stmt.options(*svc.SUMMARY_LOAD).order_by(*svc.column_order())).all()
    columns = {st: [] for st in ApplicationStatus}
    for app in apps:
        columns[ApplicationStatus(app.status)].append(app)
    return s.Board(columns=[s.BoardColumn(status=st, items=items) for st, items in columns.items()])


@router.get("/sources", response_model=list[str])
def sources(db: DbSession, user: CurrentUser):
    """Distinct sources you've used, for filters and autocomplete."""
    rows = db.scalars(
        select(Application.source)
        .where(Application.user_id == user.id, Application.source.is_not(None))
        .group_by(Application.source)
        .order_by(func.count().desc())
    )
    return list(rows)


def _csv_safe(value) -> str:
    """Stop spreadsheet apps treating cell text as a formula (CSV injection)."""
    text = "" if value is None else str(value)
    return "'" + text if text[:1] in ("=", "+", "-", "@", "\t", "\r") else text


EXPORT_FIELDS = [
    "company", "role", "status", "priority", "location", "work_mode", "source", "date_applied",
    "salary_min", "salary_max", "salary_currency", "job_link", "notes", "created_at", "updated_at",
]


@router.get("/export", response_class=Response, responses={200: {"content": {"text/csv": {}}}})
def export_csv(db: DbSession, user: CurrentUser):
    apps = db.scalars(select(Application).where(Application.user_id == user.id).order_by(*SORTS["-date_applied"]))
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(EXPORT_FIELDS)
    for app in apps:
        writer.writerow([_csv_safe(getattr(app, f)) for f in EXPORT_FIELDS])
    filename = f"offerly-applications-{date.today().isoformat()}.csv"
    return Response(
        content="\ufeff" + buf.getvalue(),  # BOM so Excel reads UTF-8 correctly
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("", response_model=s.ApplicationDetail, status_code=status.HTTP_201_CREATED)
def create_application(payload: s.ApplicationCreate, db: DbSession, user: CurrentUser):
    return svc.create(db, user, payload)


@router.get("/{application_id}", response_model=s.ApplicationDetail)
def get_application(application_id: int, db: DbSession, user: CurrentUser):
    return svc.get_owned(db, user, application_id, detail=True)


@router.patch("/{application_id}", response_model=s.ApplicationDetail)
def update_application(application_id: int, payload: s.ApplicationUpdate, db: DbSession, user: CurrentUser):
    app = svc.get_owned(db, user, application_id, detail=True)
    return svc.update(db, user, app, payload)


@router.post("/{application_id}/move", response_model=s.ApplicationSummary)
def move_application(application_id: int, payload: s.MoveRequest, db: DbSession, user: CurrentUser):
    """Drag-and-drop on the board: change status and/or position within a column."""
    app = svc.get_owned(db, user, application_id, detail=True)
    return svc.move(db, user, app, payload.status, payload.index)


@router.delete("/{application_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_application(application_id: int, db: DbSession, user: CurrentUser):
    db.delete(svc.get_owned(db, user, application_id))
    db.commit()


# ---------- Nested creation ----------

@router.post(
    "/{application_id}/interviews", response_model=s.InterviewOut, status_code=status.HTTP_201_CREATED
)
def add_interview(application_id: int, payload: s.InterviewCreate, db: DbSession, user: CurrentUser):
    """Scheduling an interview moves an 'applied' application to 'interviewing'."""
    app = svc.get_owned(db, user, application_id, detail=True)
    interview = Interview(**payload.model_dump())
    app.interviews.append(interview)
    svc.touch_and_maybe_advance(db, app)
    db.commit()
    return interview


@router.post("/{application_id}/contacts", response_model=s.ContactOut, status_code=status.HTTP_201_CREATED)
def add_contact(application_id: int, payload: s.ContactCreate, db: DbSession, user: CurrentUser):
    app = svc.get_owned(db, user, application_id, detail=True)
    data = payload.model_dump()
    if data["linkedin_url"] is not None:
        data["linkedin_url"] = str(data["linkedin_url"])
    contact = Contact(**data)
    app.contacts.append(contact)
    db.commit()
    return contact


@router.post("/{application_id}/tasks", response_model=s.TaskOut, status_code=status.HTTP_201_CREATED)
def add_task(application_id: int, payload: s.TaskCreate, db: DbSession, user: CurrentUser):
    app = svc.get_owned(db, user, application_id, detail=True)
    task = Task(title=payload.title.strip(), due_date=payload.due_date)
    app.tasks.append(task)
    db.commit()
    return task
