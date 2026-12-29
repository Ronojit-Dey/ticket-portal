import glob, json, os
from datetime import datetime, timedelta, timezone
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from events import build_events
from deployments import build_deployments

IST = timezone(timedelta(hours=5, minutes=30))
WINDOW_HOURS = 24
HEADERS = ["Date", "Description", "Ticket number", "Status of today",
           "Last Updated", "Last assigned", "Progress", "Ticket status"]
WIDTHS = [12, 45, 14, 16, 18, 18, 80, 14]
EV_HEADERS = ["Event time (UTC)", "Event time (IST)", "Ticket number", "Comment no",
              "Ticket title", "Person", "Username", "Event type", "Detail"]
EV_WIDTHS = [22, 18, 14, 12, 45, 20, 18, 14, 90]
LIVE_HEADERS = ["Ticket number", "Request comment", "Ticket title", "Status", "Confidence", "Kind", "Requested by",
                "Requested (UTC)", "Requested (IST)", "Deployer", "Reported live (UTC)", "Reported live (IST)",
                "Confirm comment", "Lead time (min)", "Revisions", "Files", "Reason", "Confirm text", "Flags",
                "Problem note", "First seen (UTC)"]
LIVE_WIDTHS = [12, 12, 40, 12, 12, 18, 18, 22, 18, 16, 22, 18, 12, 12, 18, 50, 40, 30, 36, 50, 22]


def to_ist(iso):
    return datetime.fromisoformat(iso).astimezone(IST).replace(tzinfo=None) if iso else None


def ist_text(utc_iso):
    if not utc_iso:
        return ""
    return datetime.fromisoformat(utc_iso.replace("Z", "+00:00")).astimezone(IST).strftime("%Y-%m-%d %H:%M")


def current_ids():
    if os.path.exists("data/current_ids.json"):
        return set(json.load(open("data/current_ids.json")))
    return None


def load(ids):
    recs = [json.load(open(p, encoding="utf-8")) for p in glob.glob("data/comments/*.json")]
    return [r for r in recs if ids is None or r["ticket"] in ids]


def style(ws, widths, wrap_cols):
    fill = PatternFill("solid", fgColor="0B1730")
    for c in ws[1]:
        c.font = Font(bold=True, color="FFFFFF")
        c.fill = fill
    for i, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = w
    for row in ws.iter_rows(min_row=2):
        for i, cell in enumerate(row):
            cell.alignment = Alignment(wrap_text=i in wrap_cols, vertical="top")
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = ws.dimensions


def main():
    ids = current_ids()
    now = datetime.now(timezone.utc)
    today = now.astimezone(IST).replace(tzinfo=None, hour=0, minute=0, second=0, microsecond=0)
    cutoff = now - timedelta(hours=WINDOW_HOURS)
    recs = sorted(load(ids), key=lambda r: r["last_modified"] or "", reverse=True)

    wb = Workbook()
    ws = wb.active
    ws.title = "Report"          # the dashboard reads this first sheet as the ticket list
    ws.append(HEADERS)
    new = pending = 0
    for r in recs:
        fresh = bool(r["last_modified"]) and datetime.fromisoformat(r["last_modified"]) >= cutoff
        text = r["summary"]["text"]
        maxn = max((c["n"] for c in r["comments"]), default=0)
        if not text:
            pending += 1
            text = "Summary pending" if r["comments"] else "No comments yet. " + r["description"][:200]
        elif r["summary"]["upto"] < maxn:
            pending += 1
            last = next((c for c in reversed(r["comments"]) if c["text"]), None)
            text += (f" [Update pending. Latest: {last['author']}: {last['text'][:200]}]"
                     if last else " [Update pending]")
        new += fresh
        ws.append([today, r["title"], r["ticket"], "New Update" if fresh else "No new Update",
                   to_ist(r["last_modified"]), r["owner"], text, r["status"]])
    style(ws, WIDTHS, {1, 6})
    for row in ws.iter_rows(min_row=2):
        row[0].number_format = "dd-mm-yyyy"
        row[4].number_format = "dd-mm-yyyy hh:mm"

    events = build_events(ids)
    wa = wb.create_sheet("Activity")
    wa.append(EV_HEADERS)
    for e in events:
        ist = datetime.fromisoformat(e["time_utc"].replace("Z", "+00:00")).astimezone(IST)
        wa.append([e["time_utc"], ist.strftime("%Y-%m-%d %H:%M"), e["ticket"], e["comment_no"],
                   e["title"], e["person"], e["username"], e["kind"], e["detail"]])
    style(wa, EV_WIDTHS, {4, 8})

    live = build_deployments(ids)
    wl = wb.create_sheet("Live changes")
    wl.append(LIVE_HEADERS)
    for d in live:
        wl.append([d["ticket"], d["request_comment"], d["title"], d["status"], d["confidence"], d["kind"], d["requested_by"],
                   d["requested_utc"], ist_text(d["requested_utc"]), d["deployer"], d["live_utc"] or "", ist_text(d["live_utc"]),
                   d["confirm_comment"] if d["confirm_comment"] is not None else "",
                   d["lead_minutes"] if d["lead_minutes"] is not None else "", d["revisions"], d["files"], d["reason"],
                   d["confirm_text"], d["flags"], d["problem_note"], d["first_seen_utc"]])
    style(wl, LIVE_WIDTHS, {2, 15, 16, 17, 18, 19})

    os.makedirs("data/reports", exist_ok=True)
    out = f"data/reports/Daily_Ticket_Report_{today:%Y-%m-%d}.xlsx"
    wb.save(out)
    people = len({e["username"] for e in events})
    going = sum(d["status"] == "requested" for d in live)
    check = sum(d["status"] == "unclear" for d in live)
    probs = sum("problem_reported" in d["flags"] for d in live)
    print(f"Saved {out} | tickets={len(recs)} new_updates={new} summary_pending={pending} | events={len(events)} people={people}"
          f" | live_changes={len(live)} going_live={going} needs_check={check} problems={probs}")


main()
