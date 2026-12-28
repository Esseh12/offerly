"""Fill the database with a realistic demo account.

    python -m app.seed            # creates/resets demo@offerly.dev
    python -m app.seed --email you@example.com --password secret123

Company names are invented. Run `alembic upgrade head` first.
"""

import argparse
import random
from datetime import UTC, date, datetime, time, timedelta

from sqlalchemy import select
from sqlalchemy.orm.attributes import flag_modified

from .core.config import settings
from .core.security import hash_password
from .db import SessionLocal
from .models import Application, Contact, Interview, StatusChange, Task, User

COMPANIES = [
    "Northwind Labs", "Brightpath", "Kestrel Health", "Lumen Pay", "Tidewater Analytics", "Orbital Freight",
    "Copperleaf", "Halcyon AI", "Meridian Bank", "Fernhill Studio", "Quanta Logistics", "Bluefin Insurance",
    "Sablewood", "Arcadia Mobility", "Juniper Grid", "Paperplane", "Cobalt Commerce", "Wayfarer Travel",
    "Ironbark Security", "Solstice Energy", "Pebble Finance", "Riverstone Health", "Lattice Data",
    "Mosaic Learning", "Nimbus Cloud", "Harborline", "Evergreen Retail", "Vantage Robotics", "Kitewing",
    "Atlas Agritech", "Ember Games", "Sparrow Health", "Granite Systems", "Helix Bio", "Clearwater Media",
    "Summit Ledger", "Foxglove", "Driftwood", "Polaris Ventures", "Tamarind Foods", "Obsidian Labs", "Wren & Co",
]
ROLES = [
    "Backend Engineer", "Senior Python Developer", "Data Analyst", "Full-stack Engineer", "Platform Engineer",
    "Software Engineer II", "Machine Learning Engineer", "Data Engineer", "API Engineer", "Analytics Engineer",
]
# (location, work_mode, currency, salary band in thousands)
PLACES = [
    ("Lagos, Nigeria", "hybrid", "NGN", (9_000, 24_000)),
    ("Lagos, Nigeria", "onsite", "NGN", (7_000, 18_000)),
    ("Remote", "remote", "USD", (55, 130)),
    ("London, UK", "hybrid", "GBP", (50, 95)),
    ("Berlin, Germany", "hybrid", "EUR", (55, 90)),
    ("Nairobi, Kenya", "remote", "USD", (35, 70)),
    ("Toronto, Canada", "remote", "CAD", (85, 140)),
]
# (source, weight, chance a reply turns into interviews)
SOURCES = [
    ("LinkedIn", 34, 0.40),
    ("Company website", 20, 0.45),
    ("Referral", 12, 0.75),
    ("Indeed", 10, 0.30),
    ("Wellfound", 8, 0.45),
    ("Jobberman", 8, 0.35),
    ("Recruiter outreach", 6, 0.65),
]
RECRUITERS = ["Amaka Obi", "Daniel Reyes", "Priya Natarajan", "Tomi Adeyemi", "Sarah Klein", "Joseph Mwangi",
              "Hannah Cole", "Chidi Okafor", "Lena Fischer", "Marcus Bell"]
NOTES = [
    "Strong product culture. Team uses FastAPI + Postgres.",
    "Recruiter mentioned they're hiring 3 engineers this quarter.",
    "Take-home is a small REST API, 4 hours max.",
    "Referred by a former colleague on the data team.",
    "Visa sponsorship available.",
    "Series B, ~120 people. Remote-first.",
    None, None, None,
]
FOLLOW_UPS = [
    "Follow up with the recruiter", "Check application status", "Nudge the hiring manager on LinkedIn",
    "Send a short follow-up email",
    "Ask the referrer for an update",  # keep last: only used for referrals
]
PREP_TASKS = [
    "Prepare questions for the team", "Review the system design notes", "Practice the take-home walkthrough",
    "Research the team's recent launches", "Rehearse the STAR stories", "Read the engineering blog",
]


