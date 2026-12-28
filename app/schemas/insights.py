from datetime import date

from pydantic import BaseModel, Field

from .enums import ApplicationStatus


class FunnelStage(BaseModel):
    stage: str
    count: int


class WeekCount(BaseModel):
    week_start: date
    count: int


class SourceStats(BaseModel):
    source: str
    applications: int
    interviews: int
    offers: int


class Insights(BaseModel):
    total_applications: int = Field(description="Everything except wishlist items")
    active: int = Field(description="Applied or interviewing right now")
    offers: int
    upcoming_interviews: int
    open_tasks: int
    overdue_tasks: int

    response_rate: float | None = Field(description="Share of applications that got any reply (0–1)")
    interview_rate: float | None
    offer_rate: float | None
    avg_days_to_response: float | None

    funnel: list[FunnelStage]
    weekly: list[WeekCount]
    by_source: list[SourceStats]
    by_status: dict[ApplicationStatus, int]
