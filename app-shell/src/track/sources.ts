import { privateHost } from '../play/serve.js';
import { plain } from '../safety/outside.js';

/*
 * Where a tiffin's facts come from, and the rules for reading them ("어디서 소스를 받는지 … 규칙과 규율").
 * The first fetch of a subject is acquisition: an agent browser, the person's AI app or tiffin's own agent finds the
 * sources. Keeping it is maintenance, and it runs on what was agreed here, never on browsing again:
 *
 * 1. Every source says what it is (kind) and what it gives. The kinds are read in this order, cheapest first:
 *    api (public JSON, only the paths it picks), feed (RSS, Atom or JSON Feed, only items not seen before), mcp (one tool
 *    of a public MCP server, called with the same arguments each time, only the paths it picks), page (the words of an
 *    html page). A page is the last resort: at most two in a tiffin.
 * 2. https only, on a public host, with no name or password in the address and no key, token or secret in its query or
 *    in an mcp tool's arguments: a contract is read by every agent that keeps the tiffin, so nothing private goes in it.
 *    An MCP server that needs a sign-in is not a source.
 * 3. Asked as the keeper (USER_AGENT), conditionally (If-None-Match, If-Modified-Since), within READ_MS, at most
 *    MAX_BODY bytes. A page is read only where its site's robots.txt lets it be.
 * 4. What was read is marked (Seen). A source that answers 304, says the same, or brings no new item is unchanged,
 *    and when every source is unchanged the keeper does not ask a model at all: cost follows change, not cadence.
 */
export const KINDS = ['api', 'feed', 'mcp', 'page'] as const;
export type Kind = (typeof KINDS)[number];
/**
 * A pipe (owner 2026-12-20, "모델 없이 API 값을 바로 꽂는 모드"): an api source whose picked values go straight into one page's
 * data by a mapping agreed at upload (into: page data path -> picked path), so keeping it asks no model. It is the default
 * for an API-shaped page; the model is kept for what has to be read and written again, like news.
 */
export interface Source { kind: Kind; url: string; gives: string[]; pick?: string[]; tool?: string; args?: Record<string, unknown>; into?: Record<string, string>; page?: string; /** A live pipe: seconds between reads while someone watches (src/page/live.ts). */ every?: number }
/** What the keeper marked of a source the last time it read it. */
export interface Mark { etag?: string; modified?: string; hash?: string; items?: string[]; robots?: { ok: boolean; at: number } }
export type Seen = Record<string, Mark>;
export interface Read { source: Source; text: string | null; same: boolean; mark: Mark; /** Where nothing could be read, why. */ why?: Why }
/** Why a source gave nothing: `timeout` is no answer at all within READ_MS, `blocked` an address tiffin does not read. */
export type Why = 'timeout' | 'redirect' | `http_${number}` | 'robots' | 'empty' | 'not_json' | 'blocked';

export const MAX_SOURCES = 5, MAX_PAGES = 2, READ_MS = 8000, MAX_BODY = 400_000, TEXT_CHARS = 12_000;
export const USER_AGENT = 'tiffin-keeper/1 (+https://tiffin.club)';
const ORDER: Record<Kind, number> = { api: 0, feed: 1, mcp: 2, page: 3 };
export const MAX_ARGS = 1000;
const TOOL = /^[A-Za-z0-9_.-]{1,64}$/;
const SECRET = /^(api[-_]?key|key|token|access[-_]?token|secret|password|pass|sig|signature|auth|session)$/i;
const ROBOTS_MS = 7 * 24 * 3600_000, ITEMS = 10, KEEP_ITEMS = 60;

/** A source address as the contract keeps it, or null when it breaks rule 2. */
export function addressOf(raw: unknown): string | null {
  let u: URL;
  try { u = new URL(String(raw).trim()); } catch { return null; }
  if (u.protocol !== 'https:' || u.username || u.password || privateHost(u.hostname)) return null;
  if ([...u.searchParams.keys()].some((k) => SECRET.test(k))) return null;
  return u.href;
}

