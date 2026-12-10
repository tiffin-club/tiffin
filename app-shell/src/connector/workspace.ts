import { challengeOf, randomId } from '../account/google.js';
import { hold, take } from '../account/held.js';
import { open, seal, vaultOn, type Sealed, type VaultEnv } from '../model/vault.js';

/*
 * Google Workspace for a person's agent (owner 12-10), ported from Campsite (worker/workspace.ts, workspaceMcp.ts): the person
 * lets tiffin READ their Calendar, Drive and Gmail. One consent screen, offline access, the account that is signed in.
 *   GET /auth/google/workspace/start (signed in) → Google → GET /auth/google/workspace/callback → the app (?google=…)
 * - Google's MCP servers answer "invalid token" to a client not marked as an AI agent's, so where a deployment has that
 *   client (GOOGLE_AGENT_CLIENT_ID/_SECRET) Workspace is connected with it; the sign-in client is the fallback.
 * - Google's granular consent lets the person untick a product: only what was granted is kept.
 * - Gmail (and Drive's read scope) are "restricted": until Google's yearly security assessment, only the project's test
 *   users can allow them. That is a Google Cloud setting, not something this code can change.
 * - Tokens are sealed per person (vault.ts) and never leave the Worker. The connection is proved at once with one call to
 *   Google's own MCP server, so a refused app shows as such and not as a sign-in that "worked".
 * Reading into the agent is a later step; this one connects, keeps, renews and switches.
 */
export interface WorkspaceEnv extends VaultEnv {
  DB?: D1Database; APP_ORIGIN?: string; GOOGLE_CLIENT_ID?: string; GOOGLE_CLIENT_SECRET?: string;
  GOOGLE_AGENT_CLIENT_ID?: string; GOOGLE_AGENT_CLIENT_SECRET?: string; GOOGLE_MCP_BASE?: string;
}
export const PRODUCTS = {
  calendar: 'https://www.googleapis.com/auth/calendar.events.readonly',
  drive: 'https://www.googleapis.com/auth/drive.readonly',
  gmail: 'https://www.googleapis.com/auth/gmail.readonly',
} as const;
type Product = keyof typeof PRODUCTS;
const ORDER = Object.keys(PRODUCTS) as Product[];
const AUTH = 'https://accounts.google.com/o/oauth2/v2/auth', TOKEN = 'https://oauth2.googleapis.com/token', USERINFO = 'https://openidconnect.googleapis.com/v1/userinfo';
const ACCESS = 'google:access', REFRESH = 'google:refresh', EARLY_MS = 5 * 60_000, PROTOCOL = '2026-07-28';

interface Pending { person: string; verifier: string; client: 'agent' | 'login' }
interface Row { person_id: string; email: string; scopes: string; access_enc: string; refresh_enc: string; expires_at: number; status: 'ok' | 'reconnect' | 'refused'; use: number }
interface Tokens { access_token?: string; refresh_token?: string; expires_in?: number; scope?: string; error?: string }

/** The OAuth client Workspace is connected with: the AI-agent one when there is one. */
const clientOf = (env: WorkspaceEnv, kind?: 'agent' | 'login'): { id: string; secret: string; kind: 'agent' | 'login' } | null => {
  const agent = env.GOOGLE_AGENT_CLIENT_ID && env.GOOGLE_AGENT_CLIENT_SECRET ? { id: env.GOOGLE_AGENT_CLIENT_ID, secret: env.GOOGLE_AGENT_CLIENT_SECRET, kind: 'agent' as const } : null;
  const login = env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET ? { id: env.GOOGLE_CLIENT_ID, secret: env.GOOGLE_CLIENT_SECRET, kind: 'login' as const } : null;
  return kind === 'agent' ? agent : kind === 'login' ? login : agent ?? login;
};
export const workspaceOn = (env: WorkspaceEnv): boolean => Boolean(env.DB && vaultOn(env) && clientOf(env));
const redirectUri = (env: WorkspaceEnv): string => (env.APP_ORIGIN ?? '') + '/auth/google/workspace/callback';
const read = (env: WorkspaceEnv, person: string): Promise<Row | null> => env.DB!.prepare('SELECT * FROM google_grants WHERE person_id = ?').bind(person).first<Row>();

/** Where "connect Google" goes. The caller has checked the person is signed in. */
export async function workspaceStart(env: WorkspaceEnv, person: string, email: string): Promise<string> {
  const c = clientOf(env)!, state = randomId(24), verifier = randomId(48);
  await hold(env.DB!, 'wsstate:' + state, { person, verifier, client: c.kind } satisfies Pending, 600);
  const url = new URL(AUTH);
  url.search = new URLSearchParams({
    response_type: 'code', client_id: c.id, redirect_uri: redirectUri(env), scope: ['openid', 'email', ...ORDER.map((p) => PRODUCTS[p])].join(' '),
    state, code_challenge: await challengeOf(verifier), code_challenge_method: 'S256',
    access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true', login_hint: email,
  }).toString();
  return url.toString();
}

const tokenCall = async (env: WorkspaceEnv, kind: 'agent' | 'login', form: Record<string, string>): Promise<Tokens> => {
  const c = clientOf(env, kind);
  if (!c) throw new Error('NO_CLIENT');
  const r = await fetch(TOKEN, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, signal: AbortSignal.timeout(10_000), body: new URLSearchParams({ client_id: c.id, client_secret: c.secret, ...form }) });
  const t = await r.json().catch(() => ({})) as Tokens;
  if (!r.ok || !t.access_token) throw Object.assign(new Error(t.error ?? 'TOKEN'), { dead: /^invalid_grant$/.test(t.error ?? '') });
  return t;
};

const ENDPOINT = { calendar: 'calendarmcp', gmail: 'gmailmcp', drive: 'drivemcp' } as const;
export type McpProduct = keyof typeof ENDPOINT;

/**
 * One tool call on one product's MCP server, one request: Google's stateless Streamable HTTP, as Campsite measured it
 * (workspaceMcp.ts). The status is Google's; the result is the tool's structured content (or the JSON in its first text
 * block), null when there is none.
 */
export async function mcpCall(env: WorkspaceEnv, token: string, product: McpProduct, tool: string, args: Record<string, unknown>): Promise<{ status: number; result: Record<string, unknown> | null }> {
  const r = await fetch(env.GOOGLE_MCP_BASE ? `${env.GOOGLE_MCP_BASE}/${product}` : `https://${ENDPOINT[product]}.googleapis.com/mcp/v1self`, {
    method: 'POST', signal: AbortSignal.timeout(15_000),
    headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'mcp-protocol-version': PROTOCOL, 'mcp-method': 'tools/call', 'mcp-name': tool },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: tool, arguments: args, _meta: {
      'io.modelcontextprotocol/protocolVersion': PROTOCOL, 'io.modelcontextprotocol/clientInfo': { name: 'tiffin', version: '1' }, 'io.modelcontextprotocol/clientCapabilities': {} } } }),
  }).catch(() => null);
  if (!r) return { status: 0, result: null };
  const body = await r.text();
  const parse = (x: string): Record<string, unknown> | null => { try { return JSON.parse(x) as Record<string, unknown>; } catch { return null; } };
  // The answer is JSON, or an event stream whose `data:` lines hold it.
  const data = /event-stream/.test(r.headers.get('content-type') ?? '')
    ? body.split(/\r?\n\r?\n/).map((blk) => blk.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trimStart()).join('\n')).map(parse).find((j) => j?.id === 1) ?? null
    : parse(body);
  const res = data?.result as { structuredContent?: unknown; content?: { type?: string; text?: string }[]; isError?: boolean } | undefined;
  if (!r.ok || data?.error || res?.isError) return { status: r.ok ? 502 : r.status, result: null };
  const text = res?.content?.find((c) => c.type === 'text')?.text ?? '';
  return { status: r.status, result: res?.structuredContent && typeof res.structuredContent === 'object' ? res.structuredContent as Record<string, unknown> : parse(text) ?? {} };
}

/** What a read of Google's MCP says: fine, refused as an app, or the token ended. It only proves the connection. */
async function prove(env: WorkspaceEnv, token: string): Promise<'ok' | 'refused' | 'reconnect' | 'failed'> {
  const { status } = await mcpCall(env, token, 'calendar', 'list_events', { startTime: new Date().toISOString().slice(0, 19), endTime: new Date(Date.now() + 86_400_000).toISOString().slice(0, 19), timeZone: 'UTC', pageSize: 1 });
  return status >= 200 && status < 300 ? 'ok' : status === 401 ? 'reconnect' : status === 403 ? 'refused' : 'failed';
}

/** Back from Google: our own result code for the app, never Google's text. */
export async function workspaceCallback(env: WorkspaceEnv, url: URL, signedIn: string | null): Promise<string> {
  const saved = await take<Pending>(env.DB!, 'wsstate:' + (url.searchParams.get('state') ?? ''));
  // Only the person who started it finishes it: a callback link handed to someone else never connects their Google.
  if (!saved || signedIn !== saved.person) return 'STATE_INVALID';
  if (url.searchParams.get('error')) return 'DENIED';
  try {
    const t = await tokenCall(env, saved.client, { grant_type: 'authorization_code', code: url.searchParams.get('code') ?? '', code_verifier: saved.verifier, redirect_uri: redirectUri(env) });
    if (!t.refresh_token) return 'FAILED';
    const granted = new Set((t.scope ?? '').split(/\s+/));
    const products = ORDER.filter((p) => granted.has(PRODUCTS[p]));
    if (!products.length) return 'NO_SCOPE';
    // The account must be the one signed in: people.id is "g_" + Google's subject.
    const me = await (await fetch(USERINFO, { headers: { authorization: 'Bearer ' + t.access_token }, signal: AbortSignal.timeout(8_000) })).json().catch(() => null) as { sub?: string; email?: string } | null;
    if (!me?.sub || 'g_' + me.sub !== saved.person) return 'WRONG_ACCOUNT';
    const status = products.includes('calendar') ? await prove(env, t.access_token!) : 'ok';
    const now = Date.now();
    await env.DB!.prepare(`INSERT INTO google_grants (person_id, email, scopes, access_enc, refresh_enc, expires_at, status, use, connected_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
      ON CONFLICT(person_id) DO UPDATE SET email = excluded.email, scopes = excluded.scopes, access_enc = excluded.access_enc, refresh_enc = excluded.refresh_enc, expires_at = excluded.expires_at, status = excluded.status, connected_at = excluded.connected_at`)
      .bind(saved.person, (me.email ?? '').toLowerCase().slice(0, 200), JSON.stringify(products),
        JSON.stringify(await seal(env, saved.person, ACCESS, t.access_token!)), JSON.stringify(await seal(env, saved.person, REFRESH, t.refresh_token)),
        now + (t.expires_in ?? 3600) * 1000, status === 'failed' ? 'ok' : status, now).run();
    return status === 'refused' ? 'REFUSED' : status === 'reconnect' ? 'FAILED' : 'ok';
  } catch { return 'FAILED'; }
}

/** An access token for this person's own reads, renewed when it is about to end. A grant Google ended is marked, and asks for one tap. */
export async function workspaceToken(env: WorkspaceEnv, person: string, now = Date.now()): Promise<string> {
  const r = await read(env, person);
  if (!r) throw new Error('WORKSPACE_OFF');
  if (r.status === 'reconnect') throw new Error('WORKSPACE_RECONNECT');
  if (r.expires_at - now > EARLY_MS) { const t = await open(env, person, ACCESS, JSON.parse(r.access_enc) as Sealed); if (t) return t; }
  const old = await open(env, person, REFRESH, JSON.parse(r.refresh_enc) as Sealed);
  const mark = (): Promise<unknown> => env.DB!.prepare("UPDATE google_grants SET status = 'reconnect' WHERE person_id = ?").bind(person).run();
  if (!old) { await mark(); throw new Error('WORKSPACE_RECONNECT'); }
  try {
    // Which client made the grant is not kept: the AI-agent one first when there is one, then the sign-in one.
    const kinds: ('agent' | 'login')[] = clientOf(env, 'agent') ? ['agent', 'login'] : ['login'];
    let t: Tokens | null = null, dead = false;
    for (const k of kinds) { try { t = await tokenCall(env, k, { grant_type: 'refresh_token', refresh_token: old }); break; } catch (e) { dead = (e as { dead?: boolean }).dead === true; } }
    if (!t) { if (dead) await mark(); throw new Error(dead ? 'WORKSPACE_RECONNECT' : 'WORKSPACE_FAILED'); }
    await env.DB!.prepare('UPDATE google_grants SET access_enc = ?, expires_at = ? WHERE person_id = ?')
      .bind(JSON.stringify(await seal(env, person, ACCESS, t.access_token!)), now + (t.expires_in ?? 3600) * 1000, person).run();
    return t.access_token!;
  } catch (e) { throw e instanceof Error ? e : new Error('WORKSPACE_FAILED'); }
}

/** What the connections list shows of Google: not offered, to connect, working (on or off), or one tap to fix. */
export async function workspaceView(env: WorkspaceEnv, person: string): Promise<{ on: boolean; fix?: 'connect' | 'reconnect' } | null> {
  if (!workspaceOn(env)) return null;
  const r = await read(env, person);
  if (!r) return { on: false, fix: 'connect' };
  return r.status === 'ok' ? { on: r.use === 1 } : { on: false, fix: 'reconnect' };
}

export async function useWorkspace(env: WorkspaceEnv, person: string, use: boolean): Promise<void> {
  await env.DB!.prepare('UPDATE google_grants SET use = ? WHERE person_id = ?').bind(use ? 1 : 0, person).run();
}
