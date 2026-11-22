import os, sys, time
from dotenv import load_dotenv
from discover import discover_ticket_ids
from scraper import login, scrape_ticket, fetch_html
import json

load_dotenv()
user, pwd = os.getenv("PORTAL_USERNAME"), os.getenv("PORTAL_PASSWORD")

if len(sys.argv) == 3 and sys.argv[1] == "--dump":      # py run_scrape.py --dump 7410
    os.makedirs("data/debug", exist_ok=True)
    open(f"data/debug/{sys.argv[2]}.html", "w", encoding="utf-8").write(fetch_html(login(user, pwd), sys.argv[2]))
    print("saved data/debug/%s.html" % sys.argv[2]); sys.exit()

ids = discover_ticket_ids(user, pwd)
s = login(user, pwd)
failed, no_time = [], 0
for i, t in enumerate(ids, 1):
    try:
        rec = scrape_ticket(s, t)
    except Exception as e:
        rec = None
        print(f"[{i}/{len(ids)}] #{t} ERROR: {e}")
    if not rec:
        failed.append(t); continue
    no_time += sum(1 for c in rec["comments"] if not c["time"])
    print(f"[{i}/{len(ids)}] #{t} {rec['status']} | {len(rec['comments'])} comments (+{rec['new_count']} new) | last {rec['last_modified']}")
    time.sleep(0.3)

print(f"\nDone. ok={len(ids) - len(failed)} failed={failed} comments_without_timestamp={no_time}")



json.dump([t for t in ids if t not in failed], open("data/current_ids.json", "w"))