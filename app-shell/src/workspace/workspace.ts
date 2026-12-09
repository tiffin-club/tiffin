import { challengeOf, randomId, verifyIdToken } from '../account/google.js';
import { held, hold, take } from '../account/held.js';
import { open, seal, vaultOn, type Sealed, type VaultEnv } from '../model/vault.js';
import { plain } from '../safety/outside.js';
import { callTool, McpError, type McpEnv } from './mcp.js';

/*
 * A person's Google Workspace for their agent, ported from Campsite (worker/workspace.ts, google.ts) onto D1.
 *
 *   GET /auth/workspace/start?connect=calendar,gmail (signed in) → Google → GET /auth/workspace/callback → the app (?workspace=…)
 *
 * - Connecting is Google again with more scopes, on the same screen: authorization code + PKCE, offline access, the
 *   person's address as login_hint. Only the Google account that IS the tiffin account connects; another is refused.
 * - Google's granular consent lets the person untick a scope. Only scopes Google actually granted count.
 * - Read-only by construction: every call below is a read, and only through Google's Workspace MCP servers (from
 *   2027-02-01 the only path Google allows an agent; no REST fallback is carried over).
 * - Tokens are sealed per person (vault.ts); an access token is kept until it ends. A refresh Google refuses forgets the
 *   grant and asks for one tap (WORKSPACE_RECONNECT).
 * - Other people's addresses never leave here: guests become a count, mail senders a display name.
 * - Drive is not here. Its MCP tools were not readable when this was ported (Campsite never read Drive either), and a
 *   scope is not asked for before something reads it.
 */
export interface WorkspaceEnv extends VaultEnv, McpEnv {
  DB?: D1Database; APP_ORIGIN?: string; GOOGLE_CLIENT_ID?: string; GOOGLE_CLIENT_SECRET?: string;
  /** The OAuth client marked "AI-powered agent" in Google Cloud: Google's MCP servers refuse every other client's tokens. */
  GOOGLE_AGENT_CLIENT_ID?: string; GOOGLE_AGENT_CLIENT_SECRET?: string;
  /** Gmail's read scope is "restricted" (a yearly CASA assessment): off unless this is "on" (after it, or for test users). */
  GOOGLE_GMAIL?: string; GOOGLE_API_BASE?: string; GOOGLE_AUTH_BASE?: string;
}
export const SCOPES = { calendar: 'https://www.googleapis.com/auth/calendar.events.readonly', gmail: 'https://www.googleapis.com/auth/gmail.readonly' } as const;
export type Source = keyof typeof SCOPES;
const ALL = Object.keys(SCOPES) as Source[];
const ACCESS = 'google:access', REFRESH = 'google:refresh';
const EARLY_MS = 120_000;

interface Row { person_id: string; email: string; scopes: string; refresh_enc: string; access_enc: string | null; expires_at: number; client: 'agent' | 'login'; connected_at: number }
interface Pending { person: string; verifier: string; nonce: string; client: 'agent' | 'login'; sources: Source[] }
export interface WorkspaceView { connected: boolean; email?: string; sources: Source[]; offered: Source[] }
export class WorkspaceError extends Error { constructor(readonly status: number, readonly code: string) { super(code); } }

const client = (env: WorkspaceEnv): { id: string; secret: string; kind: 'agent' | 'login' } | null =>
  env.GOOGLE_AGENT_CLIENT_ID && env.GOOGLE_AGENT_CLIENT_SECRET ? { id: env.GOOGLE_AGENT_CLIENT_ID, secret: env.GOOGLE_AGENT_CLIENT_SECRET, kind: 'agent' }
    : env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET ? { id: env.GOOGLE_CLIENT_ID, secret: env.GOOGLE_CLIENT_SECRET, kind: 'login' } : null;
/** The client a grant was made with: a refresh token only works with its own. */
const clientOf = (env: WorkspaceEnv, kind: 'agent' | 'login'): { id: string; secret: string; kind: 'agent' | 'login' } | null =>
  kind === 'agent' ? (env.GOOGLE_AGENT_CLIENT_ID && env.GOOGLE_AGENT_CLIENT_SECRET ? { id: env.GOOGLE_AGENT_CLIENT_ID, secret: env.GOOGLE_AGENT_CLIENT_SECRET, kind } : null)
    : env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET ? { id: env.GOOGLE_CLIENT_ID, secret: env.GOOGLE_CLIENT_SECRET, kind } : null;
