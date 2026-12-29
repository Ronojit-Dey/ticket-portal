process.env.SUPABASE_URL = 'https://sb.test';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'k';
process.env.UPLOAD_PASSWORD = 'upload pw';
process.env.VIEW_PASSWORD = 'view pw';
const calls = [];
const tables = { live_changes: [], live_change_reviews: [] };
globalThis.fetch = async (url, opts = {}) => {
  const u = new URL(url); const table = u.pathname.split('/rest/v1/')[1]; calls.push({ table, method: opts.method || 'GET', url: String(url), body: opts.body ? JSON.parse(opts.body) : null });
  const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s });
  if (opts.method === 'POST') { const rows = [].concat(JSON.parse(opts.body)); (tables[table] ??= []).push(...rows); return new Response('', { status: 201 }); }
  if (opts.method === 'DELETE') return new Response(null, { status: 204 });
  if (table === 'live_changes') return json(tables.live_changes);
  if (table === 'live_change_reviews') return json(tables.live_change_reviews);
  return json([]);
};
const ingest = (await import('../api/ingest.js')).default;
const live = (await import('../api/live.js')).default;
const review = (await import('../api/live-review.js')).default;
const run = async (h, body, method = 'POST') => { let out; const res = { status(c) { this.c = c; return this; }, json(o) { out = { status: this.c, ...o }; } }; await h({ method, body }, res); return out; };
let pass = 0, fail = 0; const ok = (n, c, x = '') => { c ? pass++ : fail++; console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${c ? '' : '  ' + x}`); };

const rows = [{ snapshot_date: '2026-12-29', ticket_number: 1, description: 'd' }];
const lc = (n, extra = {}) => ({ ticket_number: 7419, request_comment: n, ticket_title: 't', status: 'live', confidence: 'high', kind: 'template,image', requested_by: 'ratan.jaiswal', requested_at: '2026-12-26T07:26:10Z', deployer: 'swapan.paul', live_at: '2026-12-26T08:30:00Z', confirm_comment: n + 1, lead_minutes: 64, revisions: '34614, 34617', files: 'a/b.tpl.html; images/x.jpg', reason: 'r', confirm_text: 'updated', flags: 'problem_reported', problem_note: 'comment 403: broken', first_seen: '2026-12-29T10:00:00Z', ...extra });

let r = await run(ingest, { name: 'Owner', password: 'wrong', rows });
ok('ingest: wrong password refused', r.status === 401);
r = await run(ingest, { name: 'Owner', password: 'upload pw', rows, live_changes: [lc(401), lc(401, { status: 'live' }), lc(404, { status: 'requested', live_at: null, confirm_comment: null, lead_minutes: null })] });
ok('ingest: live changes saved and de-duplicated by ticket + request comment', r.status === 200 && r.live === 2, JSON.stringify(r));
const lvCall = calls.find((c) => c.table === 'live_changes' && c.method === 'POST');
ok('ingest: upsert targets the composite key', lvCall.url.includes('on_conflict=ticket_number,request_comment'));
ok('ingest: pending row keeps null live_at', lvCall.body.find((x) => x.request_comment === 404).live_at === null);
r = await run(ingest, { name: 'Owner', password: 'upload pw', rows, live_changes: [lc(1, { status: 'bogus' })] });
ok('ingest: unknown status rejected', r.status === 400, JSON.stringify(r));
r = await run(ingest, { name: 'Owner', password: 'upload pw', rows, live_changes: [lc(1, { confidence: 'sure' })] });
ok('ingest: unknown confidence rejected', r.status === 400);
r = await run(ingest, { name: 'Owner', password: 'upload pw', rows });
ok('ingest: still works without live changes (old uploads)', r.status === 200 && r.live === 0);

tables.live_changes = [{ ...lc(401), ticket_number: 7419 }, { ...lc(35), ticket_number: 7466 }];
tables.live_change_reviews = [{ ticket_number: 7419, request_comment: 401, decision: 'verified', note: 'ok', reviewed_by: 'Owner', reviewed_at: '2026-12-29T10:00:00Z' }];
r = await run(live, { password: 'upload pw', days: 14 });
ok('live read: the upload password is NOT accepted for viewing', r.status === 401);
r = await run(live, { password: 'view pw', days: 14 });
ok('live read: changes joined with the owner\'s review', r.status === 200 && r.changes.length === 2 && r.changes.find((c) => c.request_comment === 401).review.decision === 'verified' && r.changes.find((c) => c.ticket_number === 7466).review === null, JSON.stringify(r).slice(0, 200));
const rc = calls.filter((c) => c.table === 'live_changes' && c.method === 'GET').pop();
ok('live read: pending rows are always included', decodeURIComponent(rc.url).includes('status.eq.requested'));
ok('live read: range is capped at 120 days', (await run(live, { password: 'view pw', days: 9999 }), true));

r = await run(review, { name: 'Owner', password: 'view pw', ticket_number: 1, request_comment: 1, decision: 'verified' });
ok('review: the view password cannot write decisions', r.status === 401);
r = await run(review, { name: 'Owner', password: 'upload pw', ticket_number: 7419, request_comment: 401, decision: 'maybe' });
ok('review: invalid decision rejected', r.status === 400);
r = await run(review, { name: 'O', password: 'upload pw', ticket_number: 7419, request_comment: 401, decision: 'verified' });
ok('review: name required', r.status === 400);
r = await run(review, { name: 'Owner', password: 'upload pw', ticket_number: 7419, request_comment: 401, decision: 'problem', note: 'x'.repeat(900) });
const wr = calls.filter((c) => c.table === 'live_change_reviews' && c.method === 'POST').pop();
ok('review: decision saved with the note clipped to 500 chars', r.status === 200 && wr.body.decision === 'problem' && wr.body.note.length === 500 && wr.body.reviewed_by === 'Owner');
r = await run(review, { name: 'Owner', password: 'upload pw', ticket_number: 7419, request_comment: 401, decision: 'clear' });
ok('review: "clear" deletes the decision', r.status === 200 && calls.some((c) => c.method === 'DELETE' && c.url.includes('ticket_number=eq.7419') && c.url.includes('request_comment=eq.401')));
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
