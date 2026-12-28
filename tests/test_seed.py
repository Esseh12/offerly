from app.seed import build_demo
from app.services.insights import compute


def test_demo_seed_is_rich_and_repeatable(db_session):
    with db_session() as db:
        user = build_demo(db, "demo@offerly.dev", "offerly-demo")
        first = compute(db, user.id)
        user = build_demo(db, "demo@offerly.dev", "offerly-demo")  # reset in place
        again = compute(db, user.id)

    assert first.model_dump() == again.model_dump()
    assert again.total_applications >= 30
    assert again.offers >= 2
    assert again.upcoming_interviews >= 3
    assert again.by_status["wishlist"] >= 1


def test_demo_account_can_log_in(client, db_session):
    with db_session() as db:
        build_demo(db, "demo@offerly.dev", "offerly-demo")
    r = client.post("/auth/login", data={"username": "demo@offerly.dev", "password": "offerly-demo"})
    assert r.status_code == 200
