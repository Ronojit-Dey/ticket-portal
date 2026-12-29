import sys, json
sys.path.insert(0, "scraper")
from datetime import datetime, timezone
from deployments import detect, DEFAULTS

CFG = {k: (list(v) if isinstance(v, list) else dict(v)) for k, v in DEFAULTS.items()}
NOW = datetime(2026, 12, 29, 12, 0, tzinfo=timezone.utc)

def ch(n, ts, author, text="", frm=None, to=None, extra=""):
    f = f"Owner ; changed from ; {frm} ; to ; {to}" if frm else ""
    if extra: f = (f + " ; " if f else "") + extra
    return {"n": n, "time": ts, "author": author, "text": text, "fields": f}

def rec(t, title, comments, desc=""):
    return {"ticket": t, "title": title, "description": desc, "comments": comments}

def one(d, **kw):
    assert len(d) == 1, f"expected 1 deployment, got {len(d)}: {[(x['request_comment'], x['status']) for x in d]}"
    return d[0]

results = []
def check(name, cond, extra=""):
    results.append(cond); print(("PASS" if cond else "FAIL"), name, "" if cond else extra)

# 1) GA removal: request by Partha with path list + revision + reason; Swapan says "updated"
d = detect(rec(7466, "Remove old GA code", [
    ch(35, "2026-12-28T12:32:15+00:00", "partha.sarkar", "@Swapan, Please upload: Commit F:\\branch\\generation\\cgi-bin\\mobile_generation\\templates\\common.ga.tpl.html At revision: 34637 Reason: removal of old GA code.", "partha.sarkar", "swapan.paul"),
    ch(36, "2026-12-28T12:38:02+00:00", "swapan.paul", "updated", "swapan.paul", "ranajit.dey"),
]), CFG, NOW)
x = one(d)
check("7466 is live, high confidence", x["status"] == "live" and x["confidence"] == "high", x)
check("7466 revision, reason and short file", x["revisions"] == ["34637"] and x["reason"].startswith("removal of old GA code") and x["files"] == ["templates/common.ga.tpl.html"], x["files"])
check("7466 drive letter and branch root never appear", "F:" not in " ".join(x["files"]) and "branch" not in " ".join(x["files"]))
check("7466 lead time is 5 minutes", x["lead_minutes"] == 5, x["lead_minutes"])

# 2) Category pages: generation requested and confirmed
d = detect(rec(7469, "twitter card", [
    ch(5, "2026-12-21T10:04:00+00:00", "partha.sarkar", "@Swapan, Please upload and generate category, sub category page gen in both desktop and mobile generation: Commit F:\\branch\\generation\\cgi-bin\\generation_new\\sub_category_page_gen.pl F:\\branch\\generation\\cgi-bin\\mobile_generation\\templates\\mobile.cat.v3.tpl.html At revision: 34596 Reason: Integration of twitter:card.", "partha.sarkar", "swapan.paul"),
    ch(6, "2026-12-21T10:16:28+00:00", "swapan.paul", "updated and generated", "swapan.paul", "ranajit.dey"),
]), CFG, NOW)
x = one(d)
check("7469 live, generation confirmed, no warning", x["status"] == "live" and "generation_unconfirmed" not in x["flags"], x["flags"])
check("7469 kinds: script and template", x["kind"] == "script,template", x["kind"])

# 3) Generation requested but only 'updated' -> warning
d = detect(rec(1, "t", [
    ch(1, "2026-12-21T10:04:00+00:00", "partha.sarkar", "Please upload and generate At revision: 1 templates\\a.tpl.html", "partha.sarkar", "swapan.paul"),
    ch(2, "2026-12-21T10:10:00+00:00", "swapan.paul", "updated", "swapan.paul", "ranajit.dey"),
]), CFG, NOW)
check("generation requested but not confirmed is flagged", "generation_unconfirmed" in one(d)["flags"])

