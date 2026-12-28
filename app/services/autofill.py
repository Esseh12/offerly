"""Pre-fill an application from a job posting URL.

Reads schema.org JobPosting data (which most job boards and applicant-tracking systems embed
for Google Jobs), then falls back to Open Graph tags, the page title and the URL itself.

Fetching arbitrary URLs from a server is a classic SSRF risk, so every hop (including
redirects) must resolve only to public internet addresses. Known gap: the HTTP client
resolves DNS again after the check, so a DNS-rebinding attacker with a very short TTL
could still race it; closing that fully means pinning the checked IP in the connection.
"""

import html
import ipaddress
import json
import re
import socket
from html.parser import HTMLParser
from typing import Any
from urllib.parse import urlsplit

import httpx

from ..core.config import settings
from ..schemas.autofill import AutofillResult

MAX_BYTES = 2_000_000
MAX_REDIRECTS = 4
USER_AGENT = "Mozilla/5.0 (compatible; OfferlyBot/1.0; job-posting autofill)"


class AutofillError(Exception):
    pass


# ---------- Safe fetching ----------

def _resolve(host: str, port: int) -> list[str]:
    try:
        infos = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
    except socket.gaierror as exc:
        raise AutofillError("Couldn't find that website") from exc
    return [info[4][0] for info in infos]


def ensure_public_url(url: httpx.URL) -> None:
    if url.scheme not in ("http", "https"):
        raise AutofillError("Only http and https links are supported")
    if not url.host:
        raise AutofillError("That link has no host")
    port = url.port or (443 if url.scheme == "https" else 80)
    addresses = _resolve(url.host, port)
    if not addresses:
        raise AutofillError("Couldn't find that website")
    for raw in addresses:
        ip = ipaddress.ip_address(raw.split("%", 1)[0])
        if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped:
            ip = ip.ipv4_mapped
        if not ip.is_global or ip.is_multicast:
            raise AutofillError("That address isn't allowed")


def fetch_html(url: str, transport: httpx.BaseTransport | None = None) -> str:
    current = httpx.URL(url)
    with httpx.Client(
        transport=transport,
        follow_redirects=False,
        timeout=settings.autofill_timeout_seconds,
        headers={"User-Agent": USER_AGENT, "Accept": "text/html,application/xhtml+xml"},
    ) as client:
        for _ in range(MAX_REDIRECTS + 1):
            ensure_public_url(current)
            try:
                with client.stream("GET", current) as resp:
                    if resp.is_redirect:
                        location = resp.headers.get("location")
                        if not location:
                            raise AutofillError("The site sent a broken redirect")
                        current = current.join(location)
                        continue
                    if resp.status_code >= 400:
                        raise AutofillError(f"The site responded with an error ({resp.status_code})")
                    ctype = resp.headers.get("content-type", "")
                    if "html" not in ctype:
                        raise AutofillError("That link isn't a web page")
                    body = bytearray()
                    for chunk in resp.iter_bytes():
                        body.extend(chunk)
                        if len(body) > MAX_BYTES:
                            break
                    return body.decode(resp.encoding or "utf-8", errors="replace")
            except httpx.TimeoutException as exc:
                raise AutofillError("The site took too long to respond") from exc
            except httpx.HTTPError as exc:
                raise AutofillError("Couldn't load that page") from exc
    raise AutofillError("Too many redirects")


# ---------- Parsing ----------

class _PageParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.meta: dict[str, str] = {}
        self.ld_json: list[str] = []
        self.title = ""
        self._in_title = False
        self._ld_buf: list[str] | None = None

    def handle_starttag(self, tag, attrs):
        a = {k.lower(): (v or "") for k, v in attrs}
        if tag == "meta":
            key = (a.get("property") or a.get("name") or "").lower()
            if key and a.get("content"):
                self.meta.setdefault(key, a["content"].strip())
        elif tag == "title":
            self._in_title = True
        elif tag == "script" and a.get("type", "").lower() == "application/ld+json":
            self._ld_buf = []

    def handle_endtag(self, tag):
        if tag == "title":
            self._in_title = False
        elif tag == "script" and self._ld_buf is not None:
            self.ld_json.append("".join(self._ld_buf))
            self._ld_buf = None

    def handle_data(self, data):
        if self._ld_buf is not None:
            self._ld_buf.append(data)
        elif self._in_title:
            self.title += data


def _walk_ld(node: Any):
    if isinstance(node, list):
        for item in node:
            yield from _walk_ld(item)
    elif isinstance(node, dict):
        yield node
        if "@graph" in node:
            yield from _walk_ld(node["@graph"])


def _is_job_posting(node: dict) -> bool:
    t = node.get("@type")
    return t == "JobPosting" or (isinstance(t, list) and "JobPosting" in t)


def _text(value: Any) -> str | None:
    if isinstance(value, dict):
        value = value.get("name")
    if isinstance(value, str):
        cleaned = re.sub(r"\s+", " ", html.unescape(value)).strip()
        return cleaned or None
    return None


def _location(job: dict) -> str | None:
    places = job.get("jobLocation")
    places = places if isinstance(places, list) else [places]
    for place in places:
        if not isinstance(place, dict):
            continue
        addr = place.get("address")
        if isinstance(addr, str):
            return _text(addr)
        if isinstance(addr, dict):
            parts = [_text(addr.get(k)) for k in ("addressLocality", "addressRegion", "addressCountry")]
            parts = list(dict.fromkeys(p for p in parts if p))  # de-dupe, keep order
            if parts:
                return ", ".join(parts)
    return None


def _number(value: Any) -> int | None:
    try:
        return int(float(value))
    except (TypeError, ValueError):
        return None


