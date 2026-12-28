# API image. The frontend is deployed separately (Vercel; see frontend/vercel.json).
FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

COPY requirements.txt .
RUN pip install -r requirements.txt

COPY alembic.ini pyproject.toml ./
COPY alembic ./alembic
COPY app ./app

# Run as an unprivileged user.
RUN useradd --create-home --uid 1000 offerly
USER offerly

EXPOSE 8000

# 1. Apply migrations.
# 2. With SEED_DEMO=true, (re)create the public demo account, so it is fresh after every deploy or restart.
# 3. Serve on $PORT (Render sets it; 8000 otherwise). Client IPs for rate limiting come from
#    X-Forwarded-For, parsed by the app according to TRUSTED_PROXY_HOPS.
CMD ["sh", "-c", "alembic upgrade head && if [ \"$SEED_DEMO\" = true ]; then python -m app.seed; fi && exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
