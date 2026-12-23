import { hashCode, safeEqual, sha256b64u, sign, verify } from './_lib/crypto.js';
import { baseUrl, redirectAllowed } from './_lib/config.js';
import { audit, touchUser, userByCodeHash, userById } from './_lib/db.js';

const ACCESS_TTL = 3600; // 1 hour
const REFRESH_TTL = 30 * 24 * 3600; // 30 days
const CODE_TTL = 120; // 2 minutes

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const send = (res, status, body, headers = {}) => {
  res.statusCode = status;
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.end(body);
};
const json = (res, status, obj, extra = {}) =>
  send(res, status, JSON.stringify(obj), { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extra });
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization' };
const params = (req) => {
  const raw = typeof req.body === 'string' ? Object.fromEntries(new URLSearchParams(req.body)) : req.body && typeof req.body === 'object' ? req.body : {};
  const q = req.query && Object.keys(req.query).length ? req.query : Object.fromEntries(new URL(req.url, 'http://x').searchParams);
  const out = {};
  for (const [k, v] of Object.entries({ ...q, ...raw })) out[k] = Array.isArray(v) ? String(v[0]) : typeof v === 'string' ? v : v == null ? '' : String(v);
  return out;
};
const ip = (req) => String(req.headers['x-forwarded-for'] || '').split(',')[0].trim().slice(0, 45);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- metadata ---------- */
const asMetadata = (base) => ({
  issuer: base,
  authorization_endpoint: `${base}/authorize`,
  token_endpoint: `${base}/token`,
  registration_endpoint: `${base}/register`,
  response_types_supported: ['code'],
  grant_types_supported: ['authorization_code', 'refresh_token'],
  code_challenge_methods_supported: ['S256'],
  token_endpoint_auth_methods_supported: ['none'],
  scopes_supported: ['tickets'],
});
const resourceMetadata = (base) => ({
  resource: `${base}/api/mcp`,
  authorization_servers: [base],
  bearer_methods_supported: ['header'],
  scopes_supported: ['tickets'],
});

/* ---------- dynamic client registration ---------- */
function register(req, res) {
  const b = req.body && typeof req.body === 'object' ? req.body : {};
  const uris = Array.isArray(b.redirect_uris) ? b.redirect_uris : [];
  if (!uris.length || uris.length > 5 || !uris.every(redirectAllowed)) {
    return json(res, 400, { error: 'invalid_redirect_uri', error_description: 'Redirect address is not allowed' }, CORS);
  }
  const name = String(b.client_name || 'MCP client').slice(0, 80);
  const client_id = sign({ ru: uris, name }, 'client', 365 * 24 * 3600);
  return json(res, 201, {
    client_id, client_name: name, redirect_uris: uris,
    grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none',
  }, CORS);
}

/* ---------- authorize: the sign-in page ---------- */
function checkAuthRequest(p) {
  const client = verify(p.client_id, 'client');
  if (!client) return { error: 'Unknown application. Remove the connector in Claude and add it again.' };
  if (!client.ru.includes(p.redirect_uri) || !redirectAllowed(p.redirect_uri)) return { error: 'This redirect address is not allowed.' };
  if (p.response_type !== 'code') return { error: 'Unsupported response type.' };
  if (p.code_challenge_method !== 'S256' || !/^[A-Za-z0-9_-]{43}$/.test(p.code_challenge || '')) return { error: 'A PKCE S256 challenge is required.' };
  return { client };
}

const PAGE_HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy':
    "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'self' https://claude.ai https://claude.com http://localhost:* http://127.0.0.1:*",
};

function page(p, clientName, error) {
  const hidden = ['client_id', 'redirect_uri', 'response_type', 'code_challenge', 'code_challenge_method', 'state']
    .map((k) => `<input type="hidden" name="${k}" value="${esc(p[k])}">`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Connect to Ticket Portal</title><style>
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#e5ebe6;font:15px/1.5 system-ui,sans-serif;color:#101311}
main{background:#fff;border-radius:28px;padding:32px;width:min(92vw,400px);box-shadow:0 12px 32px rgba(16,19,17,.08)}
h1{font-size:20px;margin:0 0 8px}p{color:#667068;margin:0 0 16px}
input[type=password]{width:100%;box-sizing:border-box;padding:12px 16px;border:1px solid #e2e8e3;border-radius:999px;font:inherit}
button{margin-top:16px;width:100%;padding:12px;border:0;border-radius:999px;background:#101311;color:#fff;font:inherit;font-weight:600;cursor:pointer}
.err{color:#c2410c;margin:12px 0 0}</style></head><body><main>
<h1>Connect to Ticket Portal</h1>
<p><strong>${esc(clientName)}</strong> is asking for read access to ticket data. Enter the access code you were given.</p>
<form method="post" action="/authorize">${hidden}
<input type="password" name="access_code" autocomplete="off" autofocus required placeholder="Access code">
${error ? `<p class="err" role="alert">${esc(error)}</p>` : ''}
<button type="submit">Allow access</button></form></main></body></html>`;
}

async function authorize(req, res) {
  const p = params(req);
  const check = checkAuthRequest(p);
  if (check.error) return send(res, 400, page({}, 'Ticket Portal', check.error).replace(/<form[\s\S]*<\/form>/, ''), PAGE_HEADERS);
  if (req.method !== 'POST') return send(res, 200, page(p, check.client.name), PAGE_HEADERS);

  const user = p.access_code ? await userByCodeHash(hashCode(p.access_code)) : null;
  if (!user) {
    await sleep(800);
    audit({ tool: 'oauth_authorize', ok: false, note: `failed sign-in from ${ip(req) || 'unknown'}` }).catch(() => {});
    return send(res, 401, page(p, check.client.name, 'That access code is not valid.'), PAGE_HEADERS);
  }
  const code = sign({ uid: user.id, ver: user.token_version, cid: p.client_id, ru: p.redirect_uri, cc: p.code_challenge }, 'code', CODE_TTL);
  const target = new URL(p.redirect_uri);
  target.searchParams.set('code', code);
  if (p.state) target.searchParams.set('state', p.state);
  audit({ user_id: user.id, user_name: user.name, tool: 'oauth_authorize', ok: true, note: `sign-in from ${ip(req) || 'unknown'}` }).catch(() => {});
  return send(res, 302, '', { Location: target.toString(), 'Cache-Control': 'no-store' });
}

/* ---------- token ---------- */
async function issue(req, res, user, ver, clientId) {
  if (!user || user.token_version !== ver) return json(res, 400, { error: 'invalid_grant', error_description: 'Access was revoked or expired' }, CORS);
  const base = baseUrl(req);
  touchUser(user.id).catch(() => {});
  return json(res, 200, {
    access_token: sign({ sub: user.id, ver, aud: `${base}/api/mcp` }, 'access', ACCESS_TTL),
    token_type: 'Bearer',
    expires_in: ACCESS_TTL,
    refresh_token: sign({ sub: user.id, ver, cid: clientId }, 'refresh', REFRESH_TTL),
    scope: 'tickets',
  }, CORS);
}

async function token(req, res) {
  const p = params(req);
  const bad = (error, error_description) => json(res, 400, { error, error_description }, CORS);
  if (!verify(p.client_id, 'client')) return json(res, 401, { error: 'invalid_client' }, CORS);

  if (p.grant_type === 'authorization_code') {
    const c = verify(p.code, 'code');
    if (!c || c.cid !== p.client_id || c.ru !== p.redirect_uri) return bad('invalid_grant', 'Code is invalid or expired');
    if (!p.code_verifier || !safeEqual(sha256b64u(p.code_verifier), c.cc)) return bad('invalid_grant', 'PKCE verification failed');
    return issue(req, res, await userById(c.uid), c.ver, p.client_id);
  }
  if (p.grant_type === 'refresh_token') {
    const r = verify(p.refresh_token, 'refresh');
    if (!r || r.cid !== p.client_id) return bad('invalid_grant', 'Refresh token is invalid or expired');
    return issue(req, res, await userById(r.sub), r.ver, p.client_id);
  }
  return bad('unsupported_grant_type', 'Use authorization_code or refresh_token');
}

export default async function handler(req, res) {
  try {
    const route = String(req.query?.route || new URL(req.url, 'http://x').searchParams.get('route') || '');
    const base = baseUrl(req);
    if (req.method === 'OPTIONS') return send(res, 204, '', { ...CORS, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' });
    if (req.method === 'GET' && route === 'as-metadata') return json(res, 200, asMetadata(base), { ...CORS, 'Cache-Control': 'public, max-age=300' });
    if (req.method === 'GET' && route === 'resource-metadata') return json(res, 200, resourceMetadata(base), { ...CORS, 'Cache-Control': 'public, max-age=300' });
    if (req.method === 'POST' && route === 'register') return register(req, res);
    if (route === 'authorize' && (req.method === 'GET' || req.method === 'POST')) return await authorize(req, res);
    if (req.method === 'POST' && route === 'token') return await token(req, res);
    return json(res, 404, { error: 'not_found' });
  } catch (e) {
    console.error('oauth error', e);
    return json(res, 500, { error: 'server_error' });
  }
}
