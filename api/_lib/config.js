// Public address of this site. Set MCP_BASE_URL in Vercel so it never depends on request headers.
export const baseUrl = (req) =>
  (process.env.MCP_BASE_URL || `https://${req.headers['x-forwarded-host'] || req.headers.host}`).replace(/\/+$/, '');

const ALLOWED = (
  process.env.MCP_ALLOWED_REDIRECTS ||
  'https://claude.ai/api/mcp/auth_callback,https://claude.com/api/mcp/auth_callback'
)
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

/** Only Claude's own callback addresses (and loopback addresses for local tools) may receive sign-in codes. */
export function redirectAllowed(uri) {
  if (typeof uri !== 'string' || uri.length > 300) return false;
  if (ALLOWED.includes(uri)) return true;
  if (process.env.MCP_ALLOW_LOOPBACK === '0') return false;
  try {
    const u = new URL(uri);
    return u.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname) && !u.username && !u.password;
  } catch {
    return false;
  }
}
