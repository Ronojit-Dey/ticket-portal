import { createHash, timingSafeEqual } from 'node:crypto';

const sha = (s) => createHash('sha256').update(String(s)).digest();
const clip = (v, n) => (v == null || v === '' ? null : String(v).slice(0, n));
const isoDate = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
const isoTs = (v) => { const d = new Date(v); return isNaN(d) ? null : d.toISOString(); };
const STATUSES = ['requested', 'live', 'unclear', 'not_live', 'passed_on'];
const LEVELS = ['high', 'medium', 'low'];

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, UPLOAD_PASSWORD } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !UPLOAD_PASSWORD) {
    return res.status(500).json({ error: 'Server is not configured' });
  }

  const { name, password, rows, events, live_changes, source_file } = req.body || {};
  if (!password || !timingSafeEqual(sha(String(password).trim()), sha(String(UPLOAD_PASSWORD).trim()))) {
    await new Promise((r) => setTimeout(r, 800));
    return res.status(401).json({ error: 'Wrong password' });
  }
  if (typeof name !== 'string' || name.trim().length < 2 || name.length > 50) {
    return res.status(400).json({ error: 'Name is required (2-50 characters)' });
  }
  if (!Array.isArray(rows) || rows.length === 0 || rows.length > 500) {
    return res.status(400).json({ error: 'rows must contain 1-500 items' });
  }

  const clean = [];
  for (const r of rows) {
    const n = parseInt(r.ticket_number, 10);
    const d = isoDate(r.snapshot_date);
    if (!Number.isInteger(n) || !d) {
      return res.status(400).json({ error: `Invalid row: ticket ${r.ticket_number}, date ${r.snapshot_date}` });
    }
    clean.push({
      snapshot_date: d,
      ticket_number: n,
      description: clip(r.description, 500),
      status_today: clip(r.status_today, 40),
      last_updated: r.last_updated ? isoTs(r.last_updated) : null,
      last_assigned: clip(r.last_assigned, 80),
      progress: clip(r.progress, 4000),
      ticket_status: clip(r.ticket_status, 20),
      uploaded_by: name.trim(),
    });
  }

  // Optional activity events (one row per ticket comment or change)
  const evMap = new Map();
  if (events !== undefined) {
    if (!Array.isArray(events) || events.length > 3000) {
      return res.status(400).json({ error: 'events must be a list of at most 3000 items' });
    }
    for (const e of events) {
      const t = parseInt(e.ticket_number, 10);
      const c = parseInt(e.comment_no, 10);
      const ts = e.event_time ? isoTs(e.event_time) : null;
      if (!Number.isInteger(t) || !Number.isInteger(c) || !ts || !e.actor) {
        return res.status(400).json({ error: `Invalid event: ticket ${e.ticket_number}, comment ${e.comment_no}` });
      }
      evMap.set(`${t}:${c}`, {
        ticket_number: t,
        comment_no: c,
        event_time: ts,
        actor: clip(e.actor, 80),
        actor_name: clip(e.actor_name || e.actor, 80),
        event_type: clip(e.event_type, 20) || 'comment',
        ticket_title: clip(e.ticket_title, 500),
        detail: clip(e.detail, 700),
        uploaded_by: name.trim(),
      });
    }
  }
  const evs = [...evMap.values()];

  // Optional live changes (detected by the scraper; your own decisions live in a separate table)
  const lvMap = new Map();
  if (live_changes !== undefined) {
    if (!Array.isArray(live_changes) || live_changes.length > 2000) {
      return res.status(400).json({ error: 'live_changes must be a list of at most 2000 items' });
    }
    for (const l of live_changes) {
      const t = parseInt(l.ticket_number, 10);
      const c = parseInt(l.request_comment, 10);
      if (!Number.isInteger(t) || !Number.isInteger(c) || !STATUSES.includes(l.status) || !LEVELS.includes(l.confidence)) {
        return res.status(400).json({ error: `Invalid live change: ticket ${l.ticket_number}, comment ${l.request_comment}` });
      }
      const lead = parseInt(l.lead_minutes, 10);
      lvMap.set(`${t}:${c}`, {
        ticket_number: t,
        request_comment: c,
        ticket_title: clip(l.ticket_title, 500),
        status: l.status,
        confidence: l.confidence,
        kind: clip(l.kind, 80),
        requested_by: clip(l.requested_by, 80),
        requested_at: l.requested_at ? isoTs(l.requested_at) : null,
        deployer: clip(l.deployer, 80),
        live_at: l.live_at ? isoTs(l.live_at) : null,
        confirm_comment: Number.isInteger(parseInt(l.confirm_comment, 10)) ? parseInt(l.confirm_comment, 10) : null,
        lead_minutes: Number.isInteger(lead) ? lead : null,
        revisions: clip(l.revisions, 200),
        files: clip(l.files, 1500),
        reason: clip(l.reason, 300),
        confirm_text: clip(l.confirm_text, 200),
        flags: clip(l.flags, 200),
        problem_note: clip(l.problem_note, 400),
        first_seen: l.first_seen ? isoTs(l.first_seen) : null,
        uploaded_by: name.trim(),
      });
    }
  }
  const lvs = [...lvMap.values()];

  const headers = {
    apikey: SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
    'Content-Type': 'application/json',
  };
  const upsert = (table, conflict, body) =>
    fetch(`${SUPABASE_URL}/rest/v1/${table}?on_conflict=${conflict}`, {
      method: 'POST',
      headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(body),
    });

  const up = await upsert('ticket_snapshots', 'snapshot_date,ticket_number', clean);
  if (!up.ok) {
    console.error('Supabase upsert failed', up.status, await up.text());
    return res.status(502).json({ error: 'Database write failed' });
  }

  for (let i = 0; i < evs.length; i += 500) {
    const ev = await upsert('ticket_events', 'ticket_number,comment_no', evs.slice(i, i + 500));
    if (!ev.ok) {
      console.error('Supabase events upsert failed', ev.status, await ev.text());
      return res.status(502).json({ error: 'Tickets saved, but saving activity failed' });
    }
  }

  for (let i = 0; i < lvs.length; i += 500) {
    const lv = await upsert('live_changes', 'ticket_number,request_comment', lvs.slice(i, i + 500));
    if (!lv.ok) {
      console.error('Supabase live_changes upsert failed', lv.status, await lv.text());
      return res.status(502).json({ error: 'Tickets saved, but saving live changes failed' });
    }
  }

  await fetch(`${SUPABASE_URL}/rest/v1/upload_log`, {
    method: 'POST',
    headers: { ...headers, Prefer: 'return=minimal' },
    body: JSON.stringify({
      uploaded_by: name.trim(),
      snapshot_date: clean[0].snapshot_date,
      row_count: clean.length,
      source_file: clip(source_file, 200),
    }),
  });

  return res.status(200).json({ ok: true, saved: clean.length, events: evs.length, live: lvs.length });
}
