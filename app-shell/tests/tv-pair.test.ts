import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { tv, TV_CODE_S, tvCors, tvPreflight, type TvSess } from '../src/tv/tv.js';
import { tvFrameViewer } from '../src/tv/frame.js';
import { mcp } from '../src/connector/mcp.js';
import { pages } from '../src/page/bundle.js';
import { hear } from '../src/hear/hear.js';
import { account } from '../src/account/auth.js';
import { held } from '../src/account/held.js';
import { d1 } from './d1.js';
import { floorPage } from './floor.js';

/*
 * Tiffin TV's pairing (Step 2, src/tv/tv.ts): the set asks for a 4-digit code and its own secrets; a signed-in phone
 * claims the code; the paired set may list and play that person's Mine, the phone commands it and sees what it plays, and
 * the play frame opens for the set's own frame key (src/tv/frame.ts) — never for anyone else.
 */
const ORIGIN = 'https://staging.tiffin.club';
const hex = (t: string): string => createHash('sha256').update(t).digest('hex');

function bucket() {
  const kept = new Map<string, Uint8Array>(), enc = (s: string): Uint8Array => new TextEncoder().encode(s), dec = (b: Uint8Array): string => new TextDecoder().decode(b);
  const etag = (k: string): string => createHash('md5').update(kept.get(k)!).digest('hex');
  return {
    put: async (k: string, v: unknown) => { kept.set(k, v instanceof Uint8Array ? new Uint8Array(v) : v instanceof ArrayBuffer ? new Uint8Array(v) : enc(String(v))); return { etag: etag(k) }; },
    get: async (k: string) => { const o = kept.get(k); return o ? { size: o.byteLength, etag: etag(k), httpMetadata: {}, arrayBuffer: async () => o.slice().buffer, text: async () => dec(o), json: async () => JSON.parse(dec(o)), body: new Blob([o.slice()]).stream() } : null; },
    head: async (k: string) => (kept.has(k) ? { size: kept.get(k)!.byteLength } : null),
    list: async (o: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(o.prefix)).map((key) => ({ key, size: kept.get(key)!.byteLength, etag: etag(key) })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
  } as unknown as R2Bucket;
}

async function world() {
  const { db, raw } = d1(), env = { DB: db, R2: bucket(), APP_ORIGIN: ORIGIN, VAULT_SECRET: btoa(String.fromCharCode(...new Uint8Array(32).fill(7))) };
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  for (const p of ['Ana', 'Ben']) {
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, '', 0)").run(p, p + '@x', p + ' Long');
    raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(hex(`cookie-of-${p}-123456`), p, Date.now() + 3_600_000);
    raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', ?, 'c_1', ?)").run(hex(`${p}-Claude`.padEnd(32, '0')), p, Date.now() + 3_600_000);
  }
  let n = 0;
  const cookie = (p: string | null): Record<string, string> => (p ? { cookie: `tf_sess=cookie-of-${p}-123456` } : {});
  /** A request to the TV routes, by cookie (a person) or by bearer token (a TV). */
  const call = async (method: string, path: string, o: { who?: string | null; bearer?: string; body?: object } = {}): Promise<{ status: number; body: Record<string, unknown> }> => {
    const r = (await tv(new Request(ORIGIN + path, {
      method, headers: { 'x-tiffin': '1', 'content-type': 'application/json', ...cookie(o.who ?? null), ...(o.bearer ? { authorization: 'Bearer ' + o.bearer } : {}) },
      ...(o.body !== undefined ? { body: JSON.stringify(o.body) } : {}),
    }), env))!;
    return { status: r.status, body: await r.json() as Record<string, unknown> };
  };
  const pair = async () => (await call('POST', '/api/tv/pair')).body as { code: string; tv: string; token: string; frame: string };
  const ai = async (p: string, tool: string, args: object) => ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + `${p}-Claude`.padEnd(32, '0'), 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method: 'tools/call', params: { name: tool, arguments: args } }) }), env)).json()) as { result: { content: { text: string }[]; isError?: boolean } }).result;
  const put = async (p: string, title: string): Promise<string> => /id: (pg_[a-z0-9]+)/.exec((await ai(p, 'publish_page', { subject: title, title, html: floorPage(`<p>${title}</p>`) })).content[0]!.text)![1]!;
  /** Ana's TV, claimed. */
  const paired = async () => {
    const t = await pair();
    const c = await call('POST', '/api/tv/pair/claim', { who: 'Ana', body: { c: t.code } });
    expect(c.status).toBe(200);
    return t;
  };
  return { db, raw, env, call, pair, paired, put, ai };
}

