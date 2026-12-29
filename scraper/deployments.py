"""Finds "going live / went live" changes in the saved Trac comments. No new scraping needed.

How it works: a ticket handed to a deployer opens a request; the deployer handing it back closes it.
Wording only raises or lowers confidence; the hand-offs are the backbone.
"""
import glob, json, os, re
from datetime import datetime, timedelta, timezone

LIVE_DAYS = 90        # how far back changes are reported
SLOW_HOURS = 24       # a request waiting longer than this is flagged
SEEN_FILE = "data/deployments_seen.json"

DEFAULTS = {
    "deployers": ["swapan.paul", "s.pradeep"],      # hand-back from these normally means "uploaded"
    "secondary_deployers": ["ratan.jaiswal"],        # front-end dev who sometimes updates json / static pages
    "deployer_areas": {"s.pradeep": "search"},       # area label when no files are listed
}

_OWNER = re.compile(r"Owner\s*;\s*(?:changed from\s*;\s*([^;]*);\s*to|set to)\s*;\s*([^;]+)", re.I)
EXPLICIT = re.compile(r"please\s+upload|at\s+revision\s*:?\s*\d+", re.I)
REVISION = re.compile(r"at\s+revision\s*:?\s*(\d+)", re.I)
REASON = re.compile(r"reason\s*:\s*(.+)$", re.I | re.S)
GENERATE = re.compile(r"\bgenerat", re.I)
GEN_DONE = re.compile(r"\bgen[a-z]{0,4}rat\w*", re.I)           # generated, genrated, generating...
CONFIRM = re.compile(r"\b(?:updated|uploaded|upload|done|added|live|deployed|completed|released|published|pushed|fixed)\b|gen[a-z]{0,4}rat|changes?\s+(?:are|is|have been)\s+done|results?\s+showing", re.I)
STRONG = re.compile(r"\b(?:uploaded|deployed|published|released|pushed|live)\b|gen[a-z]{0,4}rat", re.I)
DEV = re.compile(r"dev\.123greetings\.com|\bdev\s+(?:page|site|server)\b|\bstaging\b", re.I)
PROBLEM = re.compile(r"\bbroken\b|\bnot\s+(?:showing|working|visible|loading|displaying|reflecting|updated)\b|\bstill\s+(?:not|showing|returning|old|same|broken)\b|\b[45]0\d\b|\berror\b|\bissue\b|\bwrong\b|\bincorrect\b|\bmissing\b|\brevert|\broll\s*back\b|doesn'?t\s+work|didn'?t\s+work|\bfailed\b", re.I)
STATIC_HINT = re.compile(r"\bjson\b|\bstatic\b|info\.123greetings|press release|\bterms\b|\bprivacy\b|\bfaq\b|about us", re.I)
PATH = re.compile(r"[\w.\-:]+(?:\\[\w.\-]+)+")
FILE = re.compile(r"\b[\w\-]+(?:\.[\w\-]+)*\.(?:html|tpl|pl|pm|cgi|js|css|json|jpg|jpeg|png|gif|svg|webp|ico|txt|xml)\b", re.I)
IMG = {"jpg", "jpeg", "png", "gif", "svg", "webp", "ico"}


def load_config():
    cfg = {k: (list(v) if isinstance(v, list) else dict(v)) for k, v in DEFAULTS.items()}
    if os.path.exists("people.json"):
        d = json.load(open("people.json", encoding="utf-8"))
        for k in DEFAULTS:
            if k in d:
                cfg[k] = d[k]
    return cfg


def owner_change(c):
    m = _OWNER.search(c.get("fields") or "")
    return (((m.group(1) or "").strip() or None), m.group(2).strip()) if m else (None, None)


def short_path(p):
    parts = [s for s in re.split(r"[\\/]+", p) if s]
    return "/".join(parts[-2:]) if len(parts) > 1 else (parts[0] if parts else p)


