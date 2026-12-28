from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, HttpUrl, field_validator, model_validator

from .enums import ApplicationStatus, InterviewKind, InterviewOutcome, Priority, WorkMode


def _check_salary(lo: int | None, hi: int | None) -> None:
    if lo is not None and hi is not None and lo > hi:
        raise ValueError("salary_min cannot be greater than salary_max")


def _reject_nulls(model: BaseModel, fields: tuple[str, ...]) -> None:
    """In a PATCH, leaving a field out means 'unchanged'; sending null for a required one is an error."""
    for name in fields:
        if name in model.model_fields_set and getattr(model, name) is None:
            raise ValueError(f"{name} cannot be null")


class _Currency(BaseModel):
    @field_validator("salary_currency", mode="before", check_fields=False)
    @classmethod
    def _upper(cls, v):
        return v.strip().upper() if isinstance(v, str) and v.strip() else None


# ---------- Applications ----------

class ApplicationCreate(_Currency):
    company: str = Field(min_length=1, max_length=200)
    role: str = Field(min_length=1, max_length=200)
    location: str | None = Field(default=None, max_length=200)
    work_mode: WorkMode | None = None
    job_link: HttpUrl | None = None
    source: str | None = Field(default=None, max_length=100)
    status: ApplicationStatus = ApplicationStatus.applied
    priority: Priority = Priority.medium
    salary_min: int | None = Field(default=None, ge=0)
    salary_max: int | None = Field(default=None, ge=0)
    salary_currency: str | None = Field(default=None, pattern=r"^[A-Z]{3}$")
    date_applied: date | None = None
    notes: str | None = Field(default=None, max_length=20_000)

    @model_validator(mode="after")
    def _validate(self):
        _check_salary(self.salary_min, self.salary_max)
        return self


class ApplicationUpdate(_Currency):
    """PATCH: only the fields sent are changed."""

    company: str | None = Field(default=None, min_length=1, max_length=200)
    role: str | None = Field(default=None, min_length=1, max_length=200)
    location: str | None = Field(default=None, max_length=200)
    work_mode: WorkMode | None = None
    job_link: HttpUrl | None = None
    source: str | None = Field(default=None, max_length=100)
    status: ApplicationStatus | None = None
    priority: Priority | None = None
    salary_min: int | None = Field(default=None, ge=0)
    salary_max: int | None = Field(default=None, ge=0)
    salary_currency: str | None = Field(default=None, pattern=r"^[A-Z]{3}$")
    date_applied: date | None = None
    notes: str | None = Field(default=None, max_length=20_000)

    @model_validator(mode="after")
    def _validate(self):
        _reject_nulls(self, ("company", "role", "status", "priority"))
        _check_salary(self.salary_min, self.salary_max)
        return self


class MoveRequest(BaseModel):
    status: ApplicationStatus
    index: int = Field(ge=0, description="Zero-based position in the target column")


class ApplicationRef(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    company: str
    role: str
    status: ApplicationStatus


class ApplicationSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    company: str
    role: str
    location: str | None
    work_mode: WorkMode | None
    job_link: str | None
    source: str | None
    status: ApplicationStatus
    priority: Priority
    position: int
    salary_min: int | None
    salary_max: int | None
    salary_currency: str | None
    date_applied: date | None
    notes: str | None
    created_at: datetime
    updated_at: datetime
    next_interview_at: datetime | None
    open_task_count: int
    interview_count: int


class ApplicationPage(BaseModel):
    items: list[ApplicationSummary]
    total: int
    limit: int
    offset: int


class BoardColumn(BaseModel):
    status: ApplicationStatus
    items: list[ApplicationSummary]


class Board(BaseModel):
    columns: list[BoardColumn]


# ---------- Status history ----------

class StatusChangeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    from_status: ApplicationStatus | None
    to_status: ApplicationStatus
    changed_at: datetime


# ---------- Interviews ----------

class InterviewCreate(BaseModel):
    kind: InterviewKind
    scheduled_at: datetime
    duration_minutes: int | None = Field(default=None, ge=1, le=24 * 60)
    location: str | None = Field(default=None, max_length=500)
    interviewers: str | None = Field(default=None, max_length=300)
    notes: str | None = Field(default=None, max_length=20_000)
    outcome: InterviewOutcome = InterviewOutcome.pending


class InterviewUpdate(BaseModel):
    kind: InterviewKind | None = None
    scheduled_at: datetime | None = None
    duration_minutes: int | None = Field(default=None, ge=1, le=24 * 60)
    location: str | None = Field(default=None, max_length=500)
    interviewers: str | None = Field(default=None, max_length=300)
    notes: str | None = Field(default=None, max_length=20_000)
    outcome: InterviewOutcome | None = None

    @model_validator(mode="after")
    def _validate(self):
        _reject_nulls(self, ("kind", "scheduled_at", "outcome"))
        return self


class InterviewOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    application_id: int
    kind: InterviewKind
    scheduled_at: datetime
    duration_minutes: int | None
    location: str | None
    interviewers: str | None
    notes: str | None
    outcome: InterviewOutcome


class InterviewWithApplication(InterviewOut):
    application: ApplicationRef


# ---------- Contacts ----------

class ContactCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    title: str | None = Field(default=None, max_length=120)
    email: EmailStr | None = None
    linkedin_url: HttpUrl | None = None
    notes: str | None = Field(default=None, max_length=20_000)


class ContactUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    title: str | None = Field(default=None, max_length=120)
    email: EmailStr | None = None
    linkedin_url: HttpUrl | None = None
    notes: str | None = Field(default=None, max_length=20_000)

    @model_validator(mode="after")
    def _validate(self):
        _reject_nulls(self, ("name",))
        return self


class ContactOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    application_id: int
    name: str
    title: str | None
    email: str | None
    linkedin_url: str | None
    notes: str | None


# ---------- Tasks ----------

class TaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    due_date: date | None = None


class TaskUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    due_date: date | None = None
    done: bool | None = None

    @model_validator(mode="after")
    def _validate(self):
        _reject_nulls(self, ("title", "done"))
        return self


class TaskOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    application_id: int
    title: str
    due_date: date | None
    done: bool
    completed_at: datetime | None
    created_at: datetime


class TaskWithApplication(TaskOut):
    application: ApplicationRef


# ---------- Detail ----------

class ApplicationDetail(ApplicationSummary):
    interviews: list[InterviewOut]
    contacts: list[ContactOut]
    tasks: list[TaskOut]
    status_changes: list[StatusChangeOut]
