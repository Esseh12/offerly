"""Job-search analytics computed from current statuses plus the status history."""

from collections import Counter, defaultdict
from datetime import date, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from ..db import utcnow
from ..models import Application, Interview, Task
from ..schemas.enums import ApplicationStatus as S
from ..schemas.insights import FunnelStage, Insights, SourceStats, WeekCount

RESPONDED = {S.interviewing, S.offer, S.rejected}
INTERVIEWED = {S.interviewing, S.offer}


def _reached(app: Application) -> set[str]:
    """Every status this application has ever been in."""
    return {app.status, *(c.to_status for c in app.status_changes)}


def _days_to_response(app: Application) -> int | None:
    if app.date_applied is None:
        return None
    for change in app.status_changes:
        if change.to_status in RESPONDED and change.from_status is not None:
            return max(0, (change.changed_at.date() - app.date_applied).days)
    return None


def _rate(part: int, whole: int) -> float | None:
    return round(part / whole, 4) if whole else None


def compute(db: Session, user_id: int, weeks: int = 12, today: date | None = None) -> Insights:
    today = today or date.today()
    apps = list(
        db.scalars(
            select(Application)
            .where(Application.user_id == user_id)
            .options(selectinload(Application.status_changes))
        )
    )

    sent = [a for a in apps if _reached(a) - {S.wishlist}]
    reached = {a.id: _reached(a) for a in sent}
    responded = [a for a in sent if reached[a.id] & RESPONDED]
    interviewed = [a for a in sent if reached[a.id] & INTERVIEWED]
    offered = [a for a in sent if S.offer in reached[a.id]]

    response_days = [d for a in sent if (d := _days_to_response(a)) is not None]

    # Applications sent per week (weeks start on Monday), oldest first.
    this_monday = today - timedelta(days=today.weekday())
    week_starts = [this_monday - timedelta(weeks=i) for i in range(weeks - 1, -1, -1)]
    per_week = Counter(
        a.date_applied - timedelta(days=a.date_applied.weekday()) for a in sent if a.date_applied is not None
    )

    sources: dict[str, list[Application]] = defaultdict(list)
    for a in sent:
        sources[a.source or "Unknown"].append(a)
    by_source = sorted(
        (
            SourceStats(
                source=name,
                applications=len(group),
                interviews=sum(1 for a in group if reached[a.id] & INTERVIEWED),
                offers=sum(1 for a in group if S.offer in reached[a.id]),
            )
            for name, group in sources.items()
        ),
        key=lambda s: (-s.applications, s.source),
    )

    now = utcnow()
    upcoming_interviews = db.scalar(
        select(func.count())
        .select_from(Interview)
        .join(Application)
        .where(Application.user_id == user_id, Interview.scheduled_at >= now, Interview.outcome == "pending")
    )
    open_tasks_q = (
        select(func.count())
        .select_from(Task)
        .join(Application)
        .where(Application.user_id == user_id, Task.completed_at.is_(None))
    )
    open_tasks = db.scalar(open_tasks_q)
    overdue_tasks = db.scalar(open_tasks_q.where(Task.due_date < today))

    by_status = {s: 0 for s in S}
    for a in apps:
        by_status[S(a.status)] += 1

    return Insights(
        total_applications=len(sent),
        active=by_status[S.applied] + by_status[S.interviewing],
        offers=len(offered),
        upcoming_interviews=upcoming_interviews or 0,
        open_tasks=open_tasks or 0,
        overdue_tasks=overdue_tasks or 0,
        response_rate=_rate(len(responded), len(sent)),
        interview_rate=_rate(len(interviewed), len(sent)),
        offer_rate=_rate(len(offered), len(sent)),
        avg_days_to_response=round(sum(response_days) / len(response_days), 1) if response_days else None,
        funnel=[
            FunnelStage(stage="applied", count=len(sent)),
            FunnelStage(stage="responded", count=len(responded)),
            FunnelStage(stage="interviewing", count=len(interviewed)),
            FunnelStage(stage="offer", count=len(offered)),
        ],
        weekly=[WeekCount(week_start=w, count=per_week.get(w, 0)) for w in week_starts],
        by_source=by_source,
        by_status=by_status,
    )
