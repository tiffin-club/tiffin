import { beforeEach, describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { hold } from '../src/account/held.js';
import { d1 } from './d1.js';

/* A place that is not open to everyone: the app shows, on the sign-in page itself, whose account came and how their ask stands. */
const O = 'https://staging.tiffin.club', DEV = 'device-of-somebody-new';
let env: Record<string, unknown>, raw: ReturnType<typeof d1>['raw'], db: D1Database;
beforeEach(async () => { ({ db, raw } = d1()); env = { DB: db, APP_ORIGIN: O, TWIN_PEOPLE: 'one@example.com' }; await hold(db, 'invite:' + DEV, { email: 'new@example.com', name: 'New', csrf: 'c' }, 3600); });
const call = async (path: string, init: RequestInit = {}, dev = DEV): Promise<Response> => (await account(new Request(O + path, { ...init, headers: { cookie: 'tf_dev=' + dev, 'x-tiffin': '1', ...(init.headers as Record<string, string> | undefined) } }), env as never))!;
const asking = async (dev?: string): Promise<unknown> => ((await (await call('/api/me', {}, dev)).json()) as { asking?: unknown }).asking;
const ask = (dev?: string, headers = {}): Promise<Response> => call('/api/invite', { method: 'POST', body: '{}', headers }, dev);

describe('asking to join', () => {
  it('is told as it stands: not asked, asked, let in, or not', async () => {
    expect(JSON.stringify(await asking())).toBe('{"email":"new@example.com","state":null}');
    expect(((await (await ask()).json()) as { asking: { state: string } }).asking.state).toBe('asked');
    for (const state of ['approved', 'rejected']) { raw.prepare('UPDATE invites SET state = ?').run(state); expect(JSON.stringify(await asking())).toBe(`{"email":"new@example.com","state":"${state}"}`); }
  });
  it('is remembered in that browser for a month, not for an hour', async () => {
    await ask();
    const row = raw.prepare("SELECT expires_at FROM held WHERE key = 'invite:" + DEV + "'").get() as { expires_at: number };
    expect(row.expires_at > Date.now() + 29 * 86_400_000).toBe(true);
  });
  it('twice changes nothing that was answered', async () => {
    await ask(); raw.prepare("UPDATE invites SET state = 'rejected'").run(); await ask();
    expect(JSON.stringify(await asking())).toBe('{"email":"new@example.com","state":"rejected"}');
  });
  it('is only for the browser Google has just answered, and only from the app', async () => {
    expect((await ask('another-browser')).status).toBe(401);
    expect(JSON.stringify(await asking('another-browser')) === undefined).toBe(true);
    expect((await ask(DEV, { 'x-tiffin': '' })).status).toBe(403);
    expect((raw.prepare('SELECT COUNT(*) AS n FROM invites').get() as { n: number }).n).toBe(0);
  });
});
