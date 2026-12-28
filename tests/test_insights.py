from datetime import UTC, date, datetime, timedelta


def test_empty_account(client, auth):
    r = client.get("/insights", headers=auth).json()
    assert r["total_applications"] == 0
    assert r["response_rate"] is None
    assert len(r["weekly"]) == 12


def test_funnel_rates_and_sources(client, auth, make_app):
    make_app(company="Silent", source="LinkedIn")  # never heard back
    offer = make_app(company="Win", source="Referral")
    reject = make_app(company="Nope", source="LinkedIn")
    make_app(company="Someday", status="wishlist")  # not sent: excluded from rates

    client.post(f"/applications/{offer['id']}/move", json={"status": "interviewing", "index": 0}, headers=auth)
    client.post(f"/applications/{offer['id']}/move", json={"status": "offer", "index": 0}, headers=auth)
    client.patch(f"/applications/{reject['id']}", json={"status": "rejected"}, headers=auth)
    soon = (datetime.now(UTC) + timedelta(days=1)).isoformat()
    client.post(f"/applications/{offer['id']}/interviews", json={"kind": "final", "scheduled_at": soon}, headers=auth)
    client.post(
        f"/applications/{reject['id']}/tasks",
        json={"title": "Ask for feedback", "due_date": (date.today() - timedelta(days=1)).isoformat()},
        headers=auth,
    )

    r = client.get("/insights?weeks=8", headers=auth).json()
    assert r["total_applications"] == 3
    assert r["offers"] == 1
    assert r["active"] == 1  # "Silent" is still applied
    assert r["response_rate"] == round(2 / 3, 4)
    assert r["interview_rate"] == round(1 / 3, 4)
    assert r["offer_rate"] == round(1 / 3, 4)
    assert r["avg_days_to_response"] == 0.0
    assert [(f["stage"], f["count"]) for f in r["funnel"]] == [
        ("applied", 3), ("responded", 2), ("interviewing", 1), ("offer", 1)
    ]
    assert len(r["weekly"]) == 8 and r["weekly"][-1]["count"] == 3
    assert r["by_source"][0] == {"source": "LinkedIn", "applications": 2, "interviews": 0, "offers": 0}
    assert r["by_source"][1] == {"source": "Referral", "applications": 1, "interviews": 1, "offers": 1}
    assert r["by_status"]["wishlist"] == 1
    assert r["upcoming_interviews"] == 1
    assert r["open_tasks"] == 1 and r["overdue_tasks"] == 1
