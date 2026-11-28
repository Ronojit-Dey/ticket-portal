import glob, json, os
from datetime import datetime, timedelta, timezone
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

IST = timezone(timedelta(hours=5, minutes=30))
WINDOW_HOURS = 24
HEADERS = ["Date", "Description", "Ticket number", "Status of today",
           "Last Updated", "Last assigned", "Progress", "Ticket status"]
WIDTHS = [12, 45, 14, 16, 18, 18, 80, 14]


def to_ist(iso):
    return datetime.fromisoformat(iso).astimezone(IST).replace(tzinfo=None) if iso else None


def load():
    ids = None
    if os.path.exists("data/current_ids.json"):
        ids = set(json.load(open("data/current_ids.json")))
    recs = [json.load(open(p, encoding="utf-8")) for p in glob.glob("data/comments/*.json")]
    return [r for r in recs if ids is None or r["ticket"] in ids]


def main():
    now = datetime.now(timezone.utc)
    today = now.astimezone(IST).replace(tzinfo=None, hour=0, minute=0, second=0, microsecond=0)
    cutoff = now - timedelta(hours=WINDOW_HOURS)
    recs = sorted(load(), key=lambda r: r["last_modified"] or "", reverse=True)

    wb = Workbook()
    ws = wb.active
    ws.title = "Report"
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
        ws.append([today, r["title"], r["ticket"],
                   "New Update" if fresh else "No new Update",
                   to_ist(r["last_modified"]), r["owner"], text, r["status"]])

    head_fill = PatternFill("solid", fgColor="0B1730")
    for c in ws[1]:
        c.font = Font(bold=True, color="FFFFFF")
        c.fill = head_fill
    for i, w in enumerate(WIDTHS, 1):
        ws.column_dimensions[get_column_letter(i)].width = w
    for row in ws.iter_rows(min_row=2):
        row[0].number_format = "dd-mm-yyyy"
        row[4].number_format = "dd-mm-yyyy hh:mm"
        for idx in (1, 6):
            row[idx].alignment = Alignment(wrap_text=True, vertical="top")
        for idx in (0, 2, 3, 4, 5, 7):
            row[idx].alignment = Alignment(vertical="top")
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = ws.dimensions

    os.makedirs("data/reports", exist_ok=True)
    out = f"data/reports/Daily_Ticket_Report_{today:%Y-%m-%d}.xlsx"
    wb.save(out)
    print(f"Saved {out} | tickets={len(recs)} new_updates={new} summary_pending={pending}")


main()