const base = (env: WorkspaceEnv, path: string, fallback: string): string => (env.GOOGLE_API_BASE ? env.GOOGLE_API_BASE + path : fallback);
const redirectUri = (env: WorkspaceEnv): string => (env.APP_ORIGIN ?? '') + '/auth/workspace/callback';

export const offered = (env: WorkspaceEnv): Source[] => ALL.filter((s) => s !== 'gmail' || env.GOOGLE_GMAIL === 'on');
export const workspaceOn = (env: WorkspaceEnv): boolean => Boolean(env.DB && vaultOn(env) && client(env));
/** "calendar,gmail" → the sources named that this deployment offers, in order, without repeats; anything else is dropped. */
export const sourcesOf = (env: WorkspaceEnv, raw: string | null | undefined): Source[] => {
  const ok = offered(env);
  return [...new Set((raw ?? '').split(',').map((x) => x.trim()).filter((x): x is Source => ok.includes(x as Source)))];
};
const read = (env: WorkspaceEnv, person: string): Promise<Row | null> => env.DB!.prepare('SELECT * FROM workspaces WHERE person_id = ?').bind(person).first<Row>();
const grantedOf = (row: Row): Source[] => { const have = JSON.parse(row.scopes) as string[]; return ALL.filter((s) => have.includes(SCOPES[s])); };

/** What the app sees. No token, ever. A grant sealed under a secret this Worker no longer holds is no connection. */
export async function workspaceView(env: WorkspaceEnv, person: string): Promise<WorkspaceView> {
  const row = env.DB ? await read(env, person) : null;
  const ok = row && (await open(env, person, REFRESH, JSON.parse(row.refresh_enc) as Sealed)) !== null;
  const sources = ok ? grantedOf(row) : [];
  return { connected: sources.length > 0, ...(ok ? { email: row.email } : {}), sources, offered: offered(env) };
}

/** Where "Connect Google" goes. The caller has checked the person is signed in. */
export async function workspaceStart(env: WorkspaceEnv, person: string, email: string, raw: string | null): Promise<string | null> {
  const sources = sourcesOf(env, raw), c = client(env);
  if (!sources.length || !c) return null;
  const state = randomId(24), nonce = randomId(24), verifier = randomId(48);
  await hold(env.DB!, 'wsstate:' + state, { person, verifier, nonce, client: c.kind, sources } satisfies Pending, 600);
  const q = new URLSearchParams({
    response_type: 'code', client_id: c.id, redirect_uri: redirectUri(env), scope: ['openid', 'email', ...sources.map((s) => SCOPES[s])].join(' '),
    state, nonce, code_challenge: await challengeOf(verifier), code_challenge_method: 'S256',
    access_type: 'offline', include_granted_scopes: 'true', prompt: 'consent', login_hint: email,
  });
  return `${env.GOOGLE_AUTH_BASE ?? 'https://accounts.google.com/o/oauth2/v2/auth'}?${q}`;
}

interface Tokens { access_token?: string; refresh_token?: string; id_token?: string; expires_in?: number; scope?: string; error?: string }
async function tokenCall(env: WorkspaceEnv, body: Record<string, string>): Promise<Tokens> {
  const r = await fetch(base(env, '/token', 'https://oauth2.googleapis.com/token'), { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(body), signal: AbortSignal.timeout(10_000) }).catch(() => null);
  if (!r) throw new WorkspaceError(502, 'WORKSPACE_FAILED');
  const j = await r.json().catch(() => ({})) as Tokens;
  if (r.ok) return j;
  throw new WorkspaceError(j.error === 'invalid_grant' ? 401 : 502, j.error === 'invalid_grant' ? 'WORKSPACE_RECONNECT' : 'WORKSPACE_FAILED');
}
const revoke = (env: WorkspaceEnv, token: string): Promise<void> =>
  fetch(base(env, '/revoke', 'https://oauth2.googleapis.com/revoke'), { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token }), signal: AbortSignal.timeout(10_000) }).then((r) => r.body?.cancel()).catch(() => undefined);