describe('the gate asks for a code, and a signed-in phone claims it', () => {
  it('makes a 4-digit code, a tv session and two opaque secrets, kept ten minutes', async () => {
    const w = await world(), t = await w.pair();
    expect(t.code).toMatch(/^\d{4}$/);
    expect(t.tv).toMatch(/^tv_[A-Za-z0-9_-]{8,32}$/);
    expect(t.token.length).toBeGreaterThanOrEqual(16);
    expect(t.frame).not.toBe(t.token);
    const row = w.raw.prepare("SELECT expires_at FROM held WHERE key = ?").get('tv:code:' + t.code) as { expires_at: number };
    expect(row.expires_at).toBeLessThanOrEqual(Date.now() + TV_CODE_S * 1000);
    // Only the hashes of the secrets are kept.
    const sess = await held<TvSess>(w.db, 'tv:sess:' + t.tv);
    expect(JSON.stringify(sess)).not.toContain(t.token);
    expect(JSON.stringify(sess)).not.toContain(t.frame);
    expect(sess).toMatchObject({ userId: null, name: null, pairedAt: null });
  });

  it('refuses a stranger, a wrong code and a second claim of the same code', async () => {
    const w = await world(), t = await w.pair();
    expect((await w.call('POST', '/api/tv/pair/claim', { body: { c: t.code } })).status).toBe(401);
    expect((await w.call('POST', '/api/tv/pair/claim', { who: 'Ana', body: { c: '0000' === t.code ? '0001' : '0000' } })).body.error).toBe('NO_CODE');
    expect((await w.call('POST', '/api/tv/pair/claim', { who: 'Ana', body: { c: '12' } }))).toMatchObject({ status: 400, body: { error: 'BAD_CODE' } });
    const ok = await w.call('POST', '/api/tv/pair/claim', { who: 'Ana', body: { c: t.code } });
    expect(ok.status).toBe(200);
    expect(ok.body).toMatchObject({ ok: true, tv: t.tv, paired: true, user: { name: 'Ana Long' } });
    expect((await w.call('POST', '/api/tv/pair/claim', { who: 'Ben', body: { c: t.code } })).status).toBe(404);
  });

  it('refuses a claim without the app\'s own header (a form on another site cannot bind a TV)', async () => {
    const w = await world(), t = await w.pair();
    const r = (await tv(new Request(ORIGIN + '/api/tv/pair/claim', { method: 'POST', headers: { cookie: 'tf_sess=cookie-of-Ana-123456' }, body: JSON.stringify({ c: t.code }) }), w.env))!;
    expect(r.status).toBe(403);
  });
});

describe('the state is read by the TV (bearer) and its phone (cookie) alone', () => {
  it('tells a paired set who it is paired to, and no one else', async () => {
    const w = await world(), t = await w.paired();
    const byTv = await w.call('GET', `/api/tv/state?tv=${t.tv}`, { bearer: t.token });
    expect(byTv.body).toMatchObject({ ok: true, paired: true, user: { name: 'Ana Long' }, commands: [] });
    const byPhone = await w.call('GET', `/api/tv/state?tv=${t.tv}`, { who: 'Ana' });
    expect(byPhone.body).toMatchObject({ paired: true, user: { name: 'Ana Long' } });
    expect((await w.call('GET', `/api/tv/state?tv=${t.tv}`, { who: 'Ben' })).status).toBe(401);
    expect((await w.call('GET', `/api/tv/state?tv=${t.tv}`)).status).toBe(401);
    expect((await w.call('GET', `/api/tv/state?tv=${t.tv}`, { bearer: t.frame })).status).toBe(401);
    expect((await w.call('GET', '/api/tv/state?tv=tv_nosuchsession12', { bearer: t.token })).status).toBe(404);
  });

  it('is unpaired and nameless before the claim', async () => {
    const w = await world(), t = await w.pair();
    const s = await w.call('GET', `/api/tv/state?tv=${t.tv}`, { bearer: t.token });
    expect(s.body).toMatchObject({ paired: false, user: null });
  });
});

