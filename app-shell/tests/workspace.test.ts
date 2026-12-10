import { afterEach, describe, expect, it, vi } from 'vitest';
import { listConnections, setConnection } from '../src/connector/connections.js';
import { workspaceCallback, workspaceStart, workspaceToken } from '../src/connector/workspace.js';
import { d1 } from './d1.js';

/*
 * Owner 12-10: Google MCP never connected. tiffin asks Google for Calendar, Drive and Gmail read access (offline, one
 * consent), keeps what Google granted, proves the connection with one call to Google's own MCP server, and lists it
 * with a switch like the apps. Google's MCP refuses a client not marked as an AI agent's: that comes back as its own
 * answer ("REFUSED"), not as a sign-in that failed.
 */
const VAULT = btoa('v'.repeat(32));
const SCOPE = { calendar: 'https://www.googleapis.com/auth/calendar.events.readonly', drive: 'https://www.googleapis.com/auth/drive.readonly', gmail: 'https://www.googleapis.com/auth/gmail.readonly' };
afterEach(() => vi.unstubAllGlobals());

function world(extra: Record<string, string> = {}) {
  const { db, raw } = d1();
  raw.exec("INSERT INTO people (id, email, created_at) VALUES ('g_111', 'a@x.y', 1), ('g_222', 'b@x.y', 1)");
  const env = { DB: db, APP_ORIGIN: 'https://staging.tiffin.club', VAULT_SECRET: VAULT, GOOGLE_CLIENT_ID: 'login-id', GOOGLE_CLIENT_SECRET: 's', ...extra };
  return { env, raw };
}
type Reply = { token?: Record<string, unknown>; sub?: string; mcp?: { status: number; body: unknown } };
const google = (r: Reply): string[] => {
  const seen: string[] = [];
  vi.stubGlobal('fetch', async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url instanceof Request ? url.url : url);
    seen.push(u + (init?.body ? ' ' + String(init.body) : ''));
    if (u.startsWith('https://oauth2.googleapis.com/token')) return Response.json(r.token ?? { access_token: 'at', refresh_token: 'rt', expires_in: 3600, scope: `openid email ${SCOPE.calendar} ${SCOPE.drive}` });
    if (u.startsWith('https://openidconnect.googleapis.com/v1/userinfo')) return Response.json({ sub: r.sub ?? '111', email: 'a@x.y' });
    if (u.startsWith('https://calendarmcp.googleapis.com/')) {
      const m = r.mcp ?? { status: 200, body: { jsonrpc: '2.0', id: 1, result: { structuredContent: { events: [] } } } };
      return Response.json(m.body, { status: m.status });
    }
    return new Response('no', { status: 404 });
  });
  return seen;
};
const stateOf = (url: string): string => new URL(url).searchParams.get('state')!;
const back = (state: string, extra = ''): URL => new URL(`https://staging.tiffin.club/auth/google/workspace/callback?state=${state}&code=c${extra}`);

describe('connecting Google Workspace', () => {
  it('asks for Calendar, Drive and Gmail with offline access, for the account already signed in', async () => {
    const { env } = world();
    const q = new URL(await workspaceStart(env, 'g_111', 'a@x.y')).searchParams;
    expect(q.get('scope')!.split(' ')).toEqual(['openid', 'email', SCOPE.calendar, SCOPE.drive, SCOPE.gmail]);
    expect(q.get('access_type')).toBe('offline');
    expect(q.get('login_hint')).toBe('a@x.y');
    expect(q.get('redirect_uri')).toBe('https://staging.tiffin.club/auth/google/workspace/callback');
    expect(q.get('code_challenge_method')).toBe('S256');
  });
  it('comes back to the host it left from: Hermes\'s own callback is a redirect URI Google must be told of', async () => {
    const { env } = world({ APP_ORIGIN: 'https://hermes.tiffin.club' });
    expect(new URL(await workspaceStart(env, 'g_111', 'a@x.y')).searchParams.get('redirect_uri')).toBe('https://hermes.tiffin.club/auth/google/workspace/callback');
  });
  it('uses the AI-agent client when there is one: Google\'s MCP servers refuse any other', async () => {
    const { env } = world({ GOOGLE_AGENT_CLIENT_ID: 'agent-id', GOOGLE_AGENT_CLIENT_SECRET: 'as' });
    expect(new URL(await workspaceStart(env, 'g_111', 'a@x.y')).searchParams.get('client_id')).toBe('agent-id');
  });
  it('keeps what Google granted, proves it with one MCP call, and lists it with a switch', async () => {
    const { env, raw } = world(); const seen = google({});
    const state = stateOf(await workspaceStart(env, 'g_111', 'a@x.y'));
    expect(await workspaceCallback(env, back(state), 'g_111')).toBe('ok');
    expect(seen.some((s) => s.startsWith('https://calendarmcp.googleapis.com/mcp/v1self'))).toBe(true);
    expect(await listConnections(env, 'g_111')).toEqual([{ id: 'google', name: 'Google', on: true }]);
    await setConnection(env, 'g_111', 'google', false);
    expect(await listConnections(env, 'g_111')).toEqual([{ id: 'google', name: 'Google', on: false }]);
    // Never in the clear: the tokens are sealed.
    const row = raw.prepare('SELECT access_enc, refresh_enc FROM google_grants').get() as { access_enc: string; refresh_enc: string };
    expect(JSON.parse(row.access_enc)).toHaveProperty('ct');
    expect(row.access_enc + row.refresh_enc).not.toMatch(/"at"|"rt"/);
  });
  it('Google\'s MCP refusing the app is told apart from the person\'s sign-in failing', async () => {
    const { env } = world(); google({ mcp: { status: 403, body: { jsonrpc: '2.0', id: 1, error: { code: -32000, message: 'client is not an AI agent' } } } });
    expect(await workspaceCallback(env, back(stateOf(await workspaceStart(env, 'g_111', 'a@x.y'))), 'g_111')).toBe('REFUSED');
    expect(await listConnections(env, 'g_111')).toEqual([{ id: 'google', name: 'Google', on: false, fix: 'reconnect' }]);
  });
  it('refuses another Google account than the signed-in one, and keeps nothing', async () => {
    const { env, raw } = world(); google({ sub: '222' });
    expect(await workspaceCallback(env, back(stateOf(await workspaceStart(env, 'g_111', 'a@x.y'))), 'g_111')).toBe('WRONG_ACCOUNT');
    expect(raw.prepare('SELECT COUNT(*) AS n FROM google_grants').get()).toEqual({ n: 0 });
  });
  it('keeps nothing when no product was granted, or the person said no, or the state is someone else\'s', async () => {
    const { env, raw } = world();
    google({ token: { access_token: 'at', refresh_token: 'rt', expires_in: 3600, scope: 'openid email' } });
    expect(await workspaceCallback(env, back(stateOf(await workspaceStart(env, 'g_111', 'a@x.y'))), 'g_111')).toBe('NO_SCOPE');
    expect(await workspaceCallback(env, back(stateOf(await workspaceStart(env, 'g_111', 'a@x.y')), '&error=access_denied'), 'g_111')).toBe('DENIED');
    expect(await workspaceCallback(env, back(stateOf(await workspaceStart(env, 'g_111', 'a@x.y'))), 'g_222')).toBe('STATE_INVALID');
    expect(raw.prepare('SELECT COUNT(*) AS n FROM google_grants').get()).toEqual({ n: 0 });
  });
  it('renews an access token that is about to end, and opens it only for its own person', async () => {
    const { env, raw } = world(); google({});
    await workspaceCallback(env, back(stateOf(await workspaceStart(env, 'g_111', 'a@x.y'))), 'g_111');
    expect(await workspaceToken(env, 'g_111')).toBe('at');
    raw.exec('UPDATE google_grants SET expires_at = 1');
    const seen = google({ token: { access_token: 'at2', expires_in: 3600 } });
    expect(await workspaceToken(env, 'g_111')).toBe('at2');
    expect(seen.some((s) => /grant_type=refresh_token/.test(s))).toBe(true);
    await expect(workspaceToken(env, 'g_222')).rejects.toThrow();
  });
  it('without a vault, Google is not offered', async () => {
    const { env } = world({ VAULT_SECRET: '' });
    expect(await listConnections(env, 'g_111')).toEqual([]);
  });
  it('before it is connected, Google is offered as a row that starts the connection', async () => {
    const { env } = world();
    expect(await listConnections(env, 'g_111')).toEqual([{ id: 'google', name: 'Google', on: false, fix: 'connect' }]);
  });
});
