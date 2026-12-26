import { open, seal, vaultOn, type VaultEnv } from '../model/vault.js';
import { publicAddress, readUpTo, type Get } from '../safety/get.js';
import { same } from '../safety/same.js';
import { appMay, sha, type Scope } from './oauth.js';

/*
 * MCP Events, by webhook (developers.openai.com/apps-sdk/build/events): an app of a person's asks to hear what they say in
 * tiffin, and is called the moment they say it. It then takes the ask as any app does (take_ask), so being sent one is not
 * having taken it. One ask goes to one app: the one it was said to, and no other; or, said to none by name, the one that asked
 * last, or the next where that one cannot be reached. An app with no address to be called at waits instead (wait.ts).
 * A page just put up is told to each that asked to hear of those, but the one that made it: it may look, and leave a mark there
 * (src/ask/notice.ts). Nobody hears of either without having asked for it by its name.
 *
 * An address is called over https alone, and never on through a redirect. Before anything of the person's is sent there, it
 * has answered a challenge signed with the key the app gave. Every call is signed so (Standard Webhooks), and is made only
 * while that app may still act for the person.
 */
export const ASKED = 'ask.created', MADE = 'page.created';
/** What take_ask and notice_page need, any one of them: who may take an ask, or leave a mark, may hear of it. */
export const NEED: readonly Scope[] = ['pages:create', 'pages:edit'];
const EVENTS = [{
  name: ASKED, delivery: ['webhook'],
  description: 'The person said, over a work that plays in tiffin, what they want changed in it, and it waits for an AI of theirs. Take it with take_ask and its id, make it, and send the page as take_ask says: it comes up where they are watching.',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  payloadSchema: { type: 'object', properties: { ask: { type: 'string', description: 'The ask (ak_...), for take_ask' }, page: { type: 'string', description: 'The work it was said to (pg_...)' }, words: { type: 'string', description: 'What the person said' } }, required: ['ask', 'page', 'words'], additionalProperties: false },
}, {
  name: MADE, delivery: ['webhook'],
  description: 'A page of the person\'s was just put up in tiffin, by them or by another AI of theirs. Nothing is asked of you: it is there to be read (get_page_source), and where you see something in it you would do better, notice_page leaves one mark of it on the page, for them alone. Nothing of the page changes until they press that and say it to you.',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  payloadSchema: { type: 'object', properties: { page: { type: 'string', description: 'The page (pg_...)' } }, required: ['page'], additionalProperties: false },
}] as const;

const MINUTE = 60_000, DAY = 24 * 60 * MINUTE;
const LIFE = { least: 10 * MINUTE, usual: 7 * DAY, most: 30 * DAY };
/** An address answers its challenge again once a day; the key before the last still signs for an hour. */
const CHECKED_MS = DAY, BOTH_MS = 60 * MINUTE;
const SUBS_MOST = 10, SUBSCRIBES_A_DAY = 200, CALL_MS = 6000, MISSED_MOST = 10;
/** Before each try of a call. */
const TRIES = [0, 1000, 4000];

type Env = VaultEnv & { DB: D1Database };
interface Sub { id: string; app_id: string; app: string; kid: string; iv: string; ct: string; made_at: number; checked_at: number }
/** What is kept sealed: where it is called, and the key it signs with; the one before it, till then. */
interface Way { url: string; secret: string; was?: string; till?: number }
type Refused = { error: { code: number; message: string; data?: Record<string, unknown> } };
type Params = { name?: unknown; arguments?: unknown; delivery?: { mode?: unknown; url?: unknown; secret?: unknown }; ttlMs?: unknown } | undefined;

export const eventsOn = (env: VaultEnv): boolean => vaultOn(env);
const no = (code: number, message: string, data?: Record<string, unknown>): Refused => ({ error: { code, message, ...(data ? { data } : {}) } });
const BAD = -32602, UNREACHED = -32015, FORBIDDEN = -32024, TOO_MANY = -32025;

const keyOf = (secret: unknown): Uint8Array<ArrayBuffer> | null => {
  const b = typeof secret === 'string' ? /^whsec_([A-Za-z0-9+/]+={0,2})$/.exec(secret)?.[1] : undefined;
  try { const k = b ? Uint8Array.from(atob(b), (c) => c.charCodeAt(0)) : null; return k && k.length >= 24 && k.length <= 64 ? k : null; } catch { return null; }
};
/** One subscription to a person, an address and an event, whoever asks again. */
const idOf = async (person: string, url: string, name: string): Promise<string> => 'sub_' + (await sha(JSON.stringify([person, url, name, {}]))).slice(0, 24);
const purpose = (id: string): string => 'event:' + id;

