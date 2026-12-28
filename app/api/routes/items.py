"""Interviews, contacts and tasks: listing across all applications, editing and deleting.

Creating one goes through /applications/{id}/..., since each belongs to an application.
"""

from datetime import date
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from ...db import utcnow
from ...models import Application, Contact, Interview, Task
from ...schemas import applications as s
from ..deps import CurrentUser, DbSession

router = APIRouter()

def _owned[M: (Interview, Contact, Task)](
    db: DbSession, user: CurrentUser, model: type[M], item_id: int, label: str
) -> M:
    item = db.scalar(
        select(model).join(Application).where(model.id == item_id, Application.user_id == user.id)
    )
    if item is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"{label} not found")
    return item


def _touch(item) -> None:
    item.application.updated_at = utcnow()


# ---------- Interviews ----------

@router.get("/interviews", response_model=list[s.InterviewWithApplication], tags=["interviews"])
def list_interviews(
    db: DbSession,
    user: CurrentUser,
    scope: Literal["upcoming", "past", "all"] = "upcoming",
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
):
    now = utcnow()
    stmt = (
        select(Interview)
        .join(Application)
        .where(Application.user_id == user.id)
        .options(selectinload(Interview.application))
    )
    if scope == "upcoming":
        stmt = stmt.where(Interview.scheduled_at >= now, Interview.outcome == "pending").order_by(
            Interview.scheduled_at
        )
    elif scope == "past":
        stmt = stmt.where(Interview.scheduled_at < now).order_by(Interview.scheduled_at.desc())
    else:
        stmt = stmt.order_by(Interview.scheduled_at.desc())
    return db.scalars(stmt.limit(limit)).all()


@router.patch("/interviews/{interview_id}", response_model=s.InterviewOut, tags=["interviews"])
def update_interview(interview_id: int, payload: s.InterviewUpdate, db: DbSession, user: CurrentUser):
    interview = _owned(db, user, Interview, interview_id, "Interview")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(interview, field, value)
    _touch(interview)
    db.commit()
    return interview


@router.delete("/interviews/{interview_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["interviews"])
def delete_interview(interview_id: int, db: DbSession, user: CurrentUser):
    interview = _owned(db, user, Interview, interview_id, "Interview")
    _touch(interview)
    db.delete(interview)
    db.commit()


# ---------- Contacts ----------

@router.patch("/contacts/{contact_id}", response_model=s.ContactOut, tags=["contacts"])
def update_contact(contact_id: int, payload: s.ContactUpdate, db: DbSession, user: CurrentUser):
    contact = _owned(db, user, Contact, contact_id, "Contact")
    changes = payload.model_dump(exclude_unset=True)
    if changes.get("linkedin_url") is not None:
        changes["linkedin_url"] = str(changes["linkedin_url"])
    for field, value in changes.items():
        setattr(contact, field, value)
    db.commit()
    return contact


@router.delete("/contacts/{contact_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["contacts"])
def delete_contact(contact_id: int, db: DbSession, user: CurrentUser):
    db.delete(_owned(db, user, Contact, contact_id, "Contact"))
    db.commit()


# ---------- Tasks ----------

@router.get("/tasks", response_model=list[s.TaskWithApplication], tags=["tasks"])
def list_tasks(
    db: DbSession,
    user: CurrentUser,
    scope: Literal["open", "overdue", "done", "all"] = "open",
    limit: Annotated[int, Query(ge=1, le=500)] = 100,
):
    stmt = (
        select(Task)
        .join(Application)
        .where(Application.user_id == user.id)
        .options(selectinload(Task.application))
    )
    if scope in ("open", "overdue"):
        stmt = stmt.where(Task.completed_at.is_(None))
    if scope == "overdue":
        stmt = stmt.where(Task.due_date < date.today())
    if scope == "done":
        stmt = stmt.where(Task.completed_at.is_not(None)).order_by(Task.completed_at.desc())
    else:
        stmt = stmt.order_by(Task.due_date.asc().nulls_last(), Task.id)
    return db.scalars(stmt.limit(limit)).all()


@router.patch("/tasks/{task_id}", response_model=s.TaskOut, tags=["tasks"])
def update_task(task_id: int, payload: s.TaskUpdate, db: DbSession, user: CurrentUser):
    task = _owned(db, user, Task, task_id, "Task")
    changes = payload.model_dump(exclude_unset=True)
    if "done" in changes:
        done = changes.pop("done")
        if done and task.completed_at is None:
            task.completed_at = utcnow()
        elif not done:
            task.completed_at = None
    if "title" in changes:
        changes["title"] = changes["title"].strip()
    for field, value in changes.items():
        setattr(task, field, value)
    _touch(task)
    db.commit()
    return task


@router.delete("/tasks/{task_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["tasks"])
def delete_task(task_id: int, db: DbSession, user: CurrentUser):
    db.delete(_owned(db, user, Task, task_id, "Task"))
    db.commit()