/** Back from Google: our own result code for the app, never Google's text. */
export async function workspaceCallback(env: WorkspaceEnv, url: URL, signedIn: { id: string; email: string } | null): Promise<string> {
  const saved = await take<Pending>(env.DB!, 'wsstate:' + (url.searchParams.get('state') ?? ''));
  // Only the person who started it finishes it: a callback link handed to someone else never connects anything.
  if (!saved || signedIn?.id !== saved.person) return 'STATE_INVALID';
  if (url.searchParams.get('error')) return 'DENIED';
  const c = clientOf(env, saved.client);
  if (!c) return 'FAILED';
  try {
    const t = await tokenCall(env, { grant_type: 'authorization_code', code: url.searchParams.get('code') ?? '', code_verifier: saved.verifier, redirect_uri: redirectUri(env), client_id: c.id, client_secret: c.secret });
    const scope = String(t.scope ?? '').split(/\s+/);
    // From here Google holds a grant: any refusal below takes it back.
    const undo = async (code: string): Promise<string> => { await revoke(env, t.refresh_token ?? t.access_token ?? ''); return code; };
    if (!t.id_token) return await undo('FAILED');
    const who = await verifyIdToken(t.id_token, c.id, saved.nonce);
    if (who.email !== signedIn.email.toLowerCase()) return await undo('OTHER_ACCOUNT');
    const granted = ALL.filter((s) => scope.includes(SCOPES[s]));
    if (!granted.length) return await undo('NONE');
    const before = await read(env, saved.person);
    const keep = t.refresh_token ?? (before && before.client === saved.client ? await open(env, saved.person, REFRESH, JSON.parse(before.refresh_enc) as Sealed) : null);
    if (!keep) return await undo('NO_OFFLINE');
    const now = Date.now();
    await env.DB!.prepare(`INSERT INTO workspaces (person_id, email, scopes, refresh_enc, access_enc, expires_at, client, connected_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(person_id) DO UPDATE SET email = excluded.email, scopes = excluded.scopes, refresh_enc = excluded.refresh_enc, access_enc = excluded.access_enc, expires_at = excluded.expires_at, client = excluded.client, connected_at = excluded.connected_at`)
      .bind(saved.person, who.email, JSON.stringify(scope), JSON.stringify(await seal(env, saved.person, REFRESH, keep)),
        t.access_token ? JSON.stringify(await seal(env, saved.person, ACCESS, t.access_token)) : null, now + (t.expires_in ?? 3600) * 1000, saved.client, now).run();
    return 'ok';
  } catch (e) {
    return e instanceof WorkspaceError && e.code === 'WORKSPACE_RECONNECT' ? 'DENIED' : 'FAILED';
  }
}

/** Revokes at Google (which drops every scope this client holds for them) and forgets both tokens. */
export async function workspaceDisconnect(env: WorkspaceEnv, person: string): Promise<void> {
  const row = await read(env, person);
  const refresh = row ? await open(env, person, REFRESH, JSON.parse(row.refresh_enc) as Sealed) : null;
  if (refresh) await revoke(env, refresh);
  await env.DB!.prepare('DELETE FROM workspaces WHERE person_id = ?').bind(person).run();
}

/** A live access token: the kept one while it lasts, else a refreshed one. A refresh Google refuses forgets the grant. */
async function accessToken(env: WorkspaceEnv, person: string, fresh = false): Promise<string> {
  const row = await read(env, person);
  if (!row) throw new WorkspaceError(409, 'WORKSPACE_NOT_CONNECTED');
  if (!fresh && row.access_enc && row.expires_at - EARLY_MS > Date.now()) {
    const kept = await open(env, person, ACCESS, JSON.parse(row.access_enc) as Sealed);
    if (kept) return kept;
  }
  const refresh = await open(env, person, REFRESH, JSON.parse(row.refresh_enc) as Sealed), c = clientOf(env, row.client);
  if (!refresh) throw new WorkspaceError(401, 'WORKSPACE_RECONNECT');
  if (!c) throw new WorkspaceError(502, 'WORKSPACE_FAILED');
  try {
    const t = await tokenCall(env, { grant_type: 'refresh_token', refresh_token: refresh, client_id: c.id, client_secret: c.secret });
    if (!t.access_token) throw new WorkspaceError(502, 'WORKSPACE_FAILED');
    await env.DB!.prepare('UPDATE workspaces SET access_enc = ?, expires_at = ? WHERE person_id = ?')
      .bind(JSON.stringify(await seal(env, person, ACCESS, t.access_token)), Date.now() + (t.expires_in ?? 3600) * 1000, person).run();
    return t.access_token;
  } catch (e) {
    if (e instanceof WorkspaceError && e.code === 'WORKSPACE_RECONNECT') await env.DB!.prepare('DELETE FROM workspaces WHERE person_id = ?').bind(person).run();
    throw e;
  }
}

/*
 * Google refusing the app itself (the OAuth client is not marked as an AI agent's, or the MCP service is not enabled in
 * the project) is the same answer for every person and every read until someone changes that in the Cloud console, so
 * after one such answer this Worker stops asking for a while.
 */
const REFUSED_MS = 10 * 60_000;
let refusedUntil = 0;
/** Tests only: forget that Google refused the app. */
export const forgetMcpRefusal = (): void => { refusedUntil = 0; };

