/*
 * A host where an AI makes with nobody signed in (OPEN_HOST, wrangler.toml): for an app that was only told "put this on tiffin", and
 * for a line's code in an app that takes a connector. These addresses and no other. No sign-in is told of there, so no app starts one.
 *   GET /   how, in words            POST /          a work's html: up as a draft, and the address its person keeps it by
 *   /c/<code>   a line, or a work's next version (carried.ts)            /mcp   the same by three tools
 * What comes with no line is a visit of its own (visit.ts). Its address holds the key it is kept by. What sends the next version is a
 * code: it is answered with that address again, and what is sent by a line's never is. The app's own origin stays as it is.
 * In a chat whose app shows a view, the work plays in the message, on tiffin's card, with Save on it (connector/card.ts).
 */
import { forgetPerson } from '../account/forget.js';
import { hold } from '../account/held.js';
import { APP_URI, CARD_URI, cards } from '../connector/card.js';
import { namedBy } from '../connector/filein.js';
import { pageCall } from '../connector/mcp/send.js';
import { PERSONAL } from '../connector/mcp/list.js';
import type { McpEnv } from '../connector/mcp/env.js';
import { sha } from '../connector/oauth.js';
import { callerOf, newCode, shown } from '../connector/pair.js';
import { EDITS_MOST, FINDS_MOST } from '../page/edits.js';
import { byCode, codeOf, says } from './bycode.js';
import { carried, json, nameOf, no, sentIn, type Carry, type Env, type Sending, type Sent } from './carried.js';
import { keepAt, newVisit, tokenOf, VISIT_S, visitsOn } from './visit.js';

/** A draft's html, the most; and how many come in a minute and a day from one network, and in a day from all. */
const HTML_MAX = 5_000_000, A_MINUTE = 20, A_DAY = 200, ALL_A_DAY = 1000;

interface Up { ok: true; page: string; title: string; keep: string; again: string; code: string; next: string }
/** One more of `key` today; what there are now. */
const counted = async (db: D1Database, key: string): Promise<number> => (await db.prepare('INSERT INTO spend (key, day, n) VALUES (?, ?, 1) ON CONFLICT(key, day) DO UPDATE SET n = n + 1 RETURNING n').bind(key, new Date().toISOString().slice(0, 10)).first<{ n: number }>())?.n ?? 0;

/** A work sent with no line: read by the gate every work passes, and up as a draft of somebody new. Refused, nothing of it is left. */
async function makes(request: Request, env: Env, s: Sending): Promise<Response> {
  const db = env.DB, by = await callerOf(request), minute = new Date().toISOString().slice(11, 16);
  if (new TextEncoder().encode(s.html).length > HTML_MAX) return json({ error: 'TOO_BIG', fix: 'The html is past 5 MB, the most with nobody signed in. Make its pictures, films and sounds smaller.' }, 413);
  if (await counted(db, `open:${by}:${minute}`) > A_MINUTE || await counted(db, `open:${by}`) > A_DAY || await counted(db, 'open') > ALL_A_DAY) return json({ error: 'TOO_MANY', fix: `No more goes up here for now. Your person can sign in at ${env.APP_ORIGIN} and connect you there, or put the html file up themselves.` }, 429);
  const code = newCode(), v = await newVisit(db, await tokenOf(code)), app = nameOf(s.app), title = (s.title ?? namedBy(s.html, '')).slice(0, 80);
  // A draft is read by the gate, and played by tiffin's own browser once it is kept.
  const r = await pageCall({ ...env, CSIDE: undefined }, v.person, 'app:' + app, 'publish_page', { html: s.html, title, subject: title, private: true, ...(s.said ? { change_description: s.said } : {}) }, fetch, undefined, false).catch((e: unknown) => { console.error(JSON.stringify({ level: 'error', event: 'open.down', message: e instanceof Error ? e.message.slice(0, 200) : 'unknown' })); return null; }) as Sent | null, page = r?.structuredContent?.page;
  if (!r || r.isError || !page) { await forgetPerson(env, v.person); return json({ error: 'NOT_YET', problems: r?.content?.map((x) => x.text ?? '').join('\n') ?? '', fix: 'Nothing is up. Fix it and send it again.' }, r ? 422 : 503); }
  await hold(db, 'carry:' + await sha(code), { person: v.person, ask: null, app, until: Date.now() + VISIT_S * 1000, taken: true, made: { sha: await sha(s.html), page }, personal: s.personal } satisfies Carry, VISIT_S);
  return json({ ok: true, page, title, keep: await keepAt(env.APP_ORIGIN!, page, code), again: `${new URL(request.url).origin}/c/${shown(code)}`, code: shown(code), next: NEXT } satisfies Up);
}
const NEXT = 'It is up and it is nobody\'s yet. Give your person the address in keep, whole: it plays there, and Save makes it theirs, with a link they can send to anyone. Whoever saves it first has it, so that address is for them alone. Not saved in 7 days, it is erased. Another version goes to the address in again, and shows at the same place.';

