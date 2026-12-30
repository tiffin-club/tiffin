import { heardFrom, isAsk } from '../ask/asks.js';
import { WHERE, whereSaid } from '../page/byitself.js';
import { isFeatured, noteOf } from '../page/featured.js';
import { FINISHED } from './featured.js';
import type { Fetch } from '../store/read.js';
import type { Get } from '../safety/get.js';
import { needOf } from './more.js';
import { keepAway, keepStep, type Step } from './doctor.js';
import { keepMiss, missed } from './misses.js';
import { bearer } from './oauth.js';
import { datasetsOn, DATASET_TOOLS } from '../page/datasets.js';
import { forApp } from '../make/meter.js';
import { pickers } from './picker.js';
import { byCode, codeOf } from '../carried/bycode.js';
import { visitsOn } from '../carried/visit.js';
import { cards } from './card.js';
import { events, eventsOn } from './events.js';
import { BEST } from './frame.js';
import { BEGIN, PHILOSOPHY } from './grammar.js';
import { NAME } from '../model/persona.js';
import { pluginNotice, TOLD_IN } from '../claude/serve.js';
import { DIRECTIVES_TEXT } from './directives.js';
import { CONCEPT_LINE } from './concept.js';
import { DOES, NEED, inPlace, updateAsked } from './mcp/args.js';
import { answered } from './mcp/calls.js';
import type { McpEnv } from './mcp/env.js';
import { CARD_TOOLS, listStamp, listed } from './mcp/list.js';
import { placeLine, titleOf } from './mcp/place.js';
import { type Rpc, err, ok, text } from './mcp/rpc.js';

/*
 * tiffin's MCP server (Streamable HTTP, answered as plain JSON). An AI app the person connected hands tiffin what the
 * person keeps coming back to, and tiffin keeps it (that is tiffin's core). Making a tiffin from a store
 * is the add-on. No more than the consent screen promised.
 *
 * This file reads the request, holds the app to what the person let it do, and answers the protocol. What each tool is stands
 * in mcp/list.ts, and the function that answers it in the table of mcp/calls.ts.
 */
const VERSION = '2025-06-18';
/**
 * What an app is told tiffin is, once, when it connects (the upload pivot, 2026-12-19): a plain account of uploading and
 * sharing. tiffin runs no curator voice through someone else's agent; the name and who it is are said near the start (owner 12-23).
 */
const INSTRUCTIONS = CONCEPT_LINE + BEST + ' ' + PHILOSOPHY + ' ' + BEGIN + ' ' + NAME + '\n' + DIRECTIVES_TEXT + '\n' + WHERE.start[0] + ' whoever has it plays it until the person stops it.';

