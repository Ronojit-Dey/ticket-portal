import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const b64u = (b) => Buffer.from(b).toString('base64url');
const unb64u = (s) => Buffer.from(s, 'base64url');

// One derived key per purpose, so a token made for one purpose can never be accepted for another.
function key(purpose) {
  const secret = process.env.MCP_SECRET;
  if (!secret || secret.length < 32) throw new Error('MCP_SECRET is missing or shorter than 32 characters');
  return createHmac('sha256', secret).update(`tp-key:${purpose}`).digest();
}

/** Signed token (HS256). typ is one of: client, code, access, refresh. */
export function sign(payload, typ, ttlSeconds) {
  const now = Math.floor(Date.now() / 1000);
  const body = { ...payload, typ, iat: now, ...(ttlSeconds ? { exp: now + ttlSeconds } : {}) };
  const head = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const data = `${head}.${b64u(JSON.stringify(body))}`;
  return `${data}.${b64u(createHmac('sha256', key(typ)).update(data).digest())}`;
}

export function verify(token, typ) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const [h, p, s] = parts;
    if (JSON.parse(unb64u(h).toString()).alg !== 'HS256') return null;
    const want = createHmac('sha256', key(typ)).update(`${h}.${p}`).digest();
    const got = unb64u(s);
    if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
    const body = JSON.parse(unb64u(p).toString());
    if (body.typ !== typ) return null;
    if (body.exp && body.exp < Date.now() / 1000) return null;
    return body;
  } catch {
    return null;
  }
}

/** Invite codes are stored only as keyed hashes, so a database leak cannot reveal or verify them. */
export const hashCode = (code) => createHmac('sha256', key('invite')).update(String(code).trim()).digest('hex');
export const newInviteCode = () => `tp_${randomBytes(24).toString('base64url')}`;
export const sha256b64u = (s) => createHash('sha256').update(s).digest('base64url');

export function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}