def _at(day: date, hour: int) -> datetime:
    return datetime.combine(day, time(hour, random.choice([0, 15, 30, 45])), tzinfo=UTC)


def _salary(band):
    lo_k, hi_k = band
    lo = random.randrange(lo_k, hi_k - (hi_k - lo_k) // 4, max(1, (hi_k - lo_k) // 20))
    return lo * 1000, (lo + (hi_k - lo_k) // 4) * 1000


def build_demo(db, email: str, password: str, seed: int = 7) -> User:
    random.seed(seed)
    today = date.today()
    now = datetime.now(UTC)

    existing = db.scalar(select(User).where(User.email == email))
    if existing:
        db.delete(existing)
        db.commit()
        db.expunge_all()  # the database cascaded the delete; drop stale objects from the session

    user = User(email=email, full_name="Demo User", hashed_password=hash_password(password))
    db.add(user)
    db.flush()

    companies = random.sample(COMPANIES, k=len(COMPANIES))
    source_names = [s[0] for s in SOURCES]
    source_weights = [s[1] for s in SOURCES]
    interview_odds = {s[0]: s[2] for s in SOURCES}

    # A few scripted storylines so every demo has offers and a busy calendar; the rest is random.
    forced = {5: "offer", 6: "offer", 7: "upcoming", 8: "upcoming", 9: "upcoming", 10: "upcoming", 11: "upcoming"}

    for i, company in enumerate(companies):
        fate = forced.get(i)
        role = random.choice(ROLES)
        location, mode, currency, band = random.choice(PLACES)
        source = "Referral" if i in (5, 7) else random.choices(source_names, source_weights)[0]
        app = Application(
            user_id=user.id,
            company=company,
            role=role,
            location=location,
            work_mode=mode,
            source=source,
            priority=random.choices(["low", "medium", "high"], [2, 5, 3])[0],
            job_link=f"https://careers.{company.lower().replace(' ', '').replace('&', 'and')}.example/jobs/{1000 + i}",
            notes=random.choice(NOTES),
        )
        if random.random() < 0.7:
            app.salary_min, app.salary_max = _salary(band)
            app.salary_currency = currency
        db.add(app)

        history: list[tuple[str | None, str, datetime]] = []

        # The first few stay on the wishlist.
        if i < 5:
            created = now - timedelta(days=random.randint(1, 20))
            app.status = "wishlist"
            history.append((None, "wishlist", created))
        else:
            # Spread applications over ~12 weeks, busier recently.
            if fate == "offer":
                days_ago = random.randint(45, 70)
            elif fate == "upcoming":
                days_ago = random.randint(12, 30)
            else:
                days_ago = int(random.triangular(0, 84, 10))
            applied = today - timedelta(days=days_ago)
            app.date_applied = applied
            status = "applied"
            history.append((None, "applied", _at(applied, random.randint(8, 20))))

            replied_after = random.randint(3, 9 if fate else 16)
            heard_back = fate is not None or (days_ago > replied_after and random.random() < 0.6)
            if heard_back:
                reply_day = applied + timedelta(days=replied_after)
                if fate is not None or random.random() < interview_odds[source]:
                    history.append((status, "interviewing", _at(reply_day, random.randint(9, 17))))
                    status = "interviewing"
                    rounds = 3 if fate == "offer" else random.randint(1, 3)
                    day = reply_day + timedelta(days=random.randint(2, 6))
                    kinds = ["recruiter_screen", "technical", "onsite", "final"]
                    for r in range(rounds):
                        if day > today + timedelta(days=10) or (fate == "offer" and day >= today):
                            break
                        is_future = day >= today
                        db.add(
                            Interview(
                                application=app,
                                kind=kinds[min(r, 3)],
                                scheduled_at=_at(day, random.randint(9, 16)),
                                duration_minutes=random.choice([30, 45, 60, 90]),
                                location=random.choice(["Google Meet", "Zoom", "Microsoft Teams", "On-site"]),
                                interviewers=random.choice(RECRUITERS),
                                outcome="pending" if is_future else random.choices(["passed", "failed"], [4, 1])[0],
                            )
                        )
                        day += timedelta(days=random.randint(4, 9))

                    resolve_day = day + timedelta(days=random.randint(1, 5))
                    if fate == "offer":
                        resolve_day = min(resolve_day, today - timedelta(days=random.randint(1, 6)))
                        history.append((status, "offer", _at(resolve_day, random.randint(9, 18))))
                        status = "offer"
                    elif fate is None and resolve_day < today and random.random() < 0.65:
                        final = random.choices(["offer", "rejected"], [1, 3])[0]
                        history.append((status, final, _at(resolve_day, random.randint(9, 18))))
                        status = final
                    elif day < today and (fate == "upcoming" or random.random() < 0.5):
                        # Nothing on the calendar yet: schedule the next round.
                        db.add(
                            Interview(
                                application=app,
                                kind="final",
                                scheduled_at=_at(today + timedelta(days=random.randint(1, 9)), random.randint(9, 16)),
                                duration_minutes=60,
                                location="Google Meet",
                                interviewers=random.choice(RECRUITERS),
                            )
                        )

                    db.add(Contact(
                        application=app,
                        name=random.choice(RECRUITERS),
                        title=random.choice(["Technical Recruiter", "Talent Partner", "Engineering Manager"]),
                        email=f"talent@{company.lower().replace(' ', '').replace('&', 'and')}.example",
                    ))
                else:
                    history.append((status, "rejected", _at(reply_day, random.randint(9, 18))))
                    status = "rejected"
            elif days_ago > 30 and random.random() < 0.12:
                history.append((status, "withdrawn", _at(applied + timedelta(days=20), 10)))
                status = "withdrawn"

            app.status = status

            if status == "applied" and days_ago >= 7:
                follow_ups = FOLLOW_UPS if source == "Referral" else FOLLOW_UPS[:-1]
                db.add(Task(application=app, title=random.choice(follow_ups),
                            due_date=applied + timedelta(days=random.randint(7, 14))))
            if status == "interviewing":
                db.add(Task(application=app, title=random.choice(PREP_TASKS),
                            due_date=today + timedelta(days=random.randint(0, 5))))
                if random.random() < 0.4:
                    db.add(Task(application=app, title="Send thank-you note", due_date=today - timedelta(days=1),
                                completed_at=now - timedelta(hours=random.randint(2, 40))))
            if status == "offer":
                db.add(Task(application=app, title="Compare offer against current package",
                            due_date=today + timedelta(days=2)))

        for from_s, to_s, at in history:
            db.add(StatusChange(application=app, from_status=from_s, to_status=to_s, changed_at=min(at, now)))
        app.created_at = history[0][2]
        app.updated_at = min(history[-1][2], now)

    db.flush()
    # Order each board column: most recently touched first.
    apps = db.scalars(select(Application).where(Application.user_id == user.id)).all()
    by_status: dict[str, list[Application]] = {}
    for a in apps:
        by_status.setdefault(a.status, []).append(a)
    for column in by_status.values():
        column.sort(key=lambda a: a.updated_at, reverse=True)
        for pos, a in enumerate(column):
            a.position = pos
            # Keep the backdated timestamp: without this, the position UPDATE would trigger onupdate=now.
            flag_modified(a, "updated_at")

    db.commit()
    return user


def main():
    parser = argparse.ArgumentParser(description="Create (or reset) a demo account full of sample data.")
    parser.add_argument("--email", default=settings.demo_email)
    parser.add_argument("--password", default="offerly-demo")
    args = parser.parse_args()
    with SessionLocal() as db:
        user = build_demo(db, args.email.lower(), args.password)
        count = len(db.scalars(select(Application).where(Application.user_id == user.id)).all())
    print(f"Demo account ready: {args.email} / {args.password}  ({count} applications)")


if __name__ == "__main__":
    main()