/** Whether a value holds a key that names a secret, at any depth. */
const secretIn = (v: unknown): boolean => !!v && typeof v === 'object' && Object.entries(v as Record<string, unknown>).some(([k, x]) => SECRET.test(k) || secretIn(x));

const phrase = (v: unknown, max: number): string | null => {
  const s = typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '';
  return s && [...s].length <= max ? s : null;
};

/** One source as agreed. An address alone is a page that gives its words (how sources were first agreed). */
export function sourceOf(raw: unknown): Source | null {
  if (typeof raw === 'string') { const url = addressOf(raw); return url ? { kind: 'page', url, gives: ['its words'] } : null; }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as { kind?: unknown; url?: unknown; gives?: unknown; pick?: unknown; tool?: unknown; args?: unknown };
  if (!KINDS.includes(o.kind as Kind)) return null;
  const url = addressOf(o.url);
  if (!url || !Array.isArray(o.gives) || o.gives.length < 1 || o.gives.length > 3) return null;
  const gives = o.gives.map((g) => phrase(g, 60));
  if (gives.some((g) => !g)) return null;
  const s: Source = { kind: o.kind as Kind, url, gives: gives as string[] };
  if (s.kind === 'mcp') {
    if (typeof o.tool !== 'string' || !TOOL.test(o.tool)) return null;
    s.tool = o.tool;
    if (o.args !== undefined) {
      if (!o.args || typeof o.args !== 'object' || Array.isArray(o.args) || secretIn(o.args) || JSON.stringify(o.args).length > MAX_ARGS) return null;
      s.args = o.args as Record<string, unknown>;
    }
  } else if (o.tool !== undefined || o.args !== undefined) return null;
  if (o.pick !== undefined) {
    if ((s.kind !== 'api' && s.kind !== 'mcp') || !Array.isArray(o.pick) || o.pick.length < 1 || o.pick.length > 10) return null;
    if (o.pick.some((p) => typeof p !== 'string' || !PICK.test(p))) return null;
    s.pick = o.pick as string[];
  }
  const p = raw as { into?: unknown; page?: unknown; every?: unknown };
  if (p.into !== undefined || p.page !== undefined) {
    // A pipe: an api with picks, one page of the tiffin, at most ten fields, each from a path it picks.
    if (s.kind !== 'api' || !s.pick || typeof p.page !== 'string' || !/^pg_[a-z0-9]{1,40}$/.test(p.page)) return null;
    if (!p.into || typeof p.into !== 'object' || Array.isArray(p.into)) return null;
    const into = Object.entries(p.into as Record<string, unknown>);
    if (into.length < 1 || into.length > 10 || into.some(([k, v]) => !PATH.test(k) || typeof v !== 'string' || !s.pick!.includes(v))) return null;
    s.into = Object.fromEntries(into) as Record<string, string>;
    s.page = p.page;
  }
  if (p.every !== undefined) {
    // Live (CONTEXT.md): only a pipe moves a page while it is watched, and never faster than LIVE_FLOOR seconds.
    if (!s.into || typeof p.every !== 'number' || !Number.isFinite(p.every)) return null;
    s.every = Math.min(LIVE_MOST, Math.max(LIVE_FLOOR, Math.round(p.every)));
  }
  return s;
}

export const PATH = /^[\w-]+(\.[\w-]+){0,7}$/;
/**
 * What a source picks: a dot path, or a value inside text (owner 12-21: an ephemeris service answers its table as text within
 * JSON, and nothing could be kept from it): `path~marker~n`, the n-th word after the first place the text says marker.
 * Words are parted by spaces, commas, semicolons, tabs, bars and quotes. Never an expression of the agent's own to run.
 * Where the whole answer is text, not JSON, its path is `body`.
 */
