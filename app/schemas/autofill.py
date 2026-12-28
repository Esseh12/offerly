from pydantic import BaseModel, HttpUrl

from .enums import WorkMode


class AutofillRequest(BaseModel):
    url: HttpUrl


class AutofillResult(BaseModel):
    job_link: str
    company: str | None = None
    role: str | None = None
    location: str | None = None
    work_mode: WorkMode | None = None
    source: str | None = None
    salary_min: int | None = None
    salary_max: int | None = None
    salary_currency: str | None = None
    warning: str | None = None