# 4) Terms pages: Ratan requests, Swapan uploads and hands back to Ratan, Ratan then says 'updated as required' to owner
d = detect(rec(7460, "Terms update", [
    ch(28, "2026-12-21T13:51:04+00:00", "ratan.jaiswal", "@swapan da, please upload 123G_html_templates\\terms_of_use.html 123G_html_templates\\mobile_web\\new_interface\\terms.html At revision: 34601 Reason: Terms updated", "ratan.jaiswal", "swapan.paul"),
    ch(29, "2026-12-21T13:55:45+00:00", "swapan.paul", "uploaded", "swapan.paul", "ratan.jaiswal"),
    ch(30, "2026-12-21T13:56:48+00:00", "ratan.jaiswal", "@ranajit, updated as required", "ratan.jaiswal", "ranajit.dey"),
]), CFG, NOW)
x = one(d)
check("7460 one deployment; Ratan's follow-up 'updated as required' is not counted as another", x["status"] == "live" and x["confidence"] == "high" and x["request_comment"] == 28, [(y["request_comment"], y["status"]) for y in d])
check("7460 uses requester Ratan with 2 short files", x["requested_by"] == "ratan.jaiswal" and len(x["files"]) == 2, x["files"])

# 5) Image ticket 7419 (the example with a broken image)
d = detect(rec(7419, "Mobile home banner", [
    ch(398, "2026-12-23T07:26:07+00:00", "ranajit.dey", "For the New year Event In the Mobile site homepage. Please Implement this banner", extra="Attachment ; New-year-cta.jpg ; added"),
    ch(399, "2026-12-23T07:27:54+00:00", "ranajit.dey", "", "ranajit.dey", "ratan.jaiswal"),
    ch(400, "2026-12-23T10:44:48+00:00", "ratan.jaiswal", "@ranajit, required change is done, please check. https://dev.123greetings.com/html_templates/mobile_web/mobile_home.html", "ratan.jaiswal", "ranajit.dey"),
    ch(401, "2026-12-26T07:26:10+00:00", "ratan.jaiswal", "@swapan da, Please upload and generate mobile HP: generation\\cgi-bin\\mobile_generation\\templates\\a1_event_spcl_blk.tpl.html At revision: 34614 Please upload 123g_csource\\images\\assets\\images\\New-year-cta.jpg At revision: 34617 Reason: New Year CTA in mobile website.", "ratan.jaiswal", "swapan.paul"),
    ch(402, "2026-12-26T08:30:00+00:00", "swapan.paul", "updated and genrated", "swapan.paul", "ranajit.dey"),
    ch(403, "2026-12-26T08:50:58+00:00", "ranajit.dey", "The image is showing as broken image in the live site. the image url is returning 404 https://c.123g.us/images/assets/images/New-year-cta.jpg please look into this"),
    ch(404, "2026-12-26T08:51:58+00:00", "ranajit.dey", "", "ranajit.dey", "swapan.paul"),
    ch(405, "2026-12-26T08:53:23+00:00", "swapan.paul", "uploaded", "swapan.paul", "ranajit.dey"),
]), CFG, NOW)
check("7419: Ratan's dev-page hand-back is not a deployment, so exactly 2 deployments", len(d) == 2, [(y["request_comment"], y["status"]) for y in d])
a, b = d[0], d[1]
check("7419 #1: live, high, revisions 34614+34617, kinds template+image", a["status"] == "live" and a["confidence"] == "high" and a["revisions"] == ["34614", "34617"] and a["kind"] == "template,image", (a["status"], a["revisions"], a["kind"]))
check("7419 #1: typo 'genrated' still counts as generated", "generation_unconfirmed" not in a["flags"], a["flags"])
check("7419 #1: problem reported (broken image / 404) with evidence comment 403", "problem_reported" in a["flags"] and a["problem_note"].startswith("comment 403"), a["problem_note"])
check("7419 #2: implicit fix request after the problem, live, medium", b["request_comment"] == 404 and b["status"] == "live" and b["confidence"] == "medium" and "fix" in b["flags"] and "redeploy" in b["flags"] and "no_request_text" in b["flags"], (b["status"], b["confidence"], b["flags"]))
check("7419 images: short names only", "images/New-year-cta.jpg" in a["files"], a["files"])

