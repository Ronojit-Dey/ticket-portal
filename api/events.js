import { createHash, timingSafeEqual } from 'node:crypto';

const sha = (s) => createHash('sha256').update(String(s).trim()).digest();
const same = (pw, secret) => !!(pw && secret && timingSafeEqual(sha(pw), sha(secret)));
const isDay = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const istStart = (d) => new Date(`${d}T00:00:00+05:30`);

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, VIEW_PASSWORD } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !VIEW_PASSWORD) {
    return res.status(500).json({ error: 'Server is not configured' });
  }

  const { password, from, to } = req.body || {};
  if (!same(password, VIEW_PASSWORD)) {
    await new Promise((r) => setTimeout(r, 800));
    return res.status(401).json({ error: 'Wrong password' });
  }
  if (!isDay(from) || !isDay(to)) return res.status(400).json({ error: 'from and to must be YYYY-MM-DD' });
  const a = istStart(from);
  const b = istStart(to);
  if (isNaN(a) || isNaN(b) || b <= a || b - a > 31 * 864e5) {
    return res.status(400).json({ error: 'Choose a range of 1 to 31 days' });
  }

  const h = { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}` };
  const range = `(event_time.gte.${a.toISOString()},event_time.lt.${b.toISOString()})`;
  const [er, lr] = await Promise.all([
    fetch(`${SUPABASE_URL}/rest/v1/ticket_events?and=${range}&select=*&order=event_time.asc&limit=1000`, { headers: h }),
    fetch(`${SUPABASE_URL}/rest/v1/ticket_events?select=event_time&order=event_time.desc&limit=1`, { headers: h }),
  ]);
  if (!er.ok || !lr.ok) {
    console.error('events read failed', er.status, lr.status, await er.text());
    return res.status(502).json({ error: 'Database read failed' });
  }
  const events = await er.json();
  const latest = (await lr.json())[0]?.event_time ?? null;
  return res.status(200).json({ events, latest });
}