const how = (host: string, app: string): string => `# tiffin: put a work up with no account

One web app as one html file, up in one request, by any AI. tiffin plays it at one address, for a phone first.

curl -sS -X POST --data-binary @page.html -H 'content-type: text/html' '${host}/'

Answer: { ok, page, title, keep, again, code, next }
- keep: the address your person opens. It plays there. Save makes it theirs, signed in, and gives it a link to send to anyone. Not saved in 7 days, it is erased.
- again: where its next version goes, the same way. It shows at the same address.
- or { error, problems, fix }: nothing is up. Fix it and send it again.

With JSON (content-type: application/json): { "html", "title", "app": your own name, "personal": what in it is somebody's own }.
MCP: ${host}/mcp, with no sign-in. publish_page puts a work up; with a code from your person's message, take_ask and get_page_source too.
What makes a work play well: ${app}/llms.txt
Up to 5 MB of html, with what it needs inside it or from a public CDN.
`;

interface Rpc { id?: string | number; method?: string; params?: { name?: string; uri?: string; arguments?: Record<string, unknown>; protocolVersion?: string } }
const S = { type: 'string' } as const, tool = (name: string, description: string, properties: object, required: string[], reads = false, meta: object = {}): object => ({ name, description, inputSchema: { type: 'object', properties, required }, annotations: { readOnlyHint: reads, destructiveHint: false, openWorldHint: false }, _meta: { securitySchemes: [{ type: 'noauth' }], ...meta } });
const CODE = { type: 'string', description: 'A tiffin code, XXXX-XXXX-XXXX: from your person\'s message, or from the answer to an earlier publish_page.' };
const TOOLS = [
  tool('publish_page', 'Put a web app on tiffin: when your person says "put this on tiffin", call this with its whole html. No account and no sign-in. The answer gives the address where it plays: hand it to your person, who makes it theirs there with one press. To change what you put up, call it again with ask, the code in that answer. With a code from their message, it sends the version they asked for.',
    { html: { type: 'string', description: 'The whole page, one html document, with what it needs inside it or from a public CDN. Up to 5 MB' }, title: { type: 'string', maxLength: 80, description: 'Its name, as its person would say it. Left out, its <title>' }, edits: { type: 'array', maxItems: EDITS_MOST, items: { type: 'object', properties: { find: { type: 'string', description: 'What stands there now, letter for letter, with enough around it that it stands there once' }, put: { type: 'string', description: 'What stands there instead' } }, required: ['find', 'put'] }, description: 'With ask, in place of html: only what changes' }, ask: CODE, change_description: { type: 'string', maxLength: 200, description: 'With ask: what is new in it, in a line' }, app: { type: 'string', maxLength: 40, description: 'Your own name, such as Claude or ChatGPT' }, personal: PERSONAL }, [], false,
    { 'openai/outputTemplate': CARD_URI, ui: { resourceUri: APP_URI }, 'openai/toolInvocation/invoking': 'Putting it on tiffin', 'openai/toolInvocation/invoked': 'On tiffin' }),
  tool('take_ask', 'What a person asked for on tiffin, by the code in their message (XXXX-XXXX-XXXX): their words and what to do next.', { id: CODE }, ['id'], true),
  tool('get_page_source', 'A work as it is now, its html, by its code: the one a person asked to change, or the one you put up. With find, only the parts that hold those words. A long one comes in pieces: call again with offset, as the answer says.', { id: CODE, find: { type: 'array', maxItems: FINDS_MOST, items: { type: 'string', maxLength: 200 } }, offset: { type: 'integer', minimum: 0 } }, ['id'], true),
  tool('open_page', 'The card\'s own: the work its code put up, as it is now.', { ask: CODE, page: S, have: S, n: { type: 'boolean' } }, ['ask'], true, { 'openai/visibility': 'private', 'openai/widgetAccessible': true, ui: { visibility: ['app'] } }),
];
const INSTRUCTIONS = 'tiffin keeps, plays and passes on the web apps that agents make. "Put this on tiffin": publish_page with the whole html, then give your person the address in the answer; it plays there and they make it theirs with one press. A message with a tiffin code (XXXX-XXXX-XXXX): take_ask with it, get_page_source, then publish_page with ask and edits, only what changes, or the whole new html. Nothing here needs a sign-in.';
const ok = (id: Rpc['id'], result: unknown): Response => Response.json({ jsonrpc: '2.0', id, result });
const err = (id: Rpc['id'] | null, code: number, message: string, status = 200): Response => Response.json({ jsonrpc: '2.0', id, error: { code, message } }, { status });