def _salary(job: dict) -> tuple[int | None, int | None, str | None]:
    base = job.get("baseSalary")
    if not isinstance(base, dict):
        return None, None, None
    currency = base.get("currency") if isinstance(base.get("currency"), str) else None
    value = base.get("value")
    lo = hi = None
    unit = None
    if isinstance(value, dict):
        unit = value.get("unitText")
        lo = _number(value.get("minValue") or value.get("value"))
        hi = _number(value.get("maxValue") or value.get("value"))
    else:
        lo = hi = _number(value)
    # Only keep yearly figures (or unspecified) so the salary field stays comparable.
    if isinstance(unit, str) and unit.upper() not in ("YEAR", "ANNUAL", "YEARLY"):
        return None, None, None
    if currency and not re.fullmatch(r"[A-Za-z]{3}", currency):
        currency = None
    return lo, hi, currency.upper() if currency else None


# Known job boards and ATSs. For ATSs the company is usually the first path segment.
BOARDS = {
    "linkedin.com": "LinkedIn",
    "indeed.com": "Indeed",
    "glassdoor.com": "Glassdoor",
    "wellfound.com": "Wellfound",
    "jobberman.com": "Jobberman",
    "myjobmag.com": "MyJobMag",
    "remoteok.com": "Remote OK",
    "weworkremotely.com": "We Work Remotely",
}
ATS = {
    "greenhouse.io": "Greenhouse",
    "lever.co": "Lever",
    "ashbyhq.com": "Ashby",
    "workable.com": "Workable",
    "myworkdayjobs.com": "Workday",
    "smartrecruiters.com": "SmartRecruiters",
}


def _match_domain(host: str, table: dict[str, str]) -> str | None:
    for domain, name in table.items():
        if host == domain or host.endswith("." + domain) or host.startswith(domain.split(".")[0] + "."):
            return name
    return None


def _from_url(url: str) -> tuple[str | None, str | None]:
    """(source, company guess) from the URL alone."""
    parts = urlsplit(url)
    host = (parts.hostname or "").removeprefix("www.")
    if board := _match_domain(host, BOARDS):
        return board, None
    if ats := _match_domain(host, ATS):
        if ats == "Workday":  # acme.wd5.myworkdayjobs.com
            return ats, host.split(".")[0].replace("-", " ").title()
        slug = next((seg for seg in parts.path.split("/") if seg and seg not in ("embed", "jobs", "j")), None)
        company = slug.replace("-", " ").replace("_", " ").title() if slug else None
        return ats, company
    return "Company website", None


_ROLE_AT_COMPANY = re.compile(r"^(?P<role>.+?)\s+(?:at|@)\s+(?P<company>.+?)(?:\s+[|\-–—].*)?$", re.I)
# LinkedIn: "Acme hiring Senior Engineer in Lagos, Nigeria | LinkedIn"
_COMPANY_HIRING_ROLE = re.compile(
    r"^(?P<company>.+?)\s+hiring\s+(?P<role>.+?)(?:\s+in\s+(?P<location>.+?))?(?:\s+\|\s+LinkedIn)?$", re.I
)


def _work_mode(*texts: str | None) -> str | None:
    blob = " ".join(t for t in texts if t).lower()
    if "remote" in blob:
        return "remote"
    if "hybrid" in blob:
        return "hybrid"
    return None


def parse_job_page(url: str, page: str) -> AutofillResult:
    parser = _PageParser()
    parser.feed(page)
    source, company = _from_url(url)
    role = location = currency = None
    lo = hi = None
    remote_flag = False

    for raw in parser.ld_json:
        try:
            data = json.loads(raw)
        except json.JSONDecodeError:
            continue
        job = next((n for n in _walk_ld(data) if _is_job_posting(n)), None)
        if job is None:
            continue
        role = _text(job.get("title"))
        company = _text(job.get("hiringOrganization")) or company
        location = _location(job)
        lo, hi, currency = _salary(job)
        remote_flag = str(job.get("jobLocationType", "")).upper() == "TELECOMMUTE"
        break

    og_title = parser.meta.get("og:title") or _text(parser.title)
    if og_title and (role is None or company is None):
        hiring = _COMPANY_HIRING_ROLE.match(og_title)
        at = _ROLE_AT_COMPANY.match(og_title)
        if hiring:
            role = role or hiring["role"].strip()
            company = company or hiring["company"].strip()
            location = location or (hiring["location"] or "").strip() or None
        elif at:
            role = role or at["role"].strip()
            company = company or at["company"].strip()
        elif role is None:
            role = re.split(r"\s+[|–—]\s+", og_title)[0].strip() or None

    site_name = parser.meta.get("og:site_name")
    if company is None and site_name and source not in BOARDS.values():
        company = site_name

    work_mode = "remote" if remote_flag else _work_mode(role, location, parser.meta.get("og:description"))

    return AutofillResult(
        job_link=url,
        company=company,
        role=role,
        location=location,
        work_mode=work_mode,
        source=source,
        salary_min=lo,
        salary_max=hi,
        salary_currency=currency,
    )


def autofill(url: str, transport: httpx.BaseTransport | None = None) -> AutofillResult:
    """Best effort: if the page can't be read, still return what the URL itself tells us."""
    try:
        page = fetch_html(url, transport=transport)
    except AutofillError as exc:
        source, company = _from_url(url)
        return AutofillResult(job_link=url, source=source, company=company, warning=str(exc))
    result = parse_job_page(url, page)
    if not (result.role or result.company):
        result.warning = "Couldn't find job details on that page. Fill them in manually."
    return result
