// Usage (PowerShell):
//   $env:MCP_SECRET = "<same value as in Vercel>"
//   node scripts/mcp-invite.mjs "Friend Name" viewer      (or: admin)
// Prints the access code ONCE plus the SQL that stores only its hash.
import { hashCode, newInviteCode } from '../api/_lib/crypto.js';

const [name, role = 'viewer'] = process.argv.slice(2);
if (!name || !['viewer', 'admin'].includes(role)) {
  console.error('Usage: node scripts/mcp-invite.mjs "Person Name" [viewer|admin]');
  process.exit(1);
}
const code = newInviteCode();
const safe = name.replace(/'/g, "''");
console.log(`\nAccess code (give it to ${name} privately; it cannot be recovered later):\n\n  ${code}\n`);
console.log('Run this in the Supabase SQL Editor:\n');
console.log(`insert into public.mcp_users (name, role, code_hash) values ('${safe}', '${role}', '${hashCode(code)}');\n`);