describe('the phone commands the TV it claimed', () => {
  it('queues a command for the TV since its last sequence, and no one else may send one', async () => {
    const w = await world(), t = await w.paired(), page = await w.put('Ana', 'Paper boats');
    expect((await w.call('POST', '/api/tv/command', { who: 'Ana', body: { tv: t.tv, kind: 'next' } })).body).toEqual({ ok: true, seq: 1 });
    expect((await w.call('POST', '/api/tv/command', { who: 'Ana', body: { tv: t.tv, kind: 'openPage', page } })).body).toEqual({ ok: true, seq: 2 });
    expect((await w.call('POST', '/api/tv/command', { who: 'Ben', body: { tv: t.tv, kind: 'next' } })).status).toBe(404);
    expect((await w.call('POST', '/api/tv/command', { body: { tv: t.tv, kind: 'next' } })).status).toBe(401);
    expect((await w.call('POST', '/api/tv/command', { who: 'Ana', body: { tv: t.tv, kind: 'explode' } })).status).toBe(400);
    // A command names only a page the person may see; another's private page is not one.
    const bens = await w.put('Ben', 'Ben private');
    expect((await w.call('POST', '/api/tv/command', { who: 'Ana', body: { tv: t.tv, kind: 'openPage', page: bens } })).status).toBe(404);
    // The TV reads the queue by its bearer token, each once, and the phone never gets the commands back.
    const tv1 = await w.call('GET', `/api/tv/state?tv=${t.tv}&after=0`, { bearer: t.token });
    expect((tv1.body.commands as { seq: number; kind: string; page?: string }[]).map((c) => [c.seq, c.kind, c.page])).toEqual([[1, 'next', undefined], [2, 'openPage', page]]);
    expect(((await w.call('GET', `/api/tv/state?tv=${t.tv}&after=2`, { bearer: t.token })).body.commands as unknown[])).toEqual([]);
    expect((await w.call('GET', `/api/tv/state?tv=${t.tv}`, { who: 'Ana' })).body.commands).toEqual([]);
  });

  it('refuses a command for a TV that is not yet claimed, or made by another', async () => {
    const w = await world(), t = await w.pair();
    expect((await w.call('POST', '/api/tv/command', { who: 'Ana', body: { tv: t.tv, kind: 'next' } })).status).toBe(404);
  });
});

describe('the TV lists the public Lounge and, once paired, that person\'s Mine', () => {
  it('reads Mine by the paired TV\'s bearer token alone', async () => {
    const w = await world(), t = await w.pair(), boats = await w.put('Ana', 'Paper boats'), bens = await w.put('Ben', 'Ben private');
    expect((await w.call('GET', '/api/tv/feed?tab=mine')).status).toBe(401);
    // Unpaired: no Mine, even with a valid TV token.
    expect((await w.call('GET', '/api/tv/feed?tab=mine', { bearer: t.token })).status).toBe(403);
    await w.call('POST', '/api/tv/pair/claim', { who: 'Ana', body: { c: t.code } });
    const mine = await w.call('GET', '/api/tv/feed?tab=mine', { bearer: t.token });
    expect(mine.status).toBe(200);
    const ids = (mine.body.pages as { id: string }[]).map((p) => p.id);
    expect(ids).toContain(boats);
    expect(ids).not.toContain(bens);
    expect((await w.call('GET', '/api/tv/feed?tab=mine', { bearer: t.frame })).status).toBe(401);
  });

  it('gives the Lounge to anyone, paired or not', async () => {
    const w = await world(), t = await w.pair(), boats = await w.put('Ana', 'Paper boats');
    w.raw.prepare('UPDATE pages SET lounge_at = ? WHERE id = ?').run(Date.now(), boats);
    const r = await w.call('GET', '/api/tv/feed?tab=lounge', { bearer: t.token });
    expect(r.status).toBe(200);
    expect((r.body.pages as { id: string; cover?: string; changed?: number }[]).find((p) => p.id === boats)).toMatchObject({ id: boats });
  });
});

