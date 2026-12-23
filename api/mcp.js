import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { baseUrl } from './_lib/config.js';
import { verify } from './_lib/crypto.js';
import { userById } from './_lib/db.js';
import { buildServer } from './_lib/tools.js';

export default async function handler(req, res) {
  const base = baseUrl(req);
  const reject = (status, error) => {
    res.statusCode = status;
    if (status === 401) {
      res.setHeader('WWW-Authenticate', `Bearer resource_metadata="${base}/.well-known/oauth-protected-resource"${error ? `, error="${error}"` : ''}`);
    }
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: status === 401 ? 'unauthorized' : 'method_not_allowed' }));
  };

  try {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      return reject(405);
    }
    const m = /^Bearer (.+)$/i.exec(req.headers.authorization || '');
    const claims = m ? verify(m[1], 'access') : null;
    if (!claims || claims.aud !== `${base}/api/mcp`) return reject(401, m ? 'invalid_token' : '');

    // Checked on every request, so deactivating a person or bumping token_version cuts access immediately.
    const user = await userById(claims.sub);
    if (!user || user.token_version !== claims.ver) return reject(401, 'invalid_token');

    const server = buildServer(user);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on('close', () => {
      transport.close();
      server.close();
    });
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (e) {
    console.error('mcp error', e);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ jsonrpc: '2.0', error: { code: -32603, message: 'Internal error' }, id: null }));
    }
  }
}
