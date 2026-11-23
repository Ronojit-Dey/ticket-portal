import { createHash, timingSafeEqual } from 'node:crypto';

const sha = (s) => createHash('sha256').update(String(s)).digest();
const clip = (v, n) => (v == null || v === '' ? null : String(v).slice(0, n));
const isoDate = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
const isoTs = (v) => { const d = new Date(v); return isNaN(d) ? null : d.toISOString(); };

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, UPLOAD_PASSWORD } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !UPLOAD_PASSWORD) {
    return res.status(500).json({ error: 'Server is not configured' });
  }

  const { name, password, rows, source_file } = req.body || {};
  if (!password || !timingSafeEqual(sha(password), sha(UPLOAD_PASSWORD))) {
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

  const headers = {
    apikey: SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
    'Content-Type': 'application/json',
  };

  const up = await fetch(`${SUPABASE_URL}/rest/v1/ticket_snapshots?on_conflict=snapshot_date,ticket_number`, {
    method: 'POST',
    headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(clean),
  });
  if (!up.ok) {
    console.error('Supabase upsert failed', up.status, await up.text());
    return res.status(502).json({ error: 'Database write failed' });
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

  return res.status(200).json({ ok: true, saved: clean.length });
}