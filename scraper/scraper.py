import json, os, re, time, requests
from datetime import datetime, timezone
from urllib.parse import unquote
from bs4 import BeautifulSoup

BASE = "https://123greetings.repositoryhosting.com/trac/123greetings_website"
OUT = "data/comments"

# Best-effort masking before anything is stored or sent to an AI.
_KEYWORDS = r"(?:password|passwd|pwd|secret|token|api[_-]?key|apikey)"
REDACT = [
    (re.compile(rf"(?i)\b({_KEYWORDS})\b(\s*[:=]\s*|\s+is\s+)(\S+)"), r"\1\2[REDACTED]"),
    (re.compile(r"(?i)\bbearer\s+[A-Za-z0-9._\-]+"), "Bearer [REDACTED]"),
    (re.compile(r"://[^/\s:@]+:[^/\s@]+@"), "://[REDACTED]@"),
    (re.compile(r"\b(?:AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_\-]{35}|ghp_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9\-_]{20,})\b"), "[REDACTED_KEY]"),
    (re.compile(r"\b\d{1,3}(?:\.\d{1,3}){3}\b"), "[IP]"),
    (re.compile(r"\b(?=[A-Za-z0-9_\-]*\d)(?=[A-Za-z0-9_\-]*[A-Za-z])[A-Za-z0-9_\-]{32,}\b"), "[REDACTED_KEY]"),
]

TS = re.compile(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?[+-]\d{2}:\d{2}")


def redact(text):
    for pat, rep in REDACT:
        text = pat.sub(rep, text)
    return text


def login(user, pwd):
    s = requests.Session()
    s.auth = (user, pwd)
    s.headers["User-Agent"] = "Mozilla/5.0"
    s.get(f"{BASE}/login", timeout=30).raise_for_status()
    return s


def fetch_html(s, tid, tries=3):
    for i in range(tries):
        try:
            r = s.get(f"{BASE}/ticket/{tid}", timeout=30)
            if r.status_code == 200:
                return r.text
            if r.status_code in (401, 403, 404):
                raise RuntimeError(f"HTTP {r.status_code}")
        except requests.RequestException:
            pass
        time.sleep(2 ** i)
    raise RuntimeError("fetch failed after retries")


def _ts(tag):
    """Absolute UTC ISO time from a Trac a.timeline link (title or href)."""
    if tag is None:
        return None
    m = TS.search(tag.get("title", "")) or TS.search(unquote(tag.get("href", "")))
    if not m:
        return None
    return datetime.fromisoformat(m.group(0)).astimezone(timezone.utc).isoformat()


def _author(ch):
    a = ch.find(class_=re.compile("author"))
    if a:
        return a.get_text(strip=True)
    h = ch.find("h3", class_="change")
    m = re.search(r"\bby\s+(\S+)", h.get_text(" ", strip=True)) if h else None
    return m.group(1) if m else ""


def parse_ticket(html, tid):
    soup = BeautifulSoup(html, "html.parser")
    if soup.find(id="ticket") is None:
        return None
    h = soup.find(class_="summary")
    title = h.get_text(strip=True) if h else ""
    if not title:
        m = re.search(r"\((.*?)\)", soup.title.string or "") if soup.title else None
        title = m.group(1) if m else ""
    st = soup.find("span", class_="status")
    status = "Closed" if st and "closed" in st.get_text().lower() else "Open"
    owner_td = soup.find("td", headers="h_owner")
    owner = owner_td.get_text(strip=True).replace(".", " ").title() if owner_td else "Unassigned"
    d = soup.find("div", class_="description")

    comments = []
    for ch in soup.find_all("div", class_="change"):
        m = re.match(r"trac-change-(\d+)", ch.get("id", ""))
        if not m:
            continue
        c = ch.find("div", class_="comment")
        f = ch.find("ul", class_="changes")
        comments.append({
            "n": int(m.group(1)),
            "time": _ts(ch.find("a", class_="timeline")),
            "author": _author(ch),
            "text": redact(c.get_text(" ", strip=True)) if c else "",
            "fields": redact(f.get_text(" ; ", strip=True)) if f else "",
        })

    lm = None
    for p in soup.select("div.date p"):
        if "Last modified" in p.get_text():
            lm = _ts(p.find("a", class_="timeline"))
    times = [c["time"] for c in comments if c["time"]]

    return {
        "ticket": int(tid), "title": redact(title), "status": status, "owner": owner,
        "description": redact(d.get_text(" ", strip=True)) if d else "",
        "last_modified": lm or (max(times) if times else None),
        "scraped_at": datetime.now(timezone.utc).isoformat(),
        "comments": comments,
    }


def save_ticket(rec):
    os.makedirs(OUT, exist_ok=True)
    path = f"{OUT}/{rec['ticket']}.json"
    prev = {}
    if os.path.exists(path):
        prev = json.load(open(path, encoding="utf-8"))
    old = {c["n"] for c in prev.get("comments", [])}
    rec["new_count"] = len([c for c in rec["comments"] if c["n"] not in old]) if prev else 0
    rec["summary"] = prev.get("summary", {"text": None, "upto": 0})   # stage 2 owns this
    tmp = path + ".tmp"
    json.dump(rec, open(tmp, "w", encoding="utf-8"), indent=2, ensure_ascii=False)
    os.replace(tmp, path)
    return rec


def scrape_ticket(s, tid):
    rec = parse_ticket(fetch_html(s, tid), tid)
    return save_ticket(rec) if rec else None