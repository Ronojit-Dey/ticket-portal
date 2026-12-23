const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function sb(path, { method = 'GET', body, prefer } = {}) {
  const { SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env;
  if (!url || !key) throw new Error('Supabase is not configured');
  const res = await fetch(`${url}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      ...(prefer ? { Prefer: prefer } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return method === 'GET' ? res.json() : null;
}

const USER_COLS = 'select=id,name,role,token_version&limit=1';
export async function userByCodeHash(hash) {
  if (!/^[0-9a-f]{64}$/.test(hash)) return null;
  return (await sb(`mcp_users?code_hash=eq.${hash}&active=eq.true&${USER_COLS}`))[0] ?? null;
}
export async function userById(id) {
  if (!UUID.test(String(id))) return null;
  return (await sb(`mcp_users?id=eq.${id}&active=eq.true&${USER_COLS}`))[0] ?? null;
}
export const touchUser = (id) =>
  sb(`mcp_users?id=eq.${id}`, { method: 'PATCH', body: { last_seen: new Date().toISOString() }, prefer: 'return=minimal' });
export const audit = (entry) => sb('mcp_audit_log', { method: 'POST', body: entry, prefer: 'return=minimal' });
