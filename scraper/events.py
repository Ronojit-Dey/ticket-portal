import glob, json, os, re
from datetime import datetime, timedelta, timezone

EVENTS_DAYS = 45          # how far back activity is collected
KNOWN_FILE = "data/known_users.json"

_OWNER = re.compile(r"Owner\s*;\s*(?:changed from\s*;\s*([^;]*);\s*to|set to)\s*;\s*([^;]+)", re.I)
_STATUS = re.compile(r"Status\s*;\s*(?:changed from\s*;\s*[^;]*;\s*to|set to)\s*;\s*([^;]+)", re.I)


def load_people():
    """people.json is optional. names = display-name overrides, ignore = usernames to hide."""
    if os.path.exists("people.json"):
        d = json.load(open("people.json", encoding="utf-8"))
        return d.get("names", {}), set(d.get("ignore", []))
    return {}, set()


def pretty(username):
    s = re.sub(r"[._\-]+", " ", username).strip()
    return s.title() if s else username


def classify(c, name_of):
    f = c.get("fields") or ""
    text = (c.get("text") or "").strip()
    st, ow = _STATUS.search(f), _OWNER.search(f)
    status = st.group(1).strip().lower() if st else ""
    if status == "closed":
        kind, detail = "closed", "Closed the ticket"
    elif status == "reopened":
        kind, detail = "reopened", "Reopened the ticket"
    elif ow:
        kind, detail = "reassigned", f"Reassigned to {name_of(ow.group(2).strip())}"
    elif status:
        kind, detail = "status", f"Status set to {status}"
    elif text:
        kind, detail = "comment", ""
    else:
        kind, detail = "update", f[:120]
    if text:
        detail = (detail + ": " if detail else "") + text[:160]
    return kind, detail[:240]


def note_new_people(events):
    seen = {e["username"] for e in events} - {"unknown"}
    known = set(json.load(open(KNOWN_FILE))) if os.path.exists(KNOWN_FILE) else set()
    new = sorted(seen - known)
    if new:
        print(f"NEW PEOPLE DETECTED ({len(new)}): " + ", ".join(new))
        print("  Added automatically. Set a display name in people.json if the generated name looks wrong.")
        os.makedirs("data", exist_ok=True)
        json.dump(sorted(known | seen), open(KNOWN_FILE, "w"))
    return new


def build_events(ids=None, days=EVENTS_DAYS, keep_workflow=False):
    names, ignore = load_people()
    name_of = lambda u: names.get(u) or pretty(u)
    cutoff = datetime.now(timezone.utc) - timedelta(days=days)
    out = {}
    for path in glob.glob("data/comments/*.json"):
        r = json.load(open(path, encoding="utf-8"))
        if ids is not None and r["ticket"] not in ids:
            continue
        for c in r["comments"]:
            if not c.get("time"):
                continue
            t = datetime.fromisoformat(c["time"])
            actor = c.get("author") or "unknown"
            if t < cutoff or actor in ignore:
                continue
            kind, detail = classify(c, name_of)
            # Drop silent workflow noise: reassign/status/field edits that carry no comment text
            if not keep_workflow and kind in ("reassigned", "status", "update") and not (c.get("text") or "").strip():
                continue
            out[(r["ticket"], c["n"])] = {
                "time_utc": t.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                "ticket": r["ticket"], "comment_no": c["n"], "title": r["title"],
                "person": name_of(actor), "username": actor, "kind": kind, "detail": detail,
            }
    events = sorted(out.values(), key=lambda e: e["time_utc"], reverse=True)
    note_new_people(events)
    return events