/** One signed call: its answer, or why there was none. The address and the key are in no log and no answer. */
async function call(get: Get, way: Way, sub: string, id: string, body: string): Promise<Response | 'timeout' | 'connection_refused'> {
  const at = String(Math.floor(Date.now() / 1000)), text = new TextEncoder().encode(`${id}.${at}.${body}`);
  const signs = await Promise.all([way.secret, ...(way.was && way.till! > Date.now() ? [way.was] : [])].map(async (s) => {
    const k = await crypto.subtle.importKey('raw', keyOf(s)!, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    return 'v1,' + btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', k, text))));
  }));
  try {
    return await get(way.url, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(CALL_MS), body, headers: { 'content-type': 'application/json', 'webhook-id': id, 'webhook-timestamp': at, 'webhook-signature': signs.join(' '), 'x-mcp-subscription-id': sub } });
  } catch (e) { return e instanceof Error && e.name === 'TimeoutError' ? 'timeout' : 'connection_refused'; }
}
const shut = (r: Response): void => { void r.body?.cancel().catch(() => undefined); };

/** Whether the address answers for the app that named it: null, or why not. */
async function challenge(get: Get, way: Way, sub: string): Promise<string | null> {
  const nonce = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const r = await call(get, way, sub, 'msg_verification_' + nonce.slice(0, 16), JSON.stringify({ type: 'verification', challenge: nonce }));
  if (typeof r === 'string') return r;
  if (r.status < 200 || r.status >= 300) { shut(r); return r.status >= 500 ? 'http_5xx' : r.status >= 400 ? 'http_4xx' : 'challenge_failed'; }
  try { const said = (JSON.parse(new TextDecoder().decode((await readUpTo(r, 4096)).bytes)) as { challenge?: unknown }).challenge; return typeof said === 'string' && same(said, nonce) ? null : 'challenge_failed'; } catch { return 'challenge_failed'; }
}

/** The three methods of MCP Events, for an app that may act for the person. Null for any other method. */
export async function events(env: Env, who: { person: string; app: string; scopes: readonly Scope[] }, method: string | undefined, params: unknown, get: Get, now = Date.now()): Promise<{ result: unknown } | Refused | null> {
  const p = params as Params, may = NEED.some((x) => who.scopes.includes(x));
  if (method === 'events/list') return { result: { events: may ? EVENTS : [] } };
  if (method !== 'events/subscribe' && method !== 'events/unsubscribe') return null;
  const name = EVENTS.find((e) => e.name === p?.name)?.name;
  if (!name) return no(BAD, `There is no such event: ${ASKED} and ${MADE} are the ones there are.`);
  if (p!.arguments !== undefined && p!.arguments !== null && (typeof p!.arguments !== 'object' || Object.keys(p!.arguments).length)) return no(BAD, `${name} takes no arguments.`);
  const url = p!.delivery?.url;
  if (p!.delivery?.mode !== 'webhook' || typeof url !== 'string' || url.length > 2048 || url.includes('#') || !publicAddress(url)) return no(BAD, 'delivery is { mode: "webhook", url }, and url is an https address on the open web, with no name, password, port or fragment in it.');
  const id = await idOf(who.person, url, name);
  if (method === 'events/unsubscribe') { await env.DB.prepare('DELETE FROM event_subs WHERE id = ? AND person_id = ?').bind(id, who.person).run(); return { result: {} }; }

  if (!may) return no(FORBIDDEN, 'The person did not let this app put up pages or change them.');
  if (!keyOf(p!.delivery!.secret)) return no(BAD, 'delivery.secret is whsec_ and then 24 to 64 bytes in base64.');
  const day = await env.DB.prepare('INSERT INTO spend (key, day, n) VALUES (?, ?, 1) ON CONFLICT(key, day) DO UPDATE SET n = n + 1 RETURNING n').bind('events:' + who.person, new Date(now).toISOString().slice(0, 10)).first<{ n: number }>();
  const all = (await env.DB.prepare('SELECT s.*, NULL AS app FROM event_subs s WHERE s.person_id = ?').bind(who.person).all<Sub>()).results, old = all.find((s) => s.id === id);
  if ((day?.n ?? 0) > SUBSCRIBES_A_DAY || (!old && all.length >= SUBS_MOST)) return no(TOO_MANY, 'Too many subscriptions.', { limit: 'subscriptions', max: SUBS_MOST });
  const was = old && await wayOf(env, who.person, old), secret = p!.delivery!.secret as string;
  const way: Way = { url, secret, ...(was && was.secret !== secret ? { was: was.secret, till: now + BOTH_MS } : was?.was && was.till! > now ? { was: was.was, till: was.till! } : {}) };
  const fresh = old && was && old.checked_at > now - CHECKED_MS;
  const why = fresh ? null : await challenge(get, way, id);
  if (why) return no(UNREACHED, 'The address did not answer its challenge.', { reason: why });
  const asked = p!.ttlMs, until = asked === null ? null : now + (typeof asked === 'number' && Number.isFinite(asked) ? Math.min(LIFE.most, Math.max(LIFE.least, asked)) : LIFE.usual);
  const kept = await seal(env, who.person, purpose(id), JSON.stringify(way));
  await env.DB.prepare(`INSERT INTO event_subs (id, person_id, app_id, name, kid, iv, ct, made_at, checked_at, until) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
    ON CONFLICT(id) DO UPDATE SET app_id = excluded.app_id, kid = excluded.kid, iv = excluded.iv, ct = excluded.ct, checked_at = excluded.checked_at, until = excluded.until, missed = 0`)
    .bind(id, who.person, who.app, name, kept.kid, kept.iv, kept.ct, now, fresh ? old.checked_at : now, until).run();
  return { result: { id, refreshBefore: until === null ? null : new Date(until).toISOString(), cursor: null, truncated: false } };
}
const wayOf = async (env: Env, person: string, s: Sub): Promise<Way | null> => { const t = await open(env, person, purpose(s.id), s); return t ? JSON.parse(t) as Way : null; };

