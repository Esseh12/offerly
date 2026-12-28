from typing import Annotated

from fastapi import APIRouter, Query

from ...schemas.insights import Insights
from ...services import insights as svc
from ..deps import CurrentUser, DbSession

router = APIRouter(prefix="/insights", tags=["insights"])


@router.get("", response_model=Insights)
def get_insights(db: DbSession, user: CurrentUser, weeks: Annotated[int, Query(ge=4, le=52)] = 12):
    """Funnel, response rates, time-to-response, weekly volume and per-source conversion."""
    return svc.compute(db, user.id, weeks=weeks)
