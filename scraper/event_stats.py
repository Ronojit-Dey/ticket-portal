import json
from collections import Counter
from events import build_events

ids = set(json.load(open("data/current_ids.json")))
all_ev = build_events(ids, keep_workflow=True)
kept = build_events(ids)
print("all events:", len(all_ev), "| after dropping silent workflow events:", len(kept))
print("by type:", Counter(e["kind"] for e in all_ev).most_common())
print("by person:", Counter(e["person"] for e in all_ev).most_common())
print("busiest tickets:", Counter(e["ticket"] for e in all_ev).most_common(6))
print("events per day (last 14):", sorted(Counter(e["time_utc"][:10] for e in all_ev).items())[-14:])