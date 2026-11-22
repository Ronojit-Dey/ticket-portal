import glob, json, os, random, sys, time, requests
from datetime import datetime, timedelta, timezone
from dotenv import load_dotenv

load_dotenv()
CFG = {"first_run_days": 7, "first_run_max_comments": 15, "chunk_chars": 12000,
       "comment_chars": 1500, "max_calls": 25, "pause_seconds": 6,
       "providers": ["gemini", "deepseek", "openrouter"], "models": {}}
if os.path.exists("config.json"):
    CFG.update(json.load(open("config.json")).get("summarizer", {}))

URLS = {"openrouter": "https://openrouter.ai/api/v1/chat/completions",
        "deepseek": "https://api.deepseek.com/chat/completions"}
PROMPT = """You summarize a software ticket's progress for a manager.
Rules: plain text, 2-4 sentences, no markdown. State what was done, the current status, and any blocker or next step. Never include passwords, keys, IP addresses or server paths; omit them if present.
Ticket: {title}
Original request: {desc}
Previous summary: {prev}
New activity:
{chunk}
Write the updated summary."""
CALLS = 0

BAD = {}   # model -> failures this run; 2 strikes and it is skipped

def models_for(name):
    m = CFG["models"].get(name) or []
    if isinstance(m, str):
        m = [m]
    return [x for x in m if x and not x.startswith("<")]


def call(name, prompt, model, key):
    if name == "gemini":
        r = requests.post(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                          headers={"x-goog-api-key": key},
                          json={"contents": [{"parts": [{"text": prompt}]}]}, timeout=45)
        r.raise_for_status()
        return r.json()["candidates"][0]["content"]["parts"][0]["text"]
    r = requests.post(URLS[name], headers={"Authorization": f"Bearer {key}"},
                      json={"model": model, "messages": [{"role": "user", "content": prompt}]}, timeout=45)
    r.raise_for_status()
    return r.json()["choices"][0]["message"]["content"]


def ask(prompt):
    global CALLS
    CALLS += 1
    for round_no in range(2):
        tried = False
        for name in CFG["providers"]:
            key = os.getenv(f"{name.upper()}_API_KEY")
            if not key:
                continue
            for model in models_for(name):
                if BAD.get(model, 0) >= 2:
                    continue
                tried = True
                try:
                    text = call(name, prompt, model, key)
                    if text and text.strip():
                        BAD[model] = 0
                        print(f"   answered by {name}/{model}")
                        return text.strip()
                    print(f"   {name}/{model}: empty reply")
                    BAD[model] = BAD.get(model, 0) + 1
                except requests.HTTPError as e:
                    code = e.response.status_code
                    print(f"   {name}/{model}: HTTP {code} {e.response.text[:100]!r}")
                    if code in (401, 403):
                        for m in models_for(name):
                            BAD[m] = 99
                        break
                    BAD[model] = 99 if code == 404 else BAD.get(model, 0) + 1
                except Exception as e:
                    print(f"   {name}/{model}: {type(e).__name__}")
                    BAD[model] = BAD.get(model, 0) + 1
        if not tried:
            break
        if round_no == 0:
            time.sleep(10)
    return None


def line(c):
    t = (c["text"] or "")[:CFG["comment_chars"]]
    f = f" ({c['fields'][:200]})" if c.get("fields") else ""
    return f"[{(c['time'] or '')[:10]}] {c['author']}: {t}{f}"


def chunks(comments):
    out, cur, size = [], [], 0
    for c in comments:
        l = line(c)
        if cur and size + len(l) > CFG["chunk_chars"]:
            out.append(cur)
            cur, size = [], 0
        cur.append((c["n"], l))
        size += len(l)
    if cur:
        out.append(cur)
    return out


def save(path, rec):
    tmp = path + ".tmp"
    json.dump(rec, open(tmp, "w", encoding="utf-8"), indent=2, ensure_ascii=False)
    os.replace(tmp, path)


def main():
    dry = "--dry" in sys.argv
    if not dry:
        ready = [f"{n}({len(models_for(n))} models)" for n in CFG["providers"]
                 if os.getenv(f"{n.upper()}_API_KEY") and models_for(n)]
        if not ready:
            print("No usable provider. Add API keys to .env and model names to config.json (py list_models.py).")
            sys.exit(1)
        print("Providers ready:", ", ".join(ready))

    recs = [(p, json.load(open(p, encoding="utf-8"))) for p in glob.glob("data/comments/*.json")]
    recs.sort(key=lambda x: x[1]["last_modified"] or "", reverse=True)
    cutoff = (datetime.now(timezone.utc) - timedelta(days=CFG["first_run_days"])).isoformat()
    done = pending = 0

    for path, r in recs:
        cs, s = r["comments"], r["summary"]
        if not cs:
            continue
        maxn = max(c["n"] for c in cs)
        if s["text"] and s["upto"] >= maxn:
            continue
        if s["upto"] == 0:
            todo = [c for c in cs if c["time"] and c["time"] >= cutoff][-CFG["first_run_max_comments"]:] or cs[-3:]
        else:
            todo = [c for c in cs if c["n"] > s["upto"]]

        ok = True
        for ch in chunks(todo):
            if CALLS >= CFG["max_calls"] and not dry:
                ok = False
                break
            prompt = PROMPT.format(title=r["title"], desc=r["description"][:800],
                                   prev=s["text"] or "None yet", chunk="\n".join(l for _, l in ch))
            if dry:
                print(prompt)
                return
            print(f"#{r['ticket']} asking AI ({len(ch)} comments)...")
            text = ask(prompt)
            if not text:
                ok = False
                break
            s["text"], s["upto"] = text, ch[-1][0]
            s["updated"] = datetime.now(timezone.utc).isoformat()
            save(path, r)
            time.sleep(CFG["pause_seconds"])
        print(f"#{r['ticket']} {'summarized' if ok else 'PENDING'} (upto {s['upto']}/{maxn})")
        done, pending = done + ok, pending + (not ok)
    print(f"\nDone. summarized={done} pending={pending} calls={CALLS}")


main()