import json

import httpx
import pytest

from app.services import autofill as af

JOB_LD = {
    "@context": "https://schema.org",
    "@graph": [
        {"@type": "WebPage", "name": "Careers"},
        {
            "@type": "JobPosting",
            "title": "Senior Backend Engineer",
            "hiringOrganization": {"@type": "Organization", "name": "Northwind &amp; Co"},
            "jobLocation": {"@type": "Place", "address": {"addressLocality": "Lagos", "addressCountry": "NG"}},
            "jobLocationType": "TELECOMMUTE",
            "baseSalary": {
                "@type": "MonetaryAmount",
                "currency": "usd",
                "value": {"@type": "QuantitativeValue", "minValue": 90000, "maxValue": 120000, "unitText": "YEAR"},
            },
        },
    ],
}


def page(head: str) -> str:
    return f"<html><head>{head}</head><body>hi</body></html>"


def test_parses_json_ld_job_posting():
    html = page(f'<script type="application/ld+json">{json.dumps(JOB_LD)}</script>')
    r = af.parse_job_page("https://careers.northwind.example/jobs/42", html)
    assert r.role == "Senior Backend Engineer"
    assert r.company == "Northwind & Co"
    assert r.location == "Lagos, NG"
    assert r.work_mode == "remote"
    assert (r.salary_min, r.salary_max, r.salary_currency) == (90000, 120000, "USD")
    assert r.source == "Company website"


def test_ignores_hourly_salary_and_bad_json():
    job = {
        "@type": "JobPosting",
        "title": "Barista",
        "baseSalary": {"currency": "USD", "value": {"value": 20, "unitText": "HOUR"}},
    }
    html = page('<script type="application/ld+json">{not json</script>'
                f'<script type="application/ld+json">{json.dumps(job)}</script>')
    r = af.parse_job_page("https://example.com/j", html)
    assert r.role == "Barista" and r.salary_min is None


def test_open_graph_fallbacks():
    og = page('<meta property="og:title" content="Data Analyst at Globex | Careers">')
    r = af.parse_job_page("https://globex.example/careers", og)
    assert (r.role, r.company) == ("Data Analyst", "Globex")

    linkedin = page('<meta property="og:title" content="Initech hiring Product Designer in Lagos, Nigeria | LinkedIn">'
                    '<meta property="og:site_name" content="LinkedIn">')
    r = af.parse_job_page("https://www.linkedin.com/jobs/view/123", linkedin)
    assert (r.company, r.role, r.location, r.source) == ("Initech", "Product Designer", "Lagos, Nigeria", "LinkedIn")


def test_company_from_ats_url():
    assert af._from_url("https://boards.greenhouse.io/hooli/jobs/1") == ("Greenhouse", "Hooli")
    assert af._from_url("https://jobs.lever.co/pied-piper/abc") == ("Lever", "Pied Piper")
    assert af._from_url("https://umbrella.wd5.myworkdayjobs.com/en-US/careers/job/1") == ("Workday", "Umbrella")
    assert af._from_url("https://ng.indeed.com/viewjob?jk=1") == ("Indeed", None)


@pytest.mark.parametrize(
    "ip", ["127.0.0.1", "10.0.0.5", "192.168.1.1", "169.254.169.254", "::1", "::ffff:127.0.0.1", "0.0.0.0"]
)
def test_blocks_private_and_metadata_addresses(monkeypatch, ip):
    monkeypatch.setattr(af, "_resolve", lambda host, port: [ip])
    with pytest.raises(af.AutofillError):
        af.ensure_public_url(httpx.URL("http://sneaky.example/"))


def test_blocks_non_http_schemes():
    with pytest.raises(af.AutofillError):
        af.ensure_public_url(httpx.URL("file:///etc/passwd"))


def _fake_dns(mapping):
    return lambda host, port: [mapping[host]]


def test_redirect_to_private_address_is_blocked(monkeypatch):
    monkeypatch.setattr(af, "_resolve", _fake_dns({"jobs.example": "93.184.216.34", "internal.example": "10.0.0.1"}))

    def handler(request: httpx.Request):
        if request.url.host == "jobs.example":
            return httpx.Response(302, headers={"location": "http://internal.example/admin"})
        return httpx.Response(200, html="secret")

    with pytest.raises(af.AutofillError, match="isn't allowed"):
        af.fetch_html("http://jobs.example/post", transport=httpx.MockTransport(handler))


def test_fetch_follows_safe_redirects_and_requires_html(monkeypatch):
    monkeypatch.setattr(af, "_resolve", _fake_dns({"a.example": "93.184.216.34", "b.example": "93.184.216.35"}))

    def handler(request: httpx.Request):
        if request.url.host == "a.example":
            return httpx.Response(301, headers={"location": "http://b.example/job"})
        if request.url.path == "/pdf":
            return httpx.Response(200, content=b"%PDF", headers={"content-type": "application/pdf"})
        return httpx.Response(200, html="<title>Ok</title>")

    transport = httpx.MockTransport(handler)
    assert "<title>Ok</title>" in af.fetch_html("http://a.example/start", transport=transport)
    with pytest.raises(af.AutofillError, match="isn't a web page"):
        af.fetch_html("http://b.example/pdf", transport=transport)


def test_endpoint_falls_back_gracefully(client, auth, monkeypatch):
    monkeypatch.setattr(af, "_resolve", lambda host, port: ["127.0.0.1"])
    r = client.post("/autofill", json={"url": "https://boards.greenhouse.io/hooli/jobs/1"}, headers=auth)
    assert r.status_code == 200
    body = r.json()
    assert body["company"] == "Hooli" and body["source"] == "Greenhouse"
    assert body["warning"]


def test_endpoint_requires_auth(client):
    assert client.post("/autofill", json={"url": "https://example.com"}).status_code == 401