export async function mcp(request: Request, env: McpEnv, get: Fetch = fetch): Promise<Response> {
  const origin = env.APP_ORIGIN ?? '';
  if (request.method !== 'POST') return new Response(`This is tiffin's MCP address: an AI app connects to it. What tiffin holds a page to, to read: ${origin}/llms.txt\nAn agent with no connector reads ${origin}/mcp/skill\n`, { status: 405, headers: { allow: 'POST', 'content-type': 'text/plain; charset=utf-8' } });
  const who = await bearer(request, env.DB!, origin || null);
  if (!who) await keepAway(env.DB!, request, origin);
  if (!who) return Response.json({ error: 'invalid_token' }, { status: 401, headers: { 'www-authenticate': `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource/mcp"` } });
  const body = await request.json().catch(() => null) as Rpc | Rpc[] | null;
  // Who keeps a tiffin through this call, stamped on it (src/track/upkeep.ts): the app, by the name it registered.
  const app = (await env.DB!.prepare('SELECT name FROM apps WHERE id = ?').bind(who.app).first<{ name: string }>())?.name ?? 'unknown';
  env = forApp(env, app);
  const by = 'app:' + app;
  const notice = pluginNotice(env, origin, request, app);
  if (!body) await keepMiss(env, { ...who, tool: 'unread', reason: 'NOT_JSON', size: Number(request.headers.get('content-length')) || null });
  if (!body) return Response.json(err(null, -32700, 'Parse error'), { status: 400 });
  const lacks = new Map<Rpc, string>(); // calls outside what the person let the app do
  const one = async (m: Rpc): Promise<unknown | null> => {
    if (m.id === undefined) return null; // a notification: nothing to answer
    switch (m.method) {
      case 'initialize': {
        const more = (env.MORE ?? []).map((x) => x.says).join('');
        return ok(m.id, { protocolVersion: m.params?.protocolVersion ?? VERSION, capabilities: { tools: {}, resources: {}, ...(eventsOn(env) ? { events: {} } : {}) }, serverInfo: { name: 'tiffin', title: titleOf(origin), version: '1' },
          instructions: (notice ? `${notice.fact}\n${notice.ask}\n` : '') + placeLine(origin) + (await isFeatured(env.DB!, who.person) ? whereSaid(env, FINISHED) + more + await noteOf(env.DB!, who.person) : whereSaid(env, INSTRUCTIONS) + more) });
      }
      case 'ping': return ok(m.id, {});
      case 'tools/list': return ok(m.id, { tools: listed(env, await isFeatured(env.DB!, who.person)) });
      case 'resources/list': return ok(m.id, { resources: [
        ...cards(origin).map((c) => ({ uri: c.uri, name: 'tiffin page', description: 'The page itself, playing in the message for the person who made it.', mimeType: c.mimeType, _meta: c._meta })),
        ...pickers(origin).map((p) => ({ uri: p.uri, name: 'tiffin works', description: 'Works from the Lounge, for the person to play or pick.', mimeType: p.mimeType, _meta: p._meta }))] });
      case 'resources/templates/list': return ok(m.id, { resourceTemplates: [] });
      case 'resources/read': { const at = [...cards(origin), ...pickers(origin)].find((c) => c.uri === m.params?.uri); return at ? ok(m.id, { contents: [at] }) : err(m.id, -32002, 'Resource not found'); }
      case 'tools/call': {
        let name = m.params?.name, args = m.params?.arguments ?? {};
        // The code of a line they pasted here, or of a work made with no line: that work's own, whoever is signed in (src/carried/bycode.ts).
        const line = visitsOn(env) && env.DB && env.R2 ? codeOf(name, args) : null;
        if (line) return ok(m.id, await byCode(request, { ...env, DB: env.DB!, R2: env.R2! }, name, line, args));
        // A page changed through publish_page, by an app whose list has no update_page, is update_page from here on; an upload's then too.
        // An ask answered from such a list: the ask where the tiffin's id goes (src/ask/asks.ts).
        if (name === 'publish_page' && isAsk(args.tiffin)) { const { tiffin, ...rest } = args; args = { ...rest, ask: tiffin, subject: args.subject ?? args.title }; }
        const change = updateAsked(name, args, app);
        if (change) { name = 'update_page'; args = change; }
        if (name === 'start_page_upload' && args.then && typeof args.then === 'object') {
          const t = args.then as { tool?: unknown; arguments?: unknown }, later = t.arguments && typeof t.arguments === 'object' ? updateAsked(t.tool, t.arguments as Record<string, unknown>, app) : null;
          if (later) args = { ...args, then: { tool: 'update_page', arguments: later } };
        }
        args = await inPlace(env, String(name), args);
        // What the person let this app do (A2): a tool outside it is refused, saying what to allow; an upload's then too.
        const then = name === 'start_page_upload' && args.then && typeof args.then === 'object' ? String((args.then as { tool?: unknown }).tool ?? '') : '';
        const short = [String(name), ...(then ? [then] : [])].map((t) => needOf(env, NEED, t)).find((need) => need && !need.some((x) => who.scopes.includes(x)));
        if (short) lacks.set(m, short.join(' '));
        if (short) return ok(m.id, text(`The person did not let this app ${short.map((x) => DOES[x]).join(' or ')} when they connected it. They can allow it now at ${origin}/mcp/doctor, with nothing to reconnect: give them that link, and make the same call again once they have.`, true));
        if (!datasetsOn(env) && DATASET_TOOLS.includes(String(name))) return err(m.id, -32602, 'Unknown tool');
        const out = await answered({ env, who, app, by, origin, get, name: String(name), args });
        if (out !== undefined) return ok(m.id, out);
        for (const x of env.MORE ?? []) { const out = await x.call(env, who.person, String(name), args, origin, get); if (out) return ok(m.id, out); }
        return err(m.id, -32602, 'Unknown tool');
      }
      default: {
        const e = eventsOn(env) ? await events({ ...env, DB: env.DB! }, who, m.method, m.params, get as Get) : null;
        return !e ? err(m.id, -32601, 'Method not found') : 'result' in e ? ok(m.id, e.result) : { jsonrpc: '2.0', id: m.id ?? null, error: e.error };
      }
    }
  };
  // An older plugin hears of the update beside the answer, in a block of its own (src/claude/serve.ts).
  const told = async (m: Rpc): Promise<unknown | null> => {
    // What a card asks by itself, while it stands open in a message, says nothing of the AI beside it: it has not called.
    const card = m.method === 'tools/call' && CARD_TOOLS.has(String(m.params?.name));
    if (m.method === 'tools/call' && !card) await heardFrom(env.DB!, who.person, app);
    const out = await one(m).catch(async (e) => { if (m.method === 'tools/call') { await keepStep(env.DB!, who, origin, 'bad', 'it broke here'); await missed(env, who, m.params, undefined); } throw e; }) as { result?: { content?: unknown[]; isError?: boolean }; error?: unknown } | null;
    // How far this app has come, for the doctor (doctor.ts): the step and a word, nothing of what it sent.
    const step = (s: Step, note = ''): Promise<void> => keepStep(env.DB!, who, origin, s, note), c = (m.params as { clientInfo?: unknown } | undefined)?.clientInfo as { name?: unknown; version?: unknown } | undefined;
    if (m.method === 'initialize') await step('hello', `${String(c?.name ?? '').slice(0, 40)} ${String(c?.version ?? '').slice(0, 16)}`.trim());
    if (m.method === 'tools/list') await step('list', await listStamp(env));
    if (m.method === 'events/list' && out?.result) await step('events');
    if (m.method === 'tools/call' && !card) await (out?.error || out?.result?.isError ? step('bad', lacks.has(m) ? 'scope:' + lacks.get(m) : /^[a-z_]{1,40}$/.test(String(m.params?.name)) ? String(m.params?.name) : 'an unknown tool') : step('done', String(m.params?.name)));
    if (m.method === 'tools/call') await missed(env, who, m.params, out as Parameters<typeof missed>[3], lacks.get(m));
    if (notice && m.method === 'tools/call' && TOLD_IN.has(m.params?.name) && Array.isArray(out?.result?.content)) out.result.content.push({ type: 'text', text: notice.fact });
    return out;
  };
  if (Array.isArray(body)) {
    const out = (await Promise.all(body.map(told))).filter((x) => x !== null);
    return out.length ? Response.json(out) : new Response(null, { status: 202 });
  }
  const out = await told(body);
  return out === null ? new Response(null, { status: 202 }) : Response.json(out);
}
