import { storeUrl, type Fetch } from '../store/read.js';
import { makeTiffin, publishTiffin, spendMake, type StoreEnv } from '../store/routes.js';
import { bearer } from './oauth.js';

/*
 * tiffin's MCP server (Streamable HTTP, answered as plain JSON): an AI app the person connected makes tiffins from
 * stores' addresses and sees the ones they made. Two tools, no more than the consent screen promised.
 */
export interface McpEnv extends StoreEnv { DB?: D1Database; APP_ORIGIN?: string }

const VERSION = '2025-06-18';
const TOOLS = [
  {
    name: 'make_tiffin',
    description: 'Make a tiffin from a brand\'s own online store. Give the store\'s address; tiffin reads its products, prices, photos and logo from the store itself and publishes a cover in motion, then a page per product, each built to be bought from. Ask the person which product should lead and how many product pages (one to six) before calling; without them the best product leads three pages. Making it again refreshes it. Returns the tiffin\'s name, the products that could lead, and where to open it.',
    inputSchema: { type: 'object', properties: {
      url: { type: 'string', description: 'The store\'s address, such as https://m.yarn-a.com/' },
      lead: { type: 'string', description: 'The product to lead with, by its name as the store gives it' },
      pages: { type: 'integer', minimum: 1, maximum: 6, description: 'How many product pages after the cover, at most as many products as could lead' },
    }, required: ['url'], additionalProperties: false },
    annotations: { title: 'Make a tiffin from a store', readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  },
  {
    name: 'my_tiffins',
    description: 'List the tiffins this person made, newest first, with where to open them.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { title: 'My tiffins', readOnlyHint: true, openWorldHint: false },
  },
] as const;

/** What a failed make means, in words an app can pass on. */
const SAID: Record<string, string> = {
  BAD_URL: 'That is not a store address tiffin can read. Give an https address of the store itself.',
  STORE_UNREACHABLE: 'The store did not answer. Try again in a little while.',
  NO_PRODUCTS: 'No products were found on that store\'s pages. tiffin reads stores that describe their products (schema.org Product).',
  MAKE_LIMIT: 'Enough tiffins made for today. Try again tomorrow.',
  BAD_PAGES: 'A tiffin is published with one to six product pages.',
};

type Rpc = { jsonrpc?: string; id?: string | number | null; method?: string; params?: { name?: string; arguments?: Record<string, unknown>; protocolVersion?: string } };
const ok = (id: Rpc['id'], result: unknown): unknown => ({ jsonrpc: '2.0', id, result });
const err = (id: Rpc['id'], code: number, message: string): unknown => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
const text = (t: string, isError = false): unknown => ({ content: [{ type: 'text', text: t }], ...(isError ? { isError: true } : {}) });

export async function mcp(request: Request, env: McpEnv, get: Fetch = fetch): Promise<Response> {
  const origin = env.APP_ORIGIN ?? '';
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { allow: 'POST' } });
  const who = await bearer(request, env.DB!);
  if (!who) return Response.json({ error: 'invalid_token' }, { status: 401, headers: { 'www-authenticate': `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource/mcp"` } });
  const body = await request.json().catch(() => null) as Rpc | Rpc[] | null;
  if (!body) return Response.json(err(null, -32700, 'Parse error'), { status: 400 });
  const one = async (m: Rpc): Promise<unknown | null> => {
    if (m.id === undefined) return null; // a notification: nothing to answer
    switch (m.method) {
      case 'initialize':
        return ok(m.id, { protocolVersion: m.params?.protocolVersion ?? VERSION, capabilities: { tools: {} }, serverInfo: { name: 'tiffin', version: '1' },
          instructions: 'tiffin makes a brand\'s own store into a tiffin: a cover in motion and a page per product, which people send and subscribe to. Use make_tiffin with the store\'s address.' });
      case 'ping': return ok(m.id, {});
      case 'tools/list': return ok(m.id, { tools: TOOLS });
      case 'tools/call': {
        const name = m.params?.name, args = m.params?.arguments ?? {};
        if (name === 'my_tiffins') {
          const rows = (await env.DB!.prepare('SELECT id, name FROM tiffins WHERE made_by = ? ORDER BY made_at DESC LIMIT 20').bind(who.person).all<{ id: string; name: string }>()).results;
          return ok(m.id, text(rows.length ? rows.map((r) => `${r.name}: ${origin}/?p=t-${r.id}`).join('\n') : 'No tiffins yet. Give make_tiffin a store\'s address.'));
        }
        if (name === 'make_tiffin') {
          const at = storeUrl(args.url);
          if (!at) return ok(m.id, text(SAID.BAD_URL!, true));
          if (!(await spendMake(env.DB!, who.person))) return ok(m.id, text(SAID.MAKE_LIMIT!, true));
          const [made] = await makeTiffin(env, who.person, at, get);
          if ('error' in made) return ok(m.id, text(SAID[made.error] ?? made.error, true));
          // Someone else holds this store's tiffin: it was refreshed, not published again.
          if (!made.yours) return ok(m.id, text(`${made.tiffin.name} is already in tiffin, made by someone else: ${origin}/?p=t-${made.tiffin.id}`));
          const lead = typeof args.lead === 'string' && made.leads.some((l) => l.name === args.lead) ? args.lead : made.leads[0]!.name;
          const [out] = await publishTiffin(env, who.person, made.tiffin.id, lead, args.pages ?? 3);
          if ('error' in out) return ok(m.id, text(SAID[out.error] ?? out.error, true));
          return ok(m.id, text(`${made.tiffin.name} is ready in tiffin, ${out.pages} product page${out.pages === 1 ? '' : 's'} led by ${lead}: ${origin}/?p=t-${made.tiffin.id}\nProducts that could lead: ${made.leads.map((l) => l.name).join('; ')}`));
        }
        return err(m.id, -32602, 'Unknown tool');
      }
      default: return err(m.id, -32601, 'Method not found');
    }
  };
  if (Array.isArray(body)) {
    const out = (await Promise.all(body.map(one))).filter((x) => x !== null);
    return out.length ? Response.json(out) : new Response(null, { status: 202 });
  }
  const out = await one(body);
  return out === null ? new Response(null, { status: 202 }) : Response.json(out);
}
