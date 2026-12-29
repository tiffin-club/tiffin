import { mcp } from '../src/connector/mcp.js';
import { bucket } from './bucket.js';
import { d1 } from './d1.js';

const sha = async (t: string): Promise<string> => Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))).toString('hex');

export interface Tool { name: string; description: string; inputSchema: { properties: Record<string, Field>; required?: string[] } }
export interface Field { type?: string; description?: string; enum?: string[]; minimum?: number; maximum?: number; maxItems?: number; properties?: Record<string, Field>; required?: string[] }

/** What an agent is told as it connects, asked of the connector itself: its instructions, and each tool that is listed. */
export async function told(): Promise<{ instructions: string; tools: Map<string, Tool> }> {
  const { db, raw } = d1(), r2 = bucket(), origin = 'https://staging.tiffin.club', token = 't'.repeat(32);
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at, family, audience) VALUES (?, 'access', 'p1', 'c_1', ?, 'f_1', ?)").run(await sha(token), Date.now() + 3_600_000, origin);
  const ask = async (method: string): Promise<unknown> => {
    const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method, params: {} });
    const request = new Request(origin + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body });
    return ((await (await mcp(request, { DB: db, R2: r2, APP_ORIGIN: origin, CSIDE: {} } as never)).json()) as { result: unknown }).result;
  };
  const { instructions } = await ask('initialize') as { instructions: string };
  const { tools } = await ask('tools/list') as { tools: Tool[] };
  return { instructions, tools: new Map(tools.map((t) => [t.name, t])) };
}