/** One read with the person's token. A kept token Google no longer takes is replaced once and the read tried again. */
async function withToken<T>(env: WorkspaceEnv, person: string, source: Source, run: (token: string) => Promise<T>): Promise<T> {
  if (!(await workspaceView(env, person)).sources.includes(source)) throw new WorkspaceError(409, 'WORKSPACE_NOT_CONNECTED');
  if (Date.now() < refusedUntil) throw new McpError(403, 'WORKSPACE_MCP_REFUSED');
  try {
    try { return await run(await accessToken(env, person)); }
    catch (e) { if (!(e instanceof McpError) || e.code !== 'WORKSPACE_RECONNECT') throw e; return await run(await accessToken(env, person, true)); }
  } catch (e) {
    // MCP said 401 to a token Google had just issued: it is the app Google refuses here, not this person's grant.
    if (e instanceof McpError && e.code === 'WORKSPACE_RECONNECT') { refusedUntil = Date.now() + REFUSED_MS; throw new McpError(403, 'WORKSPACE_MCP_REFUSED', e.reason); }
    if (e instanceof McpError && e.code === 'WORKSPACE_MCP_REFUSED') refusedUntil = Date.now() + REFUSED_MS;
    if (e instanceof McpError) console.error(JSON.stringify({ level: 'warn', event: 'workspace_mcp_failed', source, code: e.code, why: e.reason }));
    throw e;
  }
}

/* ─── the reads ─── */
const clip = (s: unknown, n: number): string => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? v as T[] : []);
export interface CalendarItem { readonly id: string; readonly title: string; readonly start: string; readonly end: string; readonly guests: number; readonly link?: string }
export interface MailItem { readonly id: string; readonly subject: string; readonly from: string; readonly at: string; readonly snippet: string; readonly body?: string; readonly link?: string }

export function calendar(env: WorkspaceEnv, person: string, fromMs: number, hours = 72, max = 20): Promise<CalendarItem[]> {
  return withToken(env, person, 'calendar', async (t) => {
    const at = (ms: number): string => new Date(ms).toISOString().slice(0, 19);
    const j = await callTool(env, t, 'calendar', 'list_events', { startTime: at(fromMs), endTime: at(fromMs + hours * 3_600_000), timeZone: 'UTC', orderBy: 'startTime', pageSize: Math.min(100, max) });
    return arr<{ id?: string; summary?: string; start?: { dateTime?: string; date?: string }; end?: { dateTime?: string; date?: string }; attendees?: unknown[]; htmlLink?: string; status?: string }>(j.events)
      .filter((e) => e.id && e.status !== 'cancelled').slice(0, max)
      .map((e) => ({ id: e.id!, title: clip(e.summary, 120) || '(no title)', start: e.start?.dateTime ?? e.start?.date ?? '', end: e.end?.dateTime ?? e.end?.date ?? '', guests: e.attendees?.length ?? 0, ...(e.htmlLink ? { link: e.htmlLink } : {}) }))
      .sort((a, b) => a.start.localeCompare(b.start));
  });
}

/** "Ada Lovelace <ada@x.org>" → "Ada Lovelace"; a bare address → its domain. Never an address. */
export const senderName = (from: string): string => {
  const name = clip(from.replace(/<[^>]*>/g, '').replace(/"/g, ''), 60);
  return name && !/^\S+@\S+$/.test(name) ? name : (from.match(/@([^\s>]+)/)?.[1] ?? '');
};
function senderOf(sender: string, names: unknown): string {
  const shown = arr<{ displayName?: string; emailAddress?: string }>(names).find((n) => n.displayName && n.emailAddress?.toLowerCase() === sender.toLowerCase())?.displayName;
  return senderName(shown ? `${shown} <${sender}>` : sender);
}
export const BODY_MAX = 12_000, BODIES_MAX = 60_000;
/** A mail's text with links and hidden characters out, at most BODY_MAX: links are tracking addresses and a model may not write one it did not read. */
export const bodyText = (text: string | undefined): string => plain(text ?? '')
  .replace(/\[(?:https?:\/\/|mailto:)[^\]]*\]|<(?:https?:\/\/|mailto:)[^>]*>|\((?:https?:\/\/|mailto:)[^)]*\)|(?:https?:\/\/|mailto:)\S+/gi, ' ')
  .replace(/\r/g, '').replace(/[ \t\f\v ]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, BODY_MAX);