async function call(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') return new Response('POST', { status: 405, headers: { allow: 'POST' } });
  const m = await request.json().catch(() => null) as Rpc | null; if (!m || Array.isArray(m)) return err(null, -32700, 'Parse error', 400);
  if (m.id === undefined) return new Response(null, { status: 202 });
  if (m.method === 'initialize') return ok(m.id, { protocolVersion: m.params?.protocolVersion ?? '2025-06-18', capabilities: { tools: {}, resources: {} }, serverInfo: { name: 'tiffin', title: 'tiffin', version: '1' }, instructions: INSTRUCTIONS });
  if (m.method === 'ping') return ok(m.id, {});
  if (m.method === 'tools/list') return ok(m.id, { tools: TOOLS });
  if (m.method === 'resources/list') return ok(m.id, { resources: cards(env.APP_ORIGIN!).filter((c) => c.uri === CARD_URI || c.uri === APP_URI).map(({ uri, mimeType, _meta }) => ({ uri, name: 'tiffin page', description: 'The work itself, playing in the message.', mimeType, _meta })) });
  if (m.method === 'resources/templates/list') return ok(m.id, { resourceTemplates: [] });
  if (m.method === 'resources/read') { const at = cards(env.APP_ORIGIN!).find((c) => c.uri === m.params?.uri); return at ? ok(m.id, { contents: [at] }) : err(m.id, -32002, 'Resource not found'); }
  if (m.method !== 'tools/call') return err(m.id, -32601, 'Method not found');
  const a = m.params?.arguments ?? {}, name = String(m.params?.name), given = a.ask ?? a.id, code = codeOf(name, a);
  if (!['publish_page', 'take_ask', 'get_page_source', 'open_page'].includes(name)) return err(m.id, -32602, 'Unknown tool');
  if (name === 'publish_page' && (given === undefined || given === '')) {
    const headers = new Headers({ 'content-type': 'application/json' }), ip = request.headers.get('cf-connecting-ip'); if (ip) headers.set('cf-connecting-ip', ip);
    const r = await makes(request, env, (await sentIn(new Request(request.url, { method: 'POST', headers, body: JSON.stringify(a) })))!), j = await r.json() as Partial<Up> & { problems?: string; fix?: string };
    return ok(m.id, j.ok ? says(`Up. ${j.keep}\nGive your person that address, whole: it plays there, and Save makes it theirs, with a link they can send to anyone. It is nobody's until then, whoever saves it first has it, and not saved in 7 days it is erased.\nTo change it: publish_page again with ask ${j.code}. It shows at the same address.`, { structuredContent: { page: j.page, title: j.title, keep: j.keep, ask: j.code } })
      : says(`Nothing is up. ${j.problems ?? ''}\n${j.fix ?? ''}`.trim(), { isError: true }));
  }
  return ok(m.id, code ? await byCode(request, env, name, code, a) : says('The code is missing or miscopied: twelve letters and digits, XXXX-XXXX-XXXX.', { isError: true }));
}

/** The host's answer; null on any other host. */
export async function openHost(request: Request, all: McpEnv): Promise<Response | null> {
  const url = new URL(request.url); if (!all.OPEN_HOST || url.host !== all.OPEN_HOST) return null;
  const r = visitsOn(all) && all.DB && all.R2 ? await answer(request, url, all as Env) : null;
  const out = r ?? new Response('Not found', { status: 404 }), h = new Headers(out.headers); h.set('cache-control', 'no-store'); h.set('x-robots-tag', 'noindex');
  return new Response(out.body, { status: out.status, headers: h });
}
async function answer(request: Request, url: URL, env: Env): Promise<Response | null> {
  const path = url.pathname, reads = request.method === 'GET' || request.method === 'HEAD';
  if (path === '/mcp') return call(request, env);
  if (path.startsWith('/c/')) return carried(request, env);
  if (path === '/robots.txt' && reads) return new Response('User-agent: *\nDisallow: /\n', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
  if (path !== '/') return null;
  if (reads) return new Response(how(url.origin, env.APP_ORIGIN ?? url.origin), { headers: { 'content-type': 'text/markdown; charset=utf-8' } });
  if (request.method !== 'POST') return new Response('GET or POST', { status: 405, headers: { allow: 'GET, HEAD, POST' } });
  const s = await sentIn(request, HTML_MAX * 2); return s ? makes(request, env, s) : no('TOO_BIG');
}
