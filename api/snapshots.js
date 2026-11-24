import { createHash, timingSafeEqual } from 'node:crypto';

const sha = (s) => createHash('sha256').update(String(s).trim()).digest();
const same = (pw, secret) => !!(pw && secret && timingSafeEqual(sha(pw), sha(secret)));

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, UPLOAD_PASSWORD, VIEW_PASSWORD } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !(UPLOAD_PASSWORD || VIEW_PASSWORD)) {
    return res.status(500).json({ error: 'Server is not configured' });
  }
  const { password, date } = req.body || {};
  if (!same(password, VIEW_PASSWORD) && !same(password, UPLOAD_PASSWORD)) {
    await new Promise((r) => setTimeout(r, 800));
    return res.status(401).json({ error: 'Wrong password' });
  }
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ error: 'Bad date' });

  const h = { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}` };
  const dl = await fetch(`${SUPABASE_URL}/rest/v1/upload_log?select=snapshot_date&order=snapshot_date.desc&limit=200`, { headers: h });
  if (!dl.ok) { console.error('dates failed', dl.status, await dl.text()); return res.status(502).json({ error: 'Database read failed' }); }
  const dates = [...new Set((await dl.json()).map((r) => r.snapshot_date))];
  const day = date || dates[0];
  if (!day) return res.status(200).json({ dates: [], rows: [] });

  const rr = await fetch(`${SUPABASE_URL}/rest/v1/ticket_snapshots?snapshot_date=eq.${day}&select=*&order=last_updated.desc.nullslast&limit=1000`, { headers: h });
  if (!rr.ok) { console.error('rows failed', rr.status, await rr.text()); return res.status(502).json({ error: 'Database read failed' }); }
  return res.status(200).json({ date: day, dates, rows: await rr.json() });
}