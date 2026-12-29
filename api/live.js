import { createHash, timingSafeEqual } from 'node:crypto';

const sha = (s) => createHash('sha256').update(String(s).trim()).digest();
const same = (pw, secret) => !!(pw && secret && timingSafeEqual(sha(pw), sha(secret)));

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, VIEW_PASSWORD } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !VIEW_PASSWORD) {
    return res.status(500).json({ error: 'Server is not configured' });
  }
  const { password, days } = req.body || {};
  if (!same(password, VIEW_PASSWORD)) {
    await new Promise((r) => setTimeout(r, 800));
    return res.status(401).json({ error: 'Wrong password' });
  }
  const span = Math.min(Math.max(parseInt(days, 10) || 30, 1), 120);
  const since = new Date(Date.now() - span * 864e5).toISOString();

  const h = { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}` };
  const lr = await fetch(
    `${SUPABASE_URL}/rest/v1/live_changes?or=(requested_at.gte.${since},live_at.gte.${since},status.eq.requested)&select=*&order=requested_at.desc&limit=1000`,
    { headers: h },
  );
  if (!lr.ok) {
    console.error('live read failed', lr.status, await lr.text());
    return res.status(502).json({ error: 'Database read failed' });
  }
  const changes = await lr.json();

  let reviews = [];
  const tickets = [...new Set(changes.map((c) => c.ticket_number))];
  if (tickets.length) {
    const rr = await fetch(`${SUPABASE_URL}/rest/v1/live_change_reviews?ticket_number=in.(${tickets.join(',')})&select=*&limit=2000`, { headers: h });
    if (!rr.ok) {
      console.error('reviews read failed', rr.status, await rr.text());
      return res.status(502).json({ error: 'Database read failed' });
    }
    reviews = await rr.json();
  }
  const byKey = new Map(reviews.map((r) => [`${r.ticket_number}:${r.request_comment}`, r]));
  return res.status(200).json({
    changes: changes.map((c) => ({ ...c, review: byKey.get(`${c.ticket_number}:${c.request_comment}`) ?? null })),
  });
}
