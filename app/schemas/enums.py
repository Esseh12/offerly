from enum import StrEnum


class ApplicationStatus(StrEnum):
    wishlist = "wishlist"
    applied = "applied"
    interviewing = "interviewing"
    offer = "offer"
    rejected = "rejected"
    withdrawn = "withdrawn"


class WorkMode(StrEnum):
    remote = "remote"
    hybrid = "hybrid"
    onsite = "onsite"


class Priority(StrEnum):
    low = "low"
    medium = "medium"
    high = "high"


class InterviewKind(StrEnum):
    recruiter_screen = "recruiter_screen"
    technical = "technical"
    take_home = "take_home"
    onsite = "onsite"
    final = "final"
    other = "other"


class InterviewOutcome(StrEnum):
    pending = "pending"
    passed = "passed"
    failed = "failed"
    cancelled = "cancelled"
