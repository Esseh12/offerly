import logging
import time
import uuid

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from .api.deps import DbSession, client_ip
from .api.routes import applications, auth, autofill, insights, items, users
from .core.config import settings

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
log = logging.getLogger("offerly")

app = FastAPI(
    title="Offerly API",
    version="1.0.0",
    description=(
        "Track job applications from wishlist to offer: a drag-and-drop pipeline, interviews, "
        "contacts, follow-up tasks, job-link autofill and search analytics.\n\n"
        "**Try it:** click *Authorize* and log in with your email as the username."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,  # needed for the refresh-token cookie
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Request-ID"],
)


@app.middleware("http")
async def request_context(request: Request, call_next):
    """Tag each request with an id (echoed in X-Request-ID) and log method, path, status and timing."""
    request_id = request.headers.get("X-Request-ID") or uuid.uuid4().hex[:12]
    start = time.perf_counter()
    try:
        response = await call_next(request)
    except Exception:
        log.exception("unhandled error request_id=%s %s %s", request_id, request.method, request.url.path)
        response = JSONResponse({"detail": "Internal server error", "request_id": request_id}, status_code=500)
    elapsed_ms = (time.perf_counter() - start) * 1000
    response.headers["X-Request-ID"] = request_id
    log.info(
        "%s %s -> %s in %.1fms ip=%s request_id=%s",
        request.method, request.url.path, response.status_code, elapsed_ms, client_ip(request), request_id,
    )
    return response


for module in (auth, users, applications, items, insights, autofill):
    app.include_router(module.router)


@app.get("/health", tags=["health"])
def health(db: DbSession):
    """Liveness and database check, for load balancers and uptime monitors."""
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        log.exception("health check failed")
        return JSONResponse({"status": "error", "database": "unreachable"}, status_code=503)
    return {"status": "ok", "database": "ok", "version": app.version}


@app.get("/", include_in_schema=False)
def root():
    return {"name": "Offerly API", "docs": "/docs", "health": "/health"}