export const PICK = /^[\w-]+(\.[\w-]+){0,7}(~[^~\u0000-\u001f]{1,60}~[1-9]\d{0,3})?$/;
/** The day in an address, in UTC: {today}, {today+1}, {today-30}, for an API that is asked by date. */
const DAY = /(?:\{|%7B)today([+-]\d{1,3})?(?:\}|%7D)/gi;
export const dated = (url: string, now: number): string => url.replace(DAY, (_, d?: string) => new Date(now + Number(d ?? 0) * 86_400_000).toISOString().slice(0, 10));
/** A live pipe's reads, in seconds: at least half a minute apart (owner 12-21, no endless backend), at most an hour. */
export const LIVE_FLOOR = 30, LIVE_MOST = 3600;

/**
 * A pipe's next data for its page: the page's data as it is, with each mapped field set to what the source picked. Null when
 * nothing moved or what was read is not the picked JSON; a value the source did not give (null) leaves the field as it was.
 * A number stays in the kind the page holds it in, in quotes or not: in the other one it is refused as another shape (shapeFaults).
 */
const NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;
const inKind = (was: unknown, v: unknown): unknown => (typeof was === 'string' && typeof v === 'number' && NUMBER.test(was) ? String(v) : typeof was === 'number' && typeof v === 'string' && NUMBER.test(v) ? Number(v) : v);
export function pipeInto(data: unknown, text: string, into: Record<string, string>): unknown | null {
  let picked: Record<string, unknown>;
  try { picked = JSON.parse(text) as Record<string, unknown>; } catch { return null; }
  if (!picked || typeof picked !== 'object') return null;
  const next = JSON.parse(JSON.stringify(data ?? {})) as Record<string, unknown>;
  let moved = false;
  for (const [to, from] of Object.entries(into)) {
    const got = picked[from];
    if (got === null || got === undefined) continue;
    const keys = to.split('.'), last = keys.pop()!;
    let o: Record<string, unknown> = next;
    for (const k of keys) { if (!o[k] || typeof o[k] !== 'object') o[k] = {}; o = o[k] as Record<string, unknown>; }
    const v = inKind(o[last], got);
    if (JSON.stringify(o[last]) !== JSON.stringify(v)) { o[last] = v; moved = true; }
  }
  return moved ? next : null;
}

/** Data made before a pipe last moved the page it is for, with what that pipe has brought there since; null where nothing differs. */
export function pipedInto(data: unknown, live: unknown, into: Record<string, string>): unknown | null {
  const paths = Object.keys(into), at = (path: string): unknown => path.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), live);
  return pipeInto(data, JSON.stringify(Object.fromEntries(paths.map((p) => [p, at(p)]))), Object.fromEntries(paths.map((p) => [p, p])));
}

/** A tiffin's sources as agreed, cheapest kind first, or why they break the rules. */
export function sourcesOf(raw: unknown): Source[] | { error: string } {
  const list = raw === undefined ? [] : raw;
  if (!Array.isArray(list) || list.length > MAX_SOURCES) return { error: `at most ${MAX_SOURCES} sources` };
  const out: Source[] = [];
  for (const r of list) {
    const s = sourceOf(r);
    if (!s) return { error: 'a source is {kind: api | feed | mcp | page, url: a public https address with no key in it, gives: one to three things it gives, pick: for an api or mcp, the JSON paths to read, tool and args: for an mcp, the tool it calls and its arguments, with nothing private}' };
    if (out.some((o) => o.url === s.url)) return { error: 'a source is named twice' };
    out.push(s);
  }
  if (out.filter((s) => s.kind === 'page').length > MAX_PAGES) return { error: `at most ${MAX_PAGES} pages: a page is read only when nothing structured gives the same` };
  return out.sort((a, b) => ORDER[a.kind] - ORDER[b.kind]);
}

export type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

