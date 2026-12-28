# Offerly

**[Live demo](https://useofferly.vercel.app)** · **[Try it signed in, no sign-up](https://useofferly.vercel.app/login?demo=1)** · **[API docs](https://offerly-api-efnw.onrender.com/docs)**

> Demo account: `demo@offerly.dev` / `offerly-demo`. The API runs on Render's free plan, so the first request after a quiet spell can take up to a minute while it wakes.

**A calm, fast tracker for your job search.** Offerly keeps track of every role you're chasing, from wishlist to offer. It puts your interviews and follow-ups in one agenda and shows you which of your efforts are actually working.

![Board](docs/screenshots/board.png)

<table>
  <tr>
    <td><img src="docs/screenshots/insights.png" alt="Insights" /></td>
    <td><img src="docs/screenshots/application.png" alt="Application detail" /></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/agenda.png" alt="Agenda" /></td>
    <td><img src="docs/screenshots/board-dark.png" alt="Dark mode" /></td>
  </tr>
</table>

## What it does

- **Kanban board:** drag applications between stages. Moves are optimistic and roll back if the server says no.
- **Paste a link to autofill:** drop in a Greenhouse, Lever, Ashby, Workday or LinkedIn job URL and the company, role and location fill themselves in.
- **Application detail sheet:** edit details, schedule interviews, track tasks and contacts, and see a timeline of every status change.
- **Agenda:** upcoming interviews grouped by day, plus tasks bucketed into overdue, today, this week and later.
- **Insights:** response rate, interview rate, average time to hear back, a stage funnel, weekly volume, and which sources lead to interviews. Every chart has a table view.
- **List view:** filter, sort, search, and export to CSV.
- **Command palette (Ctrl/⌘ K)**, keyboard shortcuts, and light and dark themes.

## Stack

| | |
|---|---|
| **API** | Python, FastAPI, SQLAlchemy 2, Alembic, Pydantic v2, PyJWT, Argon2 |
| **Database** | SQLite for local development, PostgreSQL in Docker and CI |
| **Web** | React 19, TypeScript, Vite, TanStack Query, React Router, dnd-kit, cmdk |
| **Quality** | pytest (60 tests), ruff, oxlint, GitHub Actions |

## Architecture

```
frontend/  React SPA ──/api──▶  app/  FastAPI
                                ├── api/routes/   HTTP layer: auth, users, applications, items, insights, autofill
                                ├── services/     domain logic: board ordering, status history, insights, autofill
                                ├── schemas/      Pydantic request/response models
                                ├── models.py     SQLAlchemy models
                                └── core/         settings, security, rate limiting
alembic/   migrations           tests/  pytest, in-memory SQLite per test
```

### Decisions worth calling out

**Auth that holds up in a browser.**
- The short-lived access token (15 min) lives only in memory, never in `localStorage`.
- The refresh token is an opaque random value in an `httpOnly`, `SameSite=Lax` cookie. Only its SHA-256 hash is stored.
- Refresh tokens rotate on every use. If a token that was already used shows up again, every session for that user is revoked. A 20-second grace window keeps two tabs refreshing at the same moment from setting off that alarm.
- Login is rate-limited with `429` and `Retry-After`. Password checks take the same time whether or not the email exists, so response timing can't be used to find accounts.
- Changing your password signs out every other session.

**Status history as the source of truth.** Every status change is stored as an event. The funnel, response rate and "days until they replied" come from that history, not from the current status. So an application that went *applied → interviewing → rejected* still counts as a response and as an interview.

**Autofill that can't be turned against the server.** Fetching a URL a user typed in is a classic SSRF risk, so autofill:
- only fetches public IP addresses,
- re-checks every redirect hop,
- caps the response at 2 MB and only accepts HTML.

It reads structured `JobPosting` JSON-LD first, then Open Graph tags, then known ATS URL patterns. If the page can't be read, it returns a friendly warning instead of an error.
Known gap: it doesn't pin the resolved IP between the check and the fetch, so DNS rebinding is still possible.

**Board ordering.** Each card has a `position` within its column. A move renumbers the target column inside a transaction, so ordering stays dense and predictable. Scheduling an interview on an *applied* card moves it to *interviewing* automatically.

**Migrations that work on both databases.** Alembic runs in batch mode on SQLite. Timestamps use a custom type, so they are timezone-aware on both SQLite and Postgres. CI applies the migrations to a real Postgres, upgrading and downgrading, and runs `alembic check` so a model change without a migration fails the build.

**A marketing site that ships as static HTML.**
- The public pages are Home (`/`), Features (`/features`) and FAQ (`/faq`). They are React components that live inside the app, so they share its design tokens and screenshots stay in step with the product.
- At build time, `src/prerender.tsx` renders them to static HTML, and `scripts/prerender.mjs` writes each file with its own title, description, canonical and Open Graph tags. Crawlers and link previews get full content without running JavaScript. The FAQ page also carries `FAQPage` structured data.
- In the browser the same components take over. They're imported eagerly, so the first render matches the static HTML and nothing flashes.
- `dist/app.html` is the plain app shell. If your host lets you choose the SPA fallback page, use it. If the fallback is `index.html` instead, a small inline script clears the pre-rendered home page before it paints on app routes.

**SEO for a signed-in app.**
- The marketing pages, `/login` and `/register` can be indexed. Each has its own title, description and canonical URL.
- Every signed-in page sets `noindex`.
- `index.html` has Open Graph and Twitter card tags, a 1200×630 share image, `WebApplication` JSON-LD, a web manifest with icons, and a `<noscript>` fallback.
- `robots.txt` and `sitemap.xml` are generated at build time from `VITE_SITE_URL` (see [`frontend/.env.example`](frontend/.env.example)). `robots.txt` deliberately allows everything, so crawlers can load the JS bundle and see the `noindex` tags.

**Charts without a chart library.** The insights charts are small hand-written SVG components. The status colors were checked for colour-blind separation and contrast in both themes, and the text never relies on color alone.

## Run it locally

You need **Python 3.12+** and **Node 20+**.

```powershell
# 1. API
python -m venv venv
.\venv\Scripts\activate            # macOS/Linux: source venv/bin/activate
pip install -r requirements-dev.txt
alembic upgrade head               # create the database
python -m app.seed                 # optional: demo account with 42 applications
fastapi dev app/main.py            # http://127.0.0.1:8000/docs

# 2. Web (in a second terminal)
cd frontend
npm install
npm run dev                        # http://localhost:5173
```

Demo login: **demo@offerly.dev / offerly-demo**. You can also use "Explore the demo account" on the login page.

Settings come from environment variables or a `.env` file. See [`.env.example`](.env.example). Every setting has a working local default. In production, a real `SECRET_KEY` is required.

### With Docker (Postgres)

```bash
docker compose up --build
docker compose exec api python -m app.seed
```

## Deploy

The frontend runs on **Vercel** and the API plus Postgres run on **Render**. Vercel forwards `/api/*` to Render from its own servers ([`frontend/vercel.json`](frontend/vercel.json)). To the browser everything is one origin, so the refresh cookie stays first-party and no CORS is needed. The marketing pages are served as static files from Vercel's CDN, so they load instantly even while the API is asleep.

| Where | Setting | Value |
|---|---|---|
| Render | everything | [`render.yaml`](render.yaml) Blueprint: Docker service, Postgres, generated `SECRET_KEY`, `TRUSTED_PROXY_HOPS=2`, `SEED_DEMO=true` |
| Vercel | Root Directory | `frontend` |
| Vercel | `VITE_SITE_URL` | the site's public URL, e.g. `https://offerly.vercel.app` |
| Vercel | `vercel.json` | the `/api` destination must match the Render service URL |

Migrations run when the container starts, and the demo account is recreated each time.

### Checks

```bash
pytest                 # API tests
ruff check .           # lint
cd frontend && npm run lint && npm run build
```

## API

Interactive docs are at `/docs` while the API is running. Endpoints, grouped:

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/register` · `/auth/login` · `/auth/refresh` · `/auth/logout` |
| Account | `GET/PATCH /users/me` · `POST /users/me/password` |
| Applications | `GET/POST /applications` (filter, search, sort, paginate) · `GET /applications/board` · `/sources` · `/export` (CSV) · `GET/PATCH/DELETE /applications/{id}` · `POST /applications/{id}/move` |
| Interviews, tasks, contacts | `POST /applications/{id}/interviews\|tasks\|contacts` · `GET /interviews` · `GET /tasks` · `PATCH/DELETE /interviews\|tasks\|contacts/{id}` |
| Insights | `GET /insights?weeks=12` |
| Autofill | `POST /autofill` |
| Ops | `GET /health` (checks the database) · request IDs in logs and the `X-Request-ID` header |
