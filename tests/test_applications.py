from datetime import UTC, date, datetime, timedelta

from .conftest import register_and_login


def test_create_defaults_and_history(make_app):
    app = make_app(job_link="https://acme.com/jobs/1", salary_currency="usd")
    assert app["status"] == "applied"
    assert app["priority"] == "medium"
    assert app["date_applied"] == date.today().isoformat()
    assert app["salary_currency"] == "USD"
    assert [(c["from_status"], c["to_status"]) for c in app["status_changes"]] == [(None, "applied")]


def test_wishlist_has_no_applied_date_until_it_moves(client, auth, make_app):
    app = make_app(status="wishlist")
    assert app["date_applied"] is None
    r = client.patch(f"/applications/{app['id']}", json={"status": "applied"}, headers=auth)
    assert r.json()["date_applied"] == date.today().isoformat()


def test_validation(client, auth):
    bad = [
        {"company": "", "role": "x"},
        {"company": "x", "role": "x", "status": "hired"},
        {"company": "x", "role": "x", "job_link": "not-a-url"},
        {"company": "x", "role": "x", "salary_min": 200, "salary_max": 100},
        {"company": "x", "role": "x", "salary_currency": "dollars"},
    ]
    for body in bad:
        assert client.post("/applications", json=body, headers=auth).status_code == 422, body


def test_patch_changes_only_sent_fields_and_rejects_null_required(client, auth, make_app):
    app = make_app(notes="keep me")
    r = client.patch(f"/applications/{app['id']}", json={"role": "Staff Engineer"}, headers=auth)
    assert r.json()["role"] == "Staff Engineer"
    assert r.json()["notes"] == "keep me"
    assert client.patch(f"/applications/{app['id']}", json={"company": None}, headers=auth).status_code == 422
    # Salary rule also holds against stored values.
    client.patch(f"/applications/{app['id']}", json={"salary_max": 100}, headers=auth)
    assert client.patch(f"/applications/{app['id']}", json={"salary_min": 500}, headers=auth).status_code == 422


def test_status_change_recorded(client, auth, make_app):
    app = make_app()
    r = client.patch(f"/applications/{app['id']}", json={"status": "rejected"}, headers=auth)
    assert [c["to_status"] for c in r.json()["status_changes"]] == ["applied", "rejected"]
    # Same status again: no duplicate entry.
    r = client.patch(f"/applications/{app['id']}", json={"status": "rejected"}, headers=auth)
    assert len(r.json()["status_changes"]) == 2


def test_list_filters_search_sort_and_paging(client, auth, make_app):
    make_app(company="Acme", role="Backend", source="LinkedIn", work_mode="remote")
    make_app(company="Globex", role="Data Analyst", status="interviewing", priority="high")
    make_app(company="Initech", role="Frontend", status="wishlist", location="Lagos")

    def get(params=""):
        return client.get(f"/applications?{params}", headers=auth).json()

    assert get()["total"] == 3
    assert get("status=interviewing&status=wishlist")["total"] == 2
    assert get("q=lagos")["items"][0]["company"] == "Initech"
    assert get("q=analyst")["items"][0]["company"] == "Globex"
    assert get("source=LinkedIn")["total"] == 1
    assert get("work_mode=remote")["total"] == 1
    assert get("priority=high")["total"] == 1
    assert [a["company"] for a in get("sort=company")["items"]] == ["Acme", "Globex", "Initech"]
    page = get("sort=company&limit=2&offset=2")
    assert page["total"] == 3 and [a["company"] for a in page["items"]] == ["Initech"]


def test_users_cannot_see_each_others_data(client, auth, make_app):
    app = make_app()
    other = register_and_login(client, "eve@example.com")
    assert client.get(f"/applications/{app['id']}", headers=other).status_code == 404
    assert client.patch(f"/applications/{app['id']}", json={"role": "x"}, headers=other).status_code == 404
    assert client.delete(f"/applications/{app['id']}", headers=other).status_code == 404
    assert client.post(f"/applications/{app['id']}/tasks", json={"title": "x"}, headers=other).status_code == 404
    assert client.get("/applications", headers=other).json()["total"] == 0


def test_delete_cascades(client, auth, make_app):
    app = make_app()
    client.post(f"/applications/{app['id']}/tasks", json={"title": "Follow up"}, headers=auth)
    assert client.delete(f"/applications/{app['id']}", headers=auth).status_code == 204
    assert client.get(f"/applications/{app['id']}", headers=auth).status_code == 404
    assert client.get("/tasks?scope=all", headers=auth).json() == []


def test_board_groups_and_move_reorders(client, auth, make_app):
    a = make_app(company="A")
    b = make_app(company="B")
    c = make_app(company="C")

    cols = {c_["status"]: c_["items"] for c_ in client.get("/applications/board", headers=auth).json()["columns"]}
    assert list(cols) == ["wishlist", "applied", "interviewing", "offer", "rejected", "withdrawn"]
    assert [x["company"] for x in cols["applied"]] == ["C", "B", "A"]  # newest on top

    # Reorder inside a column.
    client.post(f"/applications/{a['id']}/move", json={"status": "applied", "index": 0}, headers=auth)
    cols = {c_["status"]: c_["items"] for c_ in client.get("/applications/board", headers=auth).json()["columns"]}
    assert [x["company"] for x in cols["applied"]] == ["A", "C", "B"]

    # Move across columns records history.
    r = client.post(f"/applications/{b['id']}/move", json={"status": "interviewing", "index": 5}, headers=auth)
    assert r.json()["status"] == "interviewing"
    detail = client.get(f"/applications/{b['id']}", headers=auth).json()
    assert [x["to_status"] for x in detail["status_changes"]] == ["applied", "interviewing"]
    cols = {c_["status"]: c_["items"] for c_ in client.get("/applications/board", headers=auth).json()["columns"]}
    assert [x["company"] for x in cols["applied"]] == ["A", "C"]
    assert [x["company"] for x in cols["interviewing"]] == ["B"]
    assert c["id"]  # silence unused


def test_interview_advances_status_and_shows_on_card(client, auth, make_app):
    app = make_app()
    when = (datetime.now(UTC) + timedelta(days=2)).isoformat()
    r = client.post(
        f"/applications/{app['id']}/interviews",
        json={"kind": "technical", "scheduled_at": when, "duration_minutes": 60},
        headers=auth,
    )
    assert r.status_code == 201
    detail = client.get(f"/applications/{app['id']}", headers=auth).json()
    assert detail["status"] == "interviewing"
    assert detail["next_interview_at"] is not None
    assert detail["interview_count"] == 1

    upcoming = client.get("/interviews?scope=upcoming", headers=auth).json()
    assert upcoming[0]["application"]["company"] == "Acme"

    iid = r.json()["id"]
    r = client.patch(f"/interviews/{iid}", json={"outcome": "passed"}, headers=auth)
    assert r.json()["outcome"] == "passed"
    assert client.get("/interviews?scope=upcoming", headers=auth).json() == []
    assert client.delete(f"/interviews/{iid}", headers=auth).status_code == 204


def test_contacts(client, auth, make_app):
    app = make_app()
    r = client.post(
        f"/applications/{app['id']}/contacts",
        json={"name": "Grace", "email": "grace@acme.com", "linkedin_url": "https://linkedin.com/in/grace"},
        headers=auth,
    )
    assert r.status_code == 201
    cid = r.json()["id"]
    assert client.patch(f"/contacts/{cid}", json={"title": "Recruiter"}, headers=auth).json()["title"] == "Recruiter"
    bad = client.post(f"/applications/{app['id']}/contacts", json={"name": "x", "email": "bad"}, headers=auth)
    assert bad.status_code == 422
    assert client.delete(f"/contacts/{cid}", headers=auth).status_code == 204


def test_tasks_scopes_and_completion(client, auth, make_app):
    app = make_app()
    yesterday = (date.today() - timedelta(days=1)).isoformat()
    t1 = client.post(
        f"/applications/{app['id']}/tasks", json={"title": "Follow up", "due_date": yesterday}, headers=auth
    ).json()
    client.post(f"/applications/{app['id']}/tasks", json={"title": "Prep"}, headers=auth)

    assert len(client.get("/tasks", headers=auth).json()) == 2
    overdue = client.get("/tasks?scope=overdue", headers=auth).json()
    assert [t["title"] for t in overdue] == ["Follow up"]
    assert overdue[0]["application"]["company"] == "Acme"

    r = client.patch(f"/tasks/{t1['id']}", json={"done": True}, headers=auth)
    assert r.json()["done"] is True and r.json()["completed_at"]
    assert [t["title"] for t in client.get("/tasks?scope=done", headers=auth).json()] == ["Follow up"]
    assert client.get(f"/applications/{app['id']}", headers=auth).json()["open_task_count"] == 1

    r = client.patch(f"/tasks/{t1['id']}", json={"done": False}, headers=auth)
    assert r.json()["completed_at"] is None


def test_sources_and_csv_export(client, auth, make_app):
    make_app(source="LinkedIn")
    make_app(source="LinkedIn", company="Globex")
    make_app(source="Referral", company="=HYPERLINK(\"evil\")")
    assert client.get("/applications/sources", headers=auth).json() == ["LinkedIn", "Referral"]

    r = client.get("/applications/export", headers=auth)
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("text/csv")
    assert "attachment" in r.headers["content-disposition"]
    text = r.content.decode("utf-8-sig")
    assert text.splitlines()[0].startswith("company,role,status")
    assert "'=HYPERLINK" in text  # formula neutralised


def test_health(client):
    r = client.get("/health")
    assert r.status_code == 200 and r.json()["database"] == "ok"
    assert r.headers["x-request-id"]
