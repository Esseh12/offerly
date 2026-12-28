from fastapi import APIRouter

from ...schemas.autofill import AutofillRequest, AutofillResult
from ...services import autofill as svc
from ..deps import CurrentUser

router = APIRouter(prefix="/autofill", tags=["autofill"])


@router.post("", response_model=AutofillResult)
def autofill(payload: AutofillRequest, _user: CurrentUser):
    """Paste a job posting link; get back company, role, location, work mode and salary when available.

    Never fails on a page it can't read: you get what the URL itself reveals plus a `warning`.
    (A plain `def` route, so FastAPI runs the blocking fetch in a worker thread.)
    """
    return svc.autofill(str(payload.url))
