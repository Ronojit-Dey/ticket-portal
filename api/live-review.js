import { createHash, timingSafeEqual } from 'node:crypto';

const sha = (s) => createHash('sha256').update(String(s).trim()).digest();
const DECISIONS = ['confirmed_live', 'not_live', 'problem', 'verified'];

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, UPLOAD_PASSWORD } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !UPLOAD_PASSWORD) {
    return res.status(500).json({ error: 'Server is not configured' });
  }
  const { name, password, ticket_number, request_comment, decision, note } = req.body || {};
  if (!password || !timingSafeEqual(sha(password), sha(UPLOAD_PASSWORD))) {
    await new Promise((r) => setTimeout(r, 800));
    return res.status(401).json({ error: 'Wrong password' });
  }
  const t = parseInt(ticket_number, 10);
  const c = parseInt(request_comment, 10);
  if (typeof name !== 'string' || name.trim().length < 2 || name.length > 50) {
    return res.status(400).json({ error: 'Name is required (2-50 characters)' });
  }
  if (!Number.isInteger(t) || !Number.isInteger(c)) return res.status(400).json({ error: 'Invalid ticket or comment number' });
  if (decision !== 'clear' && !DECISIONS.includes(decision)) return res.status(400).json({ error: 'Invalid decision' });

  const headers = { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json' };
  const base = `${SUPABASE_URL}/rest/v1/live_change_reviews`;
  const r =
    decision === 'clear'
      ? await fetch(`${base}?ticket_number=eq.${t}&request_comment=eq.${c}`, { method: 'DELETE', headers })
      : await fetch(`${base}?on_conflict=ticket_number,request_comment`, {
          method: 'POST',
          headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify({
            ticket_number: t,
            request_comment: c,
            decision,
            note: note ? String(note).slice(0, 500) : null,
            reviewed_by: name.trim(),
            reviewed_at: new Date().toISOString(),
          }),
        });
  if (!r.ok) {
    console.error('review write failed', r.status, await r.text());
    return res.status(502).json({ error: 'Database write failed' });
  }
  return res.status(200).json({ ok: true });
}