describe('the TV says what it plays, and a new revision of the page is seen', () => {
  it('keeps the playing page and its revision, and refuses one the TV may not see', async () => {
    const w = await world(), t = await w.paired(), boats = await w.put('Ana', 'Paper boats'), bens = await w.put('Ben', 'Ben private');
    expect((await w.call('POST', '/api/tv/playing', { body: { pageId: boats } })).status).toBe(401);
    expect((await w.call('POST', '/api/tv/playing', { bearer: t.token, body: { pageId: bens } })).status).toBe(404);
    const on = await w.call('POST', '/api/tv/playing', { bearer: t.token, body: { pageId: boats } });
    expect(on.body).toMatchObject({ ok: true, playing: { id: boats, title: 'Paper boats', paused: false } });
    const rev1 = (on.body.playing as { rev: string }).rev;
    expect((await w.call('GET', `/api/tv/state?tv=${t.tv}`, { who: 'Ana' })).body.playing).toMatchObject({ id: boats, paused: false, rev: rev1 });
    // The pause the TV reports is the pause the phone reads.
    await w.call('POST', '/api/tv/playing', { bearer: t.token, body: { pageId: boats, paused: true } });
    expect((await w.call('GET', `/api/tv/state?tv=${t.tv}`, { who: 'Ana' })).body.playing).toMatchObject({ paused: true });
    // Ana's agent sends a new revision of the page: the next read carries another revision.
    const up = await w.ai('Ana', 'update_page', { id: boats, html: floorPage('<p>dusk</p>'), change_description: 'Dusk' });
    expect(up.isError).toBeFalsy();
    const rev2 = ((await w.call('GET', `/api/tv/state?tv=${t.tv}`, { bearer: t.token })).body.playing as { rev: string }).rev;
    expect(rev2).not.toBe(rev1);
  });

  it('an unpaired TV plays the public Lounge alone', async () => {
    const w = await world(), t = await w.pair(), boats = await w.put('Ana', 'Paper boats');
    expect((await w.call('POST', '/api/tv/playing', { bearer: t.token, body: { pageId: boats } })).status).toBe(404);
    w.raw.prepare('UPDATE pages SET lounge_at = ? WHERE id = ?').run(Date.now(), boats);
    expect((await w.call('POST', '/api/tv/playing', { bearer: t.token, body: { pageId: boats } })).status).toBe(200);
  });
});

describe('the paired TV\'s frame key opens its person\'s page to play', () => {
  it('stands for the person only once the TV is claimed, and never with the bearer token', async () => {
    const w = await world(), t = await w.pair();
    expect(await tvFrameViewer(w.env, t.frame)).toBeNull();
    await w.call('POST', '/api/tv/pair/claim', { who: 'Ana', body: { c: t.code } });
    expect(await tvFrameViewer(w.env, t.frame)).toEqual({ tv: t.tv, userId: 'Ana' });
    expect(await tvFrameViewer(w.env, t.token)).toBeNull();
    expect(await tvFrameViewer(w.env, t.frame.slice(0, -2) + 'xx')).toBeNull();
    expect(await tvFrameViewer(w.env, null)).toBeNull();
  });

  it('plays Mine by tvk, with the app framing it and the packaged set\'s file:// origin allowed; without it, 404', async () => {
    const w = await world(), t = await w.paired(), boats = await w.put('Ana', 'Paper boats');
    const at = async (q: string, headers: Record<string, string> = {}): Promise<Response> => (await pages(new Request(`${ORIGIN}/play/${boats}${q}`, { headers }), w.env))!;
    const refused = await at('');
    expect(refused.status).toBe(404);
    const r = await at(`?tvk=${encodeURIComponent(t.frame)}`);
    expect(r.status).toBe(200);
    const csp = r.headers.get('content-security-policy') ?? '';
    expect(csp).toContain('sandbox allow-scripts allow-pointer-lock');
    expect(csp).toContain(`frame-ancestors ${ORIGIN} file:`);
    expect(await r.text()).toContain('Paper boats');
    // A person signed in in the app is framed by the app origin alone, as before.
    const byCookie = await at('', { cookie: 'tf_sess=cookie-of-Ana-123456' });
    expect(byCookie.status).toBe(200);
    expect(byCookie.headers.get('content-security-policy')!.endsWith(`frame-ancestors ${ORIGIN}`)).toBe(true);
    expect(byCookie.headers.get('content-security-policy')).not.toContain('file:');
    // A Lounge page played by anyone: the app origin alone too.
    w.raw.prepare('UPDATE pages SET lounge_at = ? WHERE id = ?').run(Date.now(), boats);
    const lounge = await at('');
    expect(lounge.status).toBe(200);
    expect(lounge.headers.get('content-security-policy')!.endsWith(`frame-ancestors ${ORIGIN}`)).toBe(true);
  });
});