def extract_files(text):
    """Only the file name and its last folder are kept; drive letters and branch roots never leave this machine."""
    found, seen = [], set()
    for m in PATH.findall(text):
        s = short_path(m)
        if s.lower() not in seen:
            seen.add(s.lower()); found.append(s)
    covered = " ".join(found).lower()
    for m in FILE.findall(text):
        if m.lower() not in covered and m.lower() not in seen:
            seen.add(m.lower()); found.append(m)
    return found


def kinds_of(files, area):
    kinds = []
    for f in files:
        ext = f.rsplit(".", 1)[-1].lower() if "." in f else ""
        k = "image" if ext in IMG else "template" if ext in ("html", "tpl") else "script" if ext in ("pl", "pm", "cgi", "js") else "style" if ext == "css" else "data" if ext in ("json", "xml", "txt") else "file"
        if k not in kinds:
            kinds.append(k)
    if not kinds and area:
        kinds.append(area)
    return ",".join(kinds) or "unspecified"


def _iso(t):
    return t.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ") if t else None


def detect(rec, cfg, now=None):
    now = now or datetime.now(timezone.utc)
    primary, secondary, areas = set(cfg["deployers"]), set(cfg["secondary_deployers"]), cfg["deployer_areas"]
    cs = [c for c in rec["comments"] if c.get("time")]
    cs.sort(key=lambda c: datetime.fromisoformat(c["time"]))
    hints = f"{rec.get('title', '')} {rec.get('description', '')}"
    out, open_req = [], None
    last_primary_close = -99

    def finish(req, c, i, outcome):
        text = (c.get("text") or "").strip()
        words, strong, dev = bool(CONFIRM.search(text)), bool(STRONG.search(text)), bool(DEV.search(text))
        flags = list(req["flags"])
        if outcome == "taken_back":
            status, conf = "unclear", "low"; flags.append("taken_back")
        elif outcome == "passed_on":
            status, conf = "passed_on", "low"; flags.append("passed_on")
        elif dev and not strong:
            status, conf = "not_live", "low"; flags.append("dev_link")
        elif req["explicit"] and words:
            status, conf = "live", "high"
        elif req["explicit"] or words:
            status, conf = "live", "medium"
        else:
            status, conf = "unclear", "low"
        if req["generation"] and status == "live" and not GEN_DONE.search(text):
            flags.append("generation_unconfirmed")
        t0, t1 = datetime.fromisoformat(req["requested"]), datetime.fromisoformat(c["time"])
        lead = int((t1 - t0).total_seconds() // 60)
        if lead > SLOW_HOURS * 60:
            flags.append("slow")
        req.update(status=status, confidence=conf, live=_iso(t1) if status in ("live", "unclear") else None,
                   confirm_comment=c["n"], lead_minutes=lead, confirm_text=text[:120], flags=flags, close_idx=i)
        out.append(req)

    for i, c in enumerate(cs):
        frm, to = owner_change(c)
        author, text = c.get("author") or "", (c.get("text") or "").strip()

        if open_req and frm == open_req["deployer"]:
            outcome = "passed_on" if to in primary else ("done" if author == open_req["deployer"] else "taken_back")
            finish(open_req, c, i, outcome)
            if outcome == "done":
                last_primary_close = i
            open_req = None

        if to in primary and not open_req:
            explicit = bool(EXPLICIT.search(text))
            files = extract_files(text)
            r = REASON.search(text)
            open_req = {
                "ticket": rec["ticket"], "title": rec["title"], "request_comment": c["n"], "req_idx": i,
                "requested_by": author, "requested": c["time"], "deployer": to, "explicit": explicit,
                "revisions": REVISION.findall(text), "files": files,
                "reason": (r.group(1).strip()[:160] if r else ""), "generation": bool(GENERATE.search(text)),
                "kind": kinds_of(files, areas.get(to)), "flags": [] if explicit else ["no_request_text"],
            }
            continue

        # Front-end dev updating json / static pages directly (no hand-off to a deployer)
        if author in secondary and frm == author and not open_req and i - last_primary_close > 3 and not DEV.search(text):
            if STRONG.search(text) or (CONFIRM.search(text) and STATIC_HINT.search(hints)):
                out.append({
                    "ticket": rec["ticket"], "title": rec["title"], "request_comment": c["n"], "req_idx": i, "requested_by": author,
                    "requested": c["time"], "deployer": author, "explicit": False, "revisions": [], "files": [], "reason": "",
                    "generation": False, "kind": "static page / data", "flags": ["no_request_text", "front_end_update"],
                    "status": "unclear", "confidence": "low", "live": _iso(datetime.fromisoformat(c["time"])),
                    "confirm_comment": c["n"], "lead_minutes": 0, "confirm_text": text[:120], "close_idx": i,
                })

    if open_req:
        wait = (now - datetime.fromisoformat(open_req["requested"])).total_seconds() / 3600
        open_req.update(status="requested", confidence="medium" if open_req["explicit"] else "low", live=None,
                        confirm_comment=None, lead_minutes=None, confirm_text="", close_idx=None)
        if wait > SLOW_HOURS:
            open_req["flags"].append("slow")
        out.append(open_req)

    out.sort(key=lambda d: d["req_idx"])
    for k, d in enumerate(out):
        if k > 0:
            d["flags"].append("redeploy")
        # Did anyone report a problem after this one went live, before the next request?
        if d["close_idx"] is not None and d["status"] in ("live", "unclear"):
            end = out[k + 1]["req_idx"] if k + 1 < len(out) else len(cs) - 1
            for c in cs[d["close_idx"] + 1: end + 1]:
                if (c.get("author") or "") not in primary and PROBLEM.search(c.get("text") or ""):
                    d["flags"].append("problem_reported")
                    d["problem_note"] = f"comment {c['n']}: " + (c["text"] or "").strip()[:180]
                    if k + 1 < len(out):
                        out[k + 1]["flags"].append("fix")
                    break
        d.setdefault("problem_note", "")
        d["flags"] = list(dict.fromkeys(d["flags"]))
    return out


def to_row(d, first_seen):
    t = lambda iso: datetime.fromisoformat(iso.replace("Z", "+00:00")) if iso else None
    return {
        "ticket": d["ticket"], "title": d["title"], "status": d["status"], "confidence": d["confidence"], "kind": d["kind"],
        "requested_by": d["requested_by"], "requested_utc": _iso(t(d["requested"])), "deployer": d["deployer"],
        "live_utc": d["live"], "request_comment": d["request_comment"], "confirm_comment": d["confirm_comment"],
        "lead_minutes": d["lead_minutes"], "revisions": ", ".join(d["revisions"]), "files": "; ".join(d["files"]),
        "reason": d["reason"], "confirm_text": d["confirm_text"], "flags": ", ".join(d["flags"]),
        "problem_note": d["problem_note"], "first_seen_utc": first_seen,
    }


def build_deployments(ids=None, days=LIVE_DAYS):
    cfg = load_config()
    now = datetime.now(timezone.utc)
    cutoff = now - timedelta(days=days)
    seen = json.load(open(SEEN_FILE)) if os.path.exists(SEEN_FILE) else {}
    rows = []
    for path in glob.glob("data/comments/*.json"):
        rec = json.load(open(path, encoding="utf-8"))
        if ids is not None and rec["ticket"] not in ids:
            continue
        for d in detect(rec, cfg, now):
            if d["status"] != "requested" and datetime.fromisoformat(d["requested"]) < cutoff:
                continue
            key = f"{d['ticket']}:{d['request_comment']}:{d['status']}"
            seen.setdefault(key, now.strftime("%Y-%m-%dT%H:%M:%SZ"))   # when this dashboard first noticed it
            rows.append(to_row(d, seen[key]))
    os.makedirs("data", exist_ok=True)
    json.dump(seen, open(SEEN_FILE, "w"))
    rows.sort(key=lambda r: r["live_utc"] or r["requested_utc"], reverse=True)
    return rows