async function hashOf(text: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return Array.from(d.slice(0, 12), (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * A redirect is never followed: an address checked as public could send the keeper anywhere. workerd refuses
 * the 'error' mode, so it is 'manual', and a 3xx is a failure, its body let go. 304 is not a redirect: it says unchanged.
 */
const refuseRedirect = (r: Response | null): Response | null => {
  if (r && r.status >= 300 && r.status < 400 && r.status !== 304) { void r.body?.cancel().catch(() => undefined); return null; }
  return r;
};

const ask = async (url: string, get: Fetch, headers: Record<string, string>): Promise<Response | null> =>
  refuseRedirect(await asked(url, get, headers));
const asked = (url: string, get: Fetch, headers: Record<string, string>): Promise<Response | null> =>
  get(url, { headers: { 'user-agent': USER_AGENT, ...headers }, redirect: 'manual', signal: AbortSignal.timeout(READ_MS) }).catch(() => null);

const body = async (r: Response): Promise<string> => (await r.text().catch(() => '')).slice(0, MAX_BODY);

/** Whether a site's robots.txt lets the keeper read a path (rule 3): for tiffin by name, else for everyone. */
export function robotsAllow(robots: string, path: string): boolean {
  const groups: { agents: string[]; rules: { allow: boolean; path: string }[] }[] = [];
  let cur: (typeof groups)[number] | null = null, lastWasAgent = false;
  for (const raw of robots.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    const m = line.match(/^([a-z-]+)\s*:\s*(.*)$/i);
    if (!m) continue;
    const [, k, v] = m as unknown as [string, string, string];
    if (/^user-agent$/i.test(k)) {
      if (!cur || !lastWasAgent) groups.push(cur = { agents: [], rules: [] });
      cur.agents.push(v.toLowerCase()); lastWasAgent = true;
    } else {
      lastWasAgent = false;
      if (cur && /^(allow|disallow)$/i.test(k) && v) cur.rules.push({ allow: /^allow$/i.test(k), path: v });
    }
  }
  const g = groups.find((x) => x.agents.some((a) => a.startsWith('tiffin'))) ?? groups.find((x) => x.agents.includes('*'));
  if (!g) return true;
  // The longest rule that matches wins; allow wins a tie.
  let best: { allow: boolean; len: number } = { allow: true, len: -1 };
  for (const r of g.rules) {
    const re = new RegExp('^' + r.path.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$'));
    if (re.test(path) && (r.path.length > best.len || (r.path.length === best.len && r.allow))) best = { allow: r.allow, len: r.path.length };
  }
  return best.allow;
}

/** What a pick names in an answer (PICK): the value at its dot path (numbers index arrays), or a word of the text there, a number as a number. */
function at(v: unknown, pick: string): unknown {
  const [path, marker, n] = pick.split('~') as [string, string?, string?];
  const found = path.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), v);
  if (marker === undefined) return found;
  const i = typeof found === 'string' ? found.indexOf(marker) : -1;
  if (i < 0) return undefined;
  const word = (found as string).slice(i + marker.length).split(/[\s,;|"]+/, Number(n) + 1).filter(Boolean)[Number(n) - 1];
  return word !== undefined && NUMBER.test(word) ? Number(word) : word;
}

const decode = (s: string): string => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const tag = (xml: string, name: string): string => decode(xml.match(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)<\\/${name}>`, 'i'))?.[1] ?? '');

/**
 * The article an item's link stands for. A news search's click-through (Bing's apiclick.aspx) carries the article in
 * `url`, and an http:// article is asked at https://: the box opens no http page, and the publishers serve both.
 */
function articleOf(link: string): string {
  let a = link;
  try {
    const u = new URL(link);
    const inner = /(^|\.)bing\.com$/i.test(u.hostname) ? u.searchParams.get('url') : null;
    if (inner && /^https?:\/\//i.test(inner)) a = inner;
  } catch { return link; }
  return a.replace(/^http:\/\//i, 'https://');
}

/** The items of an RSS, Atom or JSON feed, newest as the feed orders them. */
export function itemsOf(text: string): { title: string; link: string; at: string }[] {
  const t = text.trim();
  if (t.startsWith('{')) {
    try {
      const items = (JSON.parse(t) as { items?: { title?: unknown; url?: unknown; id?: unknown; date_published?: unknown }[] }).items;
      return (Array.isArray(items) ? items : []).map((i) => ({ title: String(i.title ?? ''), link: articleOf(String(i.url ?? i.id ?? '')), at: String(i.date_published ?? '') }));
    } catch { return []; }
  }
  const blocks = t.match(/<item\b[\s\S]*?<\/item>/gi) ?? t.match(/<entry\b[\s\S]*?<\/entry>/gi) ?? [];
  return blocks.map((b) => ({
    title: tag(b, 'title'),
    link: articleOf(tag(b, 'link') || (b.match(/<link\b[^>]*href=["']([^"']+)["']/i)?.[1] ?? '')),
    at: tag(b, 'pubDate') || tag(b, 'updated') || tag(b, 'published') || tag(b, 'dc:date'),
  }));
}

const words = (html: string): string => decode(html.replace(/<(script|style|noscript|svg|template)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' '));

/**
 * Reads one source by its rules, against what was marked last time. `text` is what is new (null when nothing could be
 * read); `same` says nothing changed since the mark.
 */
export async function readSource(s: Source, mark: Mark = {}, get: Fetch, now = Date.now()): Promise<Read> {
  const none = (why: Why, m: Mark = mark): Read => ({ source: s, text: null, same: false, mark: m, why });
  const url = addressOf(dated(s.url, now));
  if (!url) return none('blocked');
  let next: Mark = { ...mark };
  if (s.kind === 'page') {
    if (!next.robots || now - next.robots.at > ROBOTS_MS) {
      const u = new URL(url), r = await ask(`${u.origin}/robots.txt`, get, { accept: 'text/plain' });
      next.robots = { ok: r?.ok ? robotsAllow(await body(r), u.pathname + u.search) : true, at: now };
    }
    if (!next.robots.ok) return none('robots', next);
  }
  if (s.kind === 'mcp') return readTool(s, next, get);
  const cond: Record<string, string> = {};
  // A dated address is another one each day: what the last one said of itself does not hold for it.
  const still = url === s.url;
  if (still && mark.etag) cond['if-none-match'] = mark.etag;
  if (still && mark.modified) cond['if-modified-since'] = mark.modified;
  const accept = s.kind === 'api' ? 'application/json' : s.kind === 'feed' ? 'application/rss+xml,application/atom+xml,application/feed+json,application/xml;q=0.9' : 'text/html';
  const came = await asked(url, get, { accept, ...cond }), r = refuseRedirect(came);
  if (r?.status === 304) return { source: s, text: null, same: true, mark: next };
  if (!r?.ok) return none(r ? `http_${r.status}` : came ? 'redirect' : 'timeout', next);
  const etag = r.headers.get('etag'), modified = r.headers.get('last-modified');
  next = { ...next, ...(etag ? { etag } : {}), ...(modified ? { modified } : {}) };
  const raw = await body(r);
  let text: string;
  if (s.kind === 'feed') {
    const items = itemsOf(raw).filter((i) => i.title || i.link);
    const known = new Set(mark.items ?? []);
    const fresh = items.filter((i) => !known.has(i.link || i.title)).slice(0, ITEMS);
    next.items = [...items.map((i) => i.link || i.title), ...(mark.items ?? [])].filter((k, i, all) => all.indexOf(k) === i).slice(0, KEEP_ITEMS);
    if (!fresh.length) return { source: s, text: null, same: items.length > 0, mark: next };
    text = fresh.map((i) => `${i.at ? i.at + ' ' : ''}${i.title}${i.link ? ' <' + i.link + '>' : ''}`).join('\n');
  } else if (s.kind === 'api') {
    let v: unknown;
    try { v = JSON.parse(raw); } catch {
      if (!s.pick?.every((p) => p.startsWith('body~'))) return none(raw.trim() ? 'not_json' : 'empty', next);
      v = { body: raw };
    }
    text = JSON.stringify(s.pick ? Object.fromEntries(s.pick.map((p) => [p, at(v, p) ?? null])) : v);
  } else {
    text = words(raw);
  }
  text = plain(text).slice(0, TEXT_CHARS).trim();
  if (!text) return none('empty', next);
  if (s.kind !== 'feed') {
    const hash = await hashOf(text);
    next.hash = hash;
    if (mark.hash === hash) return { source: s, text: null, same: true, mark: next };
  }
  return { source: s, text, same: false, mark: next };
}

/** One JSON-RPC message to an MCP server, over Streamable HTTP; its answer as JSON or as an event stream, or null. */
async function rpc(url: string, get: Fetch, m: object, session?: string): Promise<{ result?: unknown; session?: string } | null> {
  const r = refuseRedirect(await get(url, { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', ...m }), redirect: 'manual', signal: AbortSignal.timeout(READ_MS),
    headers: { 'user-agent': USER_AGENT, 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'mcp-protocol-version': MCP_VERSION, ...(session ? { 'mcp-session-id': session } : {}) } }).catch(() => null));
  if (!r?.ok) return null;
  const raw = await body(r), id = r.headers.get('mcp-session-id') ?? session;
  if (!('id' in m)) return { ...(id ? { session: id } : {}) };
  const msgs = (r.headers.get('content-type') ?? '').includes('text/event-stream')
    ? raw.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()) : [raw];
  for (const t of msgs) {
    try { const v = JSON.parse(t) as { id?: unknown; result?: unknown }; if (v.id === (m as { id: unknown }).id && 'result' in v) return { result: v.result, ...(id ? { session: id } : {}) }; } catch { /* not this one */ }
  }
  return null;
}
const MCP_VERSION = '2025-06-18';

/** Calls an mcp source's tool once: what it answers, picked, as text; nothing from a tool that failed. */
async function readTool(s: Source, mark: Mark, get: Fetch): Promise<Read> {
  const none: Read = { source: s, text: null, same: false, mark, why: 'empty' };
  const hello = await rpc(s.url, get, { id: 1, method: 'initialize', params: { protocolVersion: MCP_VERSION, capabilities: {}, clientInfo: { name: 'tiffin-keeper', version: '1' } } });
  if (!hello) return none;
  await rpc(s.url, get, { method: 'notifications/initialized' }, hello.session);
  const called = await rpc(s.url, get, { id: 2, method: 'tools/call', params: { name: s.tool, arguments: s.args ?? {} } }, hello.session);
  const r = called?.result as { isError?: boolean; structuredContent?: unknown; content?: { type?: string; text?: unknown }[] } | undefined;
  if (!r || r.isError) return none;
  const said = (r.content ?? []).filter((c) => c.type === 'text' && typeof c.text === 'string').map((c) => c.text as string).join('\n');
  let v: unknown = r.structuredContent;
  if (v === undefined && s.pick) { try { v = JSON.parse(said); } catch { return none; } }
  const text = plain(s.pick ? JSON.stringify(Object.fromEntries(s.pick.map((p) => [p, at(v, p) ?? null]))) : v !== undefined ? JSON.stringify(v) : said).slice(0, TEXT_CHARS).trim();
  if (!text) return none;
  const hash = await hashOf(text);
  if (mark.hash === hash) return { source: s, text: null, same: true, mark: { ...mark, hash } };
  return { source: s, text, same: false, mark: { ...mark, hash } };
}

/** The seen marks as stored (JSON), or none. */
export function storedSeen(json: string | null): Seen {
  if (!json) return {};
  try { const v = JSON.parse(json) as unknown; return v && typeof v === 'object' && !Array.isArray(v) ? (v as Seen) : {}; } catch { return {}; }
}

export const KEEP_BLOCK = /<script\s+type=["']application\/json["']\s+id=["']tiffin-keep["']\s*>([\s\S]*?)<\/script>/i;
/**
 * A pipe declared in the page itself, for an agent whose app lists no keep: a JSON block in its head,
 * <script type="application/json" id="tiffin-keep">{"url", "gives", "pick", "into"}</script>, which nothing runs. The same
 * shape as publish_page's keep, checked the same way when it is agreed (sourceOf). Null where there is none or it is not JSON.
 */
export function keepOfHtml(html: string): Record<string, unknown> | null {
  const block = html.match(KEEP_BLOCK)?.[1];
  if (!block) return null;
  try { const k = JSON.parse(block) as unknown; return k && typeof k === 'object' && !Array.isArray(k) ? k as Record<string, unknown> : null; } catch { return null; }
}