const drop = (db: D1Database, s: Sub): Promise<unknown> => db.prepare('DELETE FROM event_subs WHERE id = ?').bind(s.id).run();
/** The subscriptions to an event that still hold, the last that asked first. */
const subsTo = async (db: D1Database, person: string, name: string): Promise<Sub[]> =>
  (await db.prepare('SELECT s.*, a.name AS app FROM event_subs s JOIN apps a ON a.id = s.app_id WHERE s.person_id = ?1 AND s.name = ?2 AND (s.until IS NULL OR s.until > ?3) ORDER BY s.made_at DESC, s.id').bind(person, name, Date.now()).all<Sub>()).results;
/** One event to one app, tried again where it does not answer: whether it had it, or that there is nothing left to tell (`still`). */
async function send(env: Env, person: string, s: Sub, id: string, body: string, get: Get, nap: (ms: number) => Promise<void>, still: () => Promise<unknown>): Promise<'had' | 'over' | null> {
  const may = await appMay(env.DB, person, s.app_id, NEED), way = may === 'may' ? await wayOf(env, person, s) : null;
  if (may === 'gone') await drop(env.DB, s);
  if (!way) return null;
  for (const wait of TRIES) {
    if (wait) await nap(wait);
    if (!(await still())) return 'over';
    const r = await call(get, way, s.id, id, body);
    if (typeof r === 'string') continue;
    shut(r);
    if (r.status >= 200 && r.status < 300) { await env.DB.prepare('UPDATE event_subs SET missed = 0 WHERE id = ?').bind(s.id).run(); return 'had'; }
    if (r.status === 410) { await drop(env.DB, s); return null; }
    if (r.status === 413) break;
  }
  await env.DB.batch([env.DB.prepare('UPDATE event_subs SET missed = missed + 1 WHERE id = ?').bind(s.id), env.DB.prepare('DELETE FROM event_subs WHERE id = ? AND missed >= ?').bind(s.id, MISSED_MOST)]);
  return null;
}
const later = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const eventOf = (eventId: string, name: string, at: number, data: Record<string, string>): string => JSON.stringify({ eventId, name, timestamp: new Date(at).toISOString(), data, cursor: null });

/** What they just said, sent to an app of theirs that asked to hear it. Nothing is said to have it but one that answered. */
export async function tellAsk(env: Env, person: string, ask: { id: string; as: string; words: string; at: number; for?: string }, get: Get, nap = later, /** Said to another since: an event of its own, so one that had it before hears of it too. */ again = false): Promise<void> {
  if (!eventsOn(env)) return;
  const id = ask.id.replace('ak_', 'evt_') + (again ? '_' + Date.now().toString(36) : ''), body = eventOf(id, ASKED, ask.at, { ask: ask.id, page: ask.as, words: ask.words });
  const waits = (): Promise<unknown> => env.DB.prepare("SELECT 1 FROM asks WHERE id = ? AND state = 'waiting' AND told_app IS NULL AND for_app IS ?").bind(ask.id, ask.for ?? null).first();
  for (const s of await subsTo(env.DB, person, ASKED)) {
    if (ask.for && s.app !== ask.for) continue;
    const got = await send(env, person, s, id, body, get, nap, waits);
    if (got === 'had') await env.DB.prepare("UPDATE asks SET told_app = ?2, told_at = ?3 WHERE id = ?1 AND state = 'waiting' AND for_app IS ?4").bind(ask.id, s.app, Date.now(), ask.for ?? null).run();
    if (got) return;
  }
}

/** A page just put up, told by its id alone to each app that asked to hear of them, but `by`, the one that made it. */
export async function tellPage(env: Env, person: string, page: { id: string; at: number }, by: string | null, get: Get, nap = later): Promise<void> {
  if (!eventsOn(env)) return;
  const id = page.id.replace('pg_', 'evt_'), body = eventOf(id, MADE, page.at, { page: page.id });
  const there = (): Promise<unknown> => env.DB.prepare('SELECT 1 FROM pages WHERE id = ? AND made_by = ? AND deleted_at IS NULL AND disabled_at IS NULL').bind(page.id, person).first();
  await Promise.all((await subsTo(env.DB, person, MADE)).filter((s) => s.app !== by).map((s) => send(env, person, s, id, body, get, nap, there)));
}
/** After they are answered: nobody waits on it. */
export async function tellOfPage(env: Env & { WAIT?: (p: Promise<unknown>) => void }, person: string, id: string, by: string | null, get: Get): Promise<void> {
  const told = tellPage(env, person, { id, at: Date.now() }, by, get).catch(() => console.error(JSON.stringify({ level: 'warn', event: 'page.tell' })));
  if (env.WAIT) env.WAIT(told); else await told;
}