/** All mails' text together kept under BODIES_MAX, newest first: an older mail past it keeps its preview only. */
export function withinBudget(list: readonly MailItem[]): MailItem[] {
  let left = BODIES_MAX;
  return list.map(({ body, ...m }) => {
    if (!body || left <= 0) return m;
    const kept = body.slice(0, left); left -= kept.length;
    return { ...m, body: kept };
  });
}

/** Messages since a time: headers and a snippet, and the whole text of the newest `bodies` of them. */
export function mail(env: WorkspaceEnv, person: string, query: string, sinceMs: number, max = 15, bodies = 0): Promise<MailItem[]> {
  return withToken(env, person, 'gmail', async (t) => {
    // One call, each thread's newest message only (THREAD_VIEW_SUMMARY). search_threads documents after: as a day, counted
    // from midnight in the mailbox's own time zone, so the day before (UTC) is asked for and the exact time is kept here.
    const day = new Date(sinceMs - 86_400_000).toISOString().slice(0, 10).replace(/-/g, '/');
    const j = await callTool(env, t, 'gmail', 'search_threads', { query: `${query} after:${day}`.trim(), view: 'THREAD_VIEW_SUMMARY', pageSize: Math.min(50, max) });
    // What Google held back (spam, suspected prompt injection, a data policy) is counted in the log, never read as "no mail" and never bypassed.
    const omitted = (j.omittedContent as { omittedReasonCounts?: unknown } | undefined)?.omittedReasonCounts;
    if (omitted) console.error(JSON.stringify({ level: 'info', event: 'workspace_mcp_omitted', omitted }));
    type Msg = { id?: string; subject?: string; sender?: string; date?: string; snippet?: string; viewUrl?: string; addressDisplayNames?: unknown };
    const when = (m: Msg): number => Date.parse(m.date ?? '');
    const found = arr<{ id?: string; messages?: Msg[] }>(j.threads)
      .map((th) => ({ thread: th.id, m: arr<Msg>(th.messages).at(-1) }))
      .filter((x): x is { thread: string | undefined; m: Msg } => !!x.m?.id && !(when(x.m) < sinceMs)).slice(0, max);
    // The whole text through the same server (get_thread, PLAIN_TEXT). A mail whose text does not come keeps its preview.
    const texts = await Promise.all(found.map(({ thread, m }, i) => (i < bodies && thread
      ? callTool(env, t, 'gmail', 'get_thread', { threadId: thread, messageFormat: 'PLAIN_TEXT' })
        .then((th) => { const one = arr<Msg & { plaintextBody?: string }>(th.messages).find((x) => x.id === m.id); return one ? bodyText(one.plaintextBody) : ''; })
        .catch((error: unknown) => { console.error(JSON.stringify({ level: 'warn', event: 'workspace_mail_body_failed', code: error instanceof McpError ? error.code : 'unknown' })); return ''; })
      : Promise.resolve(''))));
    return withinBudget(found.map(({ m }, i) => ({ id: m.id!, subject: clip(m.subject, 160), from: senderOf(m.sender ?? '', m.addressDisplayNames), at: Number.isNaN(when(m)) ? '' : new Date(when(m)).toISOString(), snippet: clip(m.snippet, 300), ...(texts[i] ? { body: texts[i] } : {}), ...(m.viewUrl ? { link: m.viewUrl } : {}) })));
  });
}

/** What comes round on a calendar: titles that appear at least twice (case and spacing aside), most often first, at most three. */
export function recurring(items: readonly CalendarItem[]): string[] {
  const seen = new Map<string, { title: string; n: number }>();
  for (const { title } of items) {
    const key = title.toLowerCase().replace(/\s+/g, ' ').trim();
    if (!key || title === '(no title)') continue;
    const was = seen.get(key);
    seen.set(key, { title: was?.title ?? title.trim(), n: (was?.n ?? 0) + 1 });
  }
  return [...seen.values()].filter((x) => x.n >= 2).sort((a, b) => b.n - a.n).slice(0, 3).map((x) => x.title);
}

const LATER_S = 14 * 86_400;
/** "Not now" to the agent's ask: it does not ask again for a while. */
export const workspaceLater = (env: WorkspaceEnv, person: string): Promise<void> => hold(env.DB!, 'gwait:' + person, 1, LATER_S);
/** Whether the agent still has Google to ask for: it can be done here, is not done, and the person has not said later. */
export async function missionOpen(env: WorkspaceEnv, person: string): Promise<boolean> {
  if (!workspaceOn(env) || !offered(env).length) return false;
  if ((await workspaceView(env, person)).connected) return false;
  return !(await held(env.DB!, 'gwait:' + person));
}
