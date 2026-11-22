import csv, io, json, os, requests
from datetime import date, timedelta

BASE = "https://123greetings.repositoryhosting.com/trac/123greetings_website"
DEFAULTS = {"active_days": 14, "closed_days": 7, "min_ticket_id": 0, "exclude": []}

def load_config(path="config.json"):
    cfg = dict(DEFAULTS)
    if os.path.exists(path):
        cfg.update(json.load(open(path)))
    return cfg

def _query(s, q):
    r = s.get(f"{BASE}/query?{q}&col=id&max=0&format=csv", timeout=30)
    if r.status_code != 200:
        print("query failed:", r.status_code, r.text[:300])
        r.raise_for_status()
    rows = list(csv.reader(io.StringIO(r.text)))[1:]
    return {int(x[0]) for x in rows if x and x[0].isdigit()}

def discover_ticket_ids(user, pwd):
    cfg = load_config()
    s = requests.Session()
    s.auth = (user, pwd)
    s.headers["User-Agent"] = "Mozilla/5.0"
    s.get(f"{BASE}/login", timeout=30).raise_for_status()

    since_open = (date.today() - timedelta(days=cfg["active_days"])).isoformat()
    since_closed = (date.today() - timedelta(days=cfg["closed_days"])).isoformat()
    active = _query(s, f"status=!closed&changetime={since_open}..")
    closed = _query(s, f"status=closed&changetime={since_closed}..")

    pinned = set()
    if os.path.exists("data/ticket_list.txt"):
        pinned = {int(x) for x in open("data/ticket_list.txt").read().split() if x.isdigit()}

    auto = {i for i in (active | closed) if i >= cfg["min_ticket_id"]}
    exclude = set(cfg["exclude"])
    final = sorted((auto | pinned) - exclude, reverse=True)

    print(f"recently active: {len(active)} | closed recently: {len(closed)} | "
          f"pinned: {len(pinned)} | excluded: {len(exclude)} | final: {len(final)}")
    return final