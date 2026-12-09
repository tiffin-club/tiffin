import { afterEach, describe, expect, it, vi } from 'vitest';
import { workspace } from '../src/workspace/routes.js';
import { calendar, forgetMcpRefusal, mail, offered, sourcesOf, withinBudget, bodyText, workspaceView, recurring, type WorkspaceEnv } from '../src/workspace/workspace.js';
import { answerIn, callTool, McpError, resultOf } from '../src/workspace/mcp.js';
import { seal } from '../src/model/vault.js';
import { hold } from '../src/account/held.js';
import { d1 } from './d1.js';

const ORIGIN = 'https://staging.tiffin.club';
const SECRET = btoa('0123456789abcdef0123456789abcdef');
const env = (db: D1Database, more: Partial<WorkspaceEnv> = {}): WorkspaceEnv => ({ DB: db, APP_ORIGIN: ORIGIN, VAULT_SECRET: SECRET, GOOGLE_CLIENT_ID: 'login-id', GOOGLE_CLIENT_SECRET: 's', GOOGLE_AGENT_CLIENT_ID: 'agent-id', GOOGLE_AGENT_CLIENT_SECRET: 's2', ...more });

function person(raw: ReturnType<typeof d1>['raw'], email = 'kiwon@example.com'): void {
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', ?, 'Kiwon', '', 1)").run(email);
}
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); forgetMcpRefusal(); });

describe('google workspace: what is offered', () => {
  it('Calendar always; Gmail only where its restricted scope is switched on', () => {
    expect(offered(env({} as D1Database))).toEqual(['calendar']);
    expect(offered(env({} as D1Database, { GOOGLE_GMAIL: 'on' }))).toEqual(['calendar', 'gmail']);
    expect(sourcesOf(env({} as D1Database), 'gmail, calendar,calendar,drive')).toEqual(['calendar']);
  });
});

describe('google workspace: the wire to Google’s MCP servers (ported from Campsite)', () => {
  it('reads the answer to its id from JSON or from an event stream', () => {
    expect(answerIn('{"jsonrpc":"2.0","id":1,"result":{"a":1}}', 'application/json', 1)).toMatchObject({ result: { a: 1 } });
    expect(answerIn('event: message\ndata: {"id":1,"result":{"b":2}}\n\n', 'text/event-stream', 1)).toMatchObject({ result: { b: 2 } });
  });
  it('an empty result is zero items, not an error; a tool error is told apart from an admin block', () => {
    expect(resultOf({})).toEqual({});
    expect(() => resultOf({ isError: true, content: [{ type: 'text', text: 'AdminPolicyBlock' }] })).toThrowError(expect.objectContaining({ code: 'WORKSPACE_MCP_BLOCKED' }));
    expect(() => resultOf({ resultType: 'input_required' })).toThrowError(expect.objectContaining({ code: 'WORKSPACE_MCP_APPROVAL' }));
  });
  it('a refusal of the app is never read as the person’s token gone bad, and a 429 is tried once more', async () => {
    const f = vi.fn().mockResolvedValueOnce(new Response('{}', { status: 429 })).mockResolvedValueOnce(Response.json({ id: 1, result: { structuredContent: { ok: 1 } } }));
    vi.stubGlobal('fetch', f);
    expect(await callTool({}, 't', 'calendar', 'list_events', {})).toEqual({ ok: 1 });
    expect(f).toHaveBeenCalledTimes(2);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ id: 1, error: { message: 'x' } }, { status: 403 })));
    await expect(callTool({}, 't', 'calendar', 'list_events', {})).rejects.toBeInstanceOf(McpError);
  });
  it('mail text loses links and stays inside its budget', () => {
    expect(bodyText('read https://track.example/x?id=1 now')).toBe('read now');
    const big = Array.from({ length: 8 }, (_, i) => ({ id: String(i), subject: 's', from: 'f', at: '', snippet: '', body: 'x'.repeat(12_000) }));
    const kept = withinBudget(big);
    expect(kept.reduce((n, m) => n + (m.body?.length ?? 0), 0)).toBe(60_000);
    expect(kept[7]).not.toHaveProperty('body');
  });
});

describe('google workspace: connecting', () => {
  const go = async (e: WorkspaceEnv, path: string, cookie?: string, init: RequestInit = {}) =>
    (await workspace(new Request(ORIGIN + path, { ...init, headers: { ...(cookie ? { cookie } : {}), 'x-tiffin': '1' } }), e))!;

  it('is off without a vault or a Google client, and asks a signed-out visitor to sign in', async () => {
    const { db } = d1();
    expect((await go(env(db, { VAULT_SECRET: '' }), '/auth/workspace/start?connect=calendar')).headers.get('location')).toContain('workspace=OFF');
    expect((await go(env(db), '/auth/workspace/start?connect=calendar')).headers.get('location')).toContain('workspace=SIGN_IN');
    expect((await go(env(db), '/api/workspace')).status).toBe(401);
  });

  it('a callback nobody started, or one finished by someone else, connects nothing', async () => {
    const { db, raw } = d1();
    person(raw);
    await hold(db, 'wsstate:abc', { person: 'p2', verifier: 'v', nonce: 'n', client: 'agent', sources: ['calendar'] }, 600);
    const r = await workspace(new Request(ORIGIN + '/auth/workspace/callback?state=abc&code=c'), env(db));
    expect(r!.headers.get('location')).toBe(ORIGIN + '/?workspace=STATE_INVALID');
    expect(raw.prepare('SELECT count(*) AS n FROM workspaces').get()).toEqual({ n: 0 });
  });

  it('the status carries no token, and a grant sealed under a lost secret is no connection', async () => {
    const { db, raw } = d1();
    person(raw);
    const sealed = JSON.stringify(await seal(env(db), 'p1', 'google:refresh', 'refresh-token'));
    raw.prepare("INSERT INTO workspaces (person_id, email, scopes, refresh_enc, client, connected_at) VALUES ('p1', 'kiwon@example.com', ?, ?, 'agent', 1)")
      .run(JSON.stringify(['openid', 'https://www.googleapis.com/auth/calendar.events.readonly']), sealed);
    const lost = await workspaceView(env(db, { VAULT_SECRET: btoa('another-secret-another-secret-0000') }), 'p1');
    expect(lost).toMatchObject({ connected: false, sources: [] });
    const ok = await workspaceView(env(db), 'p1');
    expect(ok).toEqual({ connected: true, email: 'kiwon@example.com', sources: ['calendar'], offered: ['calendar'] });
    expect(JSON.stringify(ok)).not.toContain('refresh');
  });
});

describe('google workspace: reading', () => {
  async function connected(scopes: string[]) {
    const { db, raw } = d1();
    person(raw);
    const e = env(db);
    raw.prepare("INSERT INTO workspaces (person_id, email, scopes, refresh_enc, access_enc, expires_at, client, connected_at) VALUES ('p1', 'k@e.com', ?, ?, ?, ?, 'agent', 1)")
      .run(JSON.stringify(scopes), JSON.stringify(await seal(e, 'p1', 'google:refresh', 'r')), JSON.stringify(await seal(e, 'p1', 'google:access', 'live')), Date.now() + 3_600_000);
    return { e, raw };
  }
  const CAL = 'https://www.googleapis.com/auth/calendar.events.readonly', GMAIL = 'https://www.googleapis.com/auth/gmail.readonly';

  it('Calendar: titles, times and a guest count, never a guest’s address; cancelled events are left out', async () => {
    const { e } = await connected([CAL]);
    const sent: Request[] = [];
    vi.stubGlobal('fetch', vi.fn(async (u: string, init: RequestInit) => {
      sent.push(new Request(u, init));
      return Response.json({ id: 1, result: { structuredContent: { events: [
        { id: 'b', summary: 'Standup', start: { dateTime: '2026-12-10T09:00:00Z' }, end: { dateTime: '2026-12-10T09:15:00Z' }, attendees: [{ email: 'a@x' }, { email: 'b@x' }] },
        { id: 'a', summary: 'Flight to Jeju', start: { date: '2026-12-09' }, end: { date: '2026-12-10' } },
        { id: 'c', summary: 'Gone', status: 'cancelled', start: { date: '2026-12-09' } },
      ] } } });
    }));
    const items = await calendar(e, 'p1', Date.parse('2026-12-09T00:00:00Z'));
    expect(items.map((i) => i.id)).toEqual(['a', 'b']);
    expect(items[1]).toMatchObject({ title: 'Standup', guests: 2 });
    expect(JSON.stringify(items)).not.toContain('@x');
    expect(sent[0]!.url).toBe('https://calendarmcp.googleapis.com/mcp/v1self');
    expect(sent[0]!.headers.get('authorization')).toBe('Bearer live');
    expect(sent[0]!.headers.get('mcp-name')).toBe('list_events');
  });

  it('a source the person did not grant is not read, and nothing is sent to Google', async () => {
    const { e } = await connected([CAL]);
    const f = vi.fn(); vi.stubGlobal('fetch', f);
    await expect(mail(e, 'p1', '', 0)).rejects.toMatchObject({ code: 'WORKSPACE_NOT_CONNECTED' });
    expect(f).not.toHaveBeenCalled();
  });

  it('Gmail: sender as a display name, never an address; what Google held back is not read as “no mail”', async () => {
    const { e } = await connected([GMAIL]);
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ id: 1, result: { structuredContent: {
      threads: [{ id: 't1', messages: [{ id: 'm1', subject: 'Your order', sender: 'ship@shop.com', date: '2026-12-09T08:00:00Z', snippet: 'It shipped', addressDisplayNames: [{ emailAddress: 'ship@shop.com', displayName: 'Shop' }] }] }],
      omittedContent: { omittedReasonCounts: { SPAM: 2 } },
    } } })));
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const items = await mail(e, 'p1', 'in:inbox', Date.parse('2026-12-08T00:00:00Z'));
    expect(items).toEqual([{ id: 'm1', subject: 'Your order', from: 'Shop', at: '2026-12-09T08:00:00.000Z', snippet: 'It shipped' }]);
    expect(log).toHaveBeenCalledWith(expect.stringContaining('workspace_mcp_omitted'));
  });

  it('Google refusing the app (a 401 on a fresh token) stops further asks for a while, and is not “reconnect”', async () => {
    const { e } = await connected([CAL]);
    const f = vi.fn(async (u: string) => (String(u).includes('oauth2') ? Response.json({ access_token: 'new', expires_in: 3600 }) : Response.json({ id: 1, error: { message: 'invalid token' } }, { status: 401 })));
    vi.stubGlobal('fetch', f);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(calendar(e, 'p1', 0)).rejects.toMatchObject({ code: 'WORKSPACE_MCP_REFUSED' });
    const calls = f.mock.calls.length;
    await expect(calendar(e, 'p1', 0)).rejects.toMatchObject({ code: 'WORKSPACE_MCP_REFUSED' });
    expect(f.mock.calls.length).toBe(calls);
  });
});

describe('google workspace: what keeps coming back', () => {
  const at = (title: string, day: number) => ({ id: title + day, title, start: `2026-12-${String(day).padStart(2, '0')}T09:00:00Z`, end: '', guests: 0 });
  it('a title that comes round at least twice is a candidate, most often first; one-offs and untitled are not', () => {
    const items = [at('Standup', 1), at('Piano', 2), at('Standup', 3), at('Standup', 4), at('Piano', 9), at('Dentist', 5), at('(no title)', 6), at('(no title)', 7)];
    expect(recurring(items)).toEqual(['Standup', 'Piano']);
  });
  it('is at most three, and the same title in another case or with spaces counts once', () => {
    const items = ['a', 'b', 'c', 'd'].flatMap((t) => [at(t + ' x', 1), at(t.toUpperCase() + ' X ', 2)]);
    expect(recurring(items)).toHaveLength(3);
  });
});