describe('the packaged TV\'s file:// origin may ask this API without cookies', () => {
  it('answers a null-origin preflight for the TV routes alone, never with credentials', () => {
    const pre = (path: string, origin: string | null = 'null', method = 'OPTIONS') => tvPreflight(new Request(ORIGIN + path, { method, headers: origin ? { origin } : {} }));
    const p = pre('/api/tv/state');
    expect(p?.status).toBe(204);
    expect(p?.headers.get('access-control-allow-origin')).toBe('null');
    expect(p?.headers.get('access-control-allow-headers')).toContain('authorization');
    expect(p?.headers.get('access-control-allow-credentials')).toBeNull();
    for (const path of ['/api/feed', '/api/pages/pg_0123456789ab', '/api/hear', '/api/hear/done']) expect(pre(path)?.status, path).toBe(204);
    // Anything else, or another site, is not answered here.
    expect(pre('/api/asks')).toBeNull();
    expect(pre('/api/me')).toBeNull();
    expect(pre('/api/tv/state', 'https://evil.example')).toBeNull();
    expect(pre('/api/tv/state', 'https://staging.tiffin.club')).toBeNull();
    expect(pre('/api/tv/state', 'null', 'GET')).toBeNull();
  });

  it('writes the CORS header on the answer as it goes out, and leaves a sibling\'s or a browser\'s answer as it is', () => {
    const ans = (): Response => Response.json({ ok: true }, { headers: { 'cache-control': 'no-store' } });
    const out = tvCors(new Request(ORIGIN + '/api/tv/state', { headers: { origin: 'null' } }), ans());
    expect(out.headers.get('access-control-allow-origin')).toBe('null');
    expect(out.headers.get('vary')).toBe('Origin');
    expect(out.headers.get('access-control-allow-credentials')).toBeNull();
    const plain = tvCors(new Request(ORIGIN + '/api/tv/state'), ans());
    expect(plain.headers.get('access-control-allow-origin')).toBeNull();
    const other = tvCors(new Request(ORIGIN + '/api/me', { headers: { origin: 'null' } }), ans());
    expect(other.headers.get('access-control-allow-origin')).toBeNull();
    const had = new Response('{}', { headers: { 'access-control-allow-origin': 'https://hermes.tiffin.club' } });
    expect(tvCors(new Request(ORIGIN + '/api/feed', { headers: { origin: 'null' } }), had).headers.get('access-control-allow-origin')).toBe('https://hermes.tiffin.club');
  });
});

describe('the TV hears with its bearer token, and a sign-in on the way to the pair page comes back to it', () => {
  it('gives a paired TV a Scribe token by its bearer token alone', async () => {
    const w = await world(), t = await w.paired();
    const asked: string[] = [];
    const fetcher = (async (input: RequestInfo | URL) => { asked.push(String(input)); return Response.json({ token: 'sutkn_1' }); }) as typeof fetch;
    const henv = { DB: w.db, ELEVENLABS_API_KEY: 'k', HEAR_DAY_SECONDS: '6000', HEAR_HOLD_SECONDS: '60' };
    const post = async (authorization?: string): Promise<number> => ((await hear(new Request(ORIGIN + '/api/hear', { method: 'POST', headers: { 'x-tiffin': '1', ...(authorization ? { authorization } : {}) }, body: '{}' }), henv, fetcher))!).status;
    expect(await post()).toBe(401);
    expect(await post('Bearer ' + t.token)).toBe(200);
    expect(asked[0]).toContain('max_session_duration_seconds=60');
  });

  it('keeps /tv/pair?c=XXXX as the place a sign-in returns to, and nothing else of that shape', async () => {
    const { db } = d1(), jar = new Map<string, string>();
    const aenv = { DB: db, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase' };
    const step = async (method: string, path: string, body?: object): Promise<Response> => {
      const r = (await account(new Request(ORIGIN + path, { method, headers: { 'x-tiffin': '1', 'content-type': 'application/json', cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') }, ...(body ? { body: JSON.stringify(body) } : {}) }), aenv))!;
      for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v !== undefined) jar.set(k!, v); }
      return r;
    };
    await step('GET', '/api/me');
    expect((await step('POST', '/auth/test?then=' + encodeURIComponent('/tv/pair?c=4829'), {})).status).toBe(200);
    expect((await step('POST', '/api/age', { year: 1990 })).status).toBe(200);
    const joined = await (await step('POST', '/api/join', {})).json() as { then?: string };
    expect(joined.then).toBe('/tv/pair?c=4829');
    // A path outside what a sign-in may return to is dropped.
    jar.clear();
    await step('GET', '/api/me');
    await step('POST', '/auth/test?then=' + encodeURIComponent('/tv/pair?c=12'), {});
    await step('POST', '/api/age', { year: 1990 });
    const other = await (await step('POST', '/api/join', {})).json() as { then?: string };
    expect(other.then).toBeUndefined();
  });
});