# 6) Search synonyms: routed by Sajal (not a deployer) to pradeep
d = detect(rec(7451, "Hanukkah synonyms", [
    ch(37, "2026-12-03T09:20:20+00:00", "ranajit.dey", "Additional synonyms to add for the Hanukkah event"),
    ch(38, "2026-12-03T09:20:42+00:00", "ranajit.dey", "", "ranajit.dey", "sajal_basu"),
    ch(39, "2026-12-03T09:26:29+00:00", "sajal_basu", "", "sajal_basu", "s.pradeep"),
    ch(40, "2026-12-03T10:16:52+00:00", "s.pradeep", "@Ranajit: new synonyms added & results showing now, check.", "s.pradeep", "ranajit.dey"),
]), CFG, NOW)
x = one(d)
check("7451 live via s.pradeep, kind search, medium", x["status"] == "live" and x["deployer"] == "s.pradeep" and x["kind"] == "search" and x["confidence"] == "medium", x)
check("7451 Sajal is recorded as requester, not as deployer", x["requested_by"] == "sajal_basu")

# 7) Ratan alone saying 'updated' on a press-release page ticket: low confidence, needs a human
d = detect(rec(7344, "Press release page", [
    ch(41, "2026-11-26T06:13:18+00:00", "ranajit.dey", "", "ranajit.dey", "ratan.jaiswal"),
    ch(42, "2026-11-26T14:36:10+00:00", "ratan.jaiswal", "@ranajit, updated.", "ratan.jaiswal", "ranajit.dey"),
], desc="Please update the page for info.123greetings.com"), CFG, NOW)
x = one(d)
check("7344 front-end static update is low confidence (needs your check)", x["status"] == "unclear" and x["confidence"] == "low" and "front_end_update" in x["flags"], x)
d = detect(rec(9, "Some dev work", [
    ch(1, "2026-11-26T06:13:18+00:00", "ranajit.dey", "", "ranajit.dey", "ratan.jaiswal"),
    ch(2, "2026-11-26T14:36:10+00:00", "ratan.jaiswal", "@ranajit, updated.", "ratan.jaiswal", "ranajit.dey"),
], desc="Change the button colour"), CFG, NOW)
check("plain front-end 'updated' with no static hint is ignored", d == [], d)

# 8) Pending request (going live) and slow flag
d = detect(rec(5, "Pending", [ch(1, "2026-12-27T08:00:00+00:00", "partha.sarkar", "Please upload x\\y\\a.tpl.html At revision: 5", "partha.sarkar", "swapan.paul")]), CFG, NOW)
x = one(d)
check("an open request is 'requested' (going live) and flagged slow after 24h", x["status"] == "requested" and "slow" in x["flags"], x)

# 9) Handed to deployer and passed on / taken back
d = detect(rec(6, "Pass", [
    ch(1, "2026-12-27T08:00:00+00:00", "ranajit.dey", "", "ranajit.dey", "swapan.paul"),
    ch(2, "2026-12-27T09:00:00+00:00", "swapan.paul", "not my area", "swapan.paul", "s.pradeep"),
    ch(3, "2026-12-27T10:00:00+00:00", "s.pradeep", "done, added", "s.pradeep", "ranajit.dey"),
]), CFG, NOW)
check("passed on to another deployer, then completed", [x["status"] for x in d] == ["passed_on", "live"], [(x["status"]) for x in d])

# 10) Dev-link confirmation without upload words is not live
d = detect(rec(8, "Dev", [
    ch(1, "2026-12-27T08:00:00+00:00", "ranajit.dey", "check dev page", "ranajit.dey", "swapan.paul"),
    ch(2, "2026-12-27T09:00:00+00:00", "swapan.paul", "see https://dev.123greetings.com/x.html", "swapan.paul", "ranajit.dey"),
]), CFG, NOW)
check("a dev-page link is never labelled live", one(d)["status"] == "not_live")

print(f"\n{sum(results)} passed, {len(results) - sum(results)} failed")
sys.exit(0 if all(results) else 1)
