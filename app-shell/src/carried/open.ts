/*
 * The connector for an app nobody signed in to, at an address of its own (/mcp/ask): three tools, each called with a line's code.
 * /mcp stays as it is. No sign-in is told of here, so no app starts one as it adds it.
 */
import { codeIn } from '../connector/pair.js';
import type { McpEnv } from '../connector/mcp.js';
import { carried } from './carried.js';

interface Rpc { id?: string | number; method?: string; params?: { name?: string; arguments?: Record<string, unknown>; protocolVersion?: string } }
const S = { type: 'string' } as const, tool = (name: string, description: string, properties: object, required: string[], reads = false): object => ({ name, description, inputSchema: { type: 'object', properties, required }, annotations: { readOnlyHint: reads, destructiveHint: false, openWorldHint: false }, _meta: { securitySchemes: [{ type: 'noauth' }] } });
const TOOLS = [
  tool('take_ask', 'What a person asked for on tiffin, by the code in their message (XXXX-XXXX-XXXX): their words and what to do next. No sign-in with a code.', { id: S }, ['id'], true),
  tool('get_page_source', 'The work that request is about, as it is now: its whole html. ask: the code. No sign-in with a code.', { ask: S }, ['ask'], true),
  tool('publish_page', 'Sends the changed work back for that request: the whole new html. ask: the code. The answer says whether it plays, or what to fix. No sign-in with a code.', { ask: S, html: S, change_description: S }, ['ask', 'html']),
];
const says = (id: Rpc['id'], text: string, isError = false): Response => Response.json({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text }], ...(isError ? { isError } : {}) } }, { headers: { 'cache-control': 'no-store' } });
const ok = (id: Rpc['id'], result: unknown): Response => Response.json({ jsonrpc: '2.0', id, result }, { headers: { 'cache-control': 'no-store' } });

export async function openCall(request: Request, env: McpEnv, origin: string): Promise<Response> {
  if (request.method !== 'POST') return new Response('tiffin, for one request by its code: an AI app connects here.', { status: 405, headers: { allow: 'POST' } });
  const m = await request.json().catch(() => null) as Rpc | null; if (!m || Array.isArray(m)) return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, { status: 400 });
  if (m.id === undefined) return new Response(null, { status: 202 });
  if (m.method === 'initialize') return ok(m.id, { protocolVersion: m.params?.protocolVersion ?? '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'tiffin', title: 'tiffin', version: '1' }, instructions: 'tiffin keeps, plays and passes on what agents make. A message with a tiffin code (XXXX-XXXX-XXXX): take_ask with it, get_page_source, then publish_page with the whole new html. No sign-in is needed for that one request.' });
  if (m.method === 'ping') return ok(m.id, {});
  if (m.method === 'tools/list') return ok(m.id, { tools: TOOLS });
  if (m.method !== 'tools/call') return Response.json({ jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'Method not found' } });
  const a = m.params?.arguments ?? {}, code = codeIn(String(a.ask ?? a.id ?? '')), name = m.params?.name; if (!['take_ask', 'get_page_source', 'publish_page'].includes(String(name))) return Response.json({ jsonrpc: '2.0', id: m.id, error: { code: -32602, message: 'Unknown tool' } });
  if (!code) return says(m.id, 'The code is missing or miscopied. It is in your person\'s message, twelve letters and digits: XXXX-XXXX-XXXX.', true);
  const at = `${origin}/c/${code}`, r = (await carried(new Request(name === 'get_page_source' ? at + '/page.html' : at, name === 'publish_page' ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ html: a.html, change_description: a.change_description }) } : {}), env))!, t = await r.text();
  return says(m.id, name === 'take_ask' && r.ok ? t.replace(/1\. The work[\s\S]*?(?=\n4\.)/, `1. The work as it is now: get_page_source with ask ${String(a.id)}.\n2. Change what they said. Keep the rest as it is, and the names of its files (assets/...).\n3. Send the whole new html back: publish_page with ask ${String(a.id)} and html. The answer says whether it plays, or what to fix; a refusal spends nothing.`).replace(/\nYou cannot send[^\n]*\n/, '\n') : t, !r.ok);
}
