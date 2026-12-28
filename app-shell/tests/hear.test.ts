import { describe, expect, it } from 'vitest';
import { hear, holdsADay, type HearEnv } from '../src/hear/hear.js';
import { account } from '../src/account/auth.js';
import { d1 } from './d1.js';

// the owner 12-13: speech in the talk is heard on the server (ElevenLabs Scribe), never by the browser. A person may speak
// 100 minutes a day, at most one minute a hold; both are settings.
const ORIGIN = 'https://staging.tiffin.club';
async function signedIn(db: D1Database): Promise<string> {
  const env = { DB: db, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase' }, jar = new Map<string, string>();
  for (const [path, body] of [['/api/me'], ['/auth/test', {}], ['/api/age', { year: 1990 }], ['/api/join', {}]] as const) {
    const r = (await account(new Request(ORIGIN + path, { method: body ? 'POST' : 'GET', headers: { 'x-tiffin': '1', cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') }, ...(body ? { body: JSON.stringify(body) } : {}) }), env))!;
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); }
  }
  return [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
}

/** A stand-in ElevenLabs: answers a single-use token and remembers what it was asked. */
function scribe(ok = true) {
  const asked: { url: string; key: string | null }[] = [];
  const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
    asked.push({ url: String(input), key: new Headers(init?.headers).get('xi-api-key') });
    return ok ? Response.json({ token: 'sutkn_' + asked.length }) : new Response('{}', { status: 401 });
  }) as typeof fetch;
  return { asked, fetcher };
}

const setup = async (over: Partial<HearEnv> = {}, ok = true) => {
  const { db, raw } = d1(), sid = await signedIn(db), s = scribe(ok), clock = { now: Date.UTC(2026, 11, 24, 12) };
  const env: HearEnv = { DB: db, ELEVENLABS_API_KEY: 'k', HEAR_DAY_SECONDS: '6000', HEAR_HOLD_SECONDS: '60', ...over };
  const call = async (method: string, path: string, body?: unknown, cookie: string | null = sid) => {
    const r = (await hear(new Request(ORIGIN + path, { method, headers: { 'x-tiffin': '1', ...(cookie ? { cookie } : {}) }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) }), env, s.fetcher, () => clock.now))!;
    return { status: r.status, body: (await r.json()) as Record<string, unknown> };
  };
  const used = () => (raw.prepare("SELECT COALESCE(SUM(n), 0) AS n FROM spend WHERE key LIKE 'hear:%'").get() as { n: number }).n;
  return { call, used, asked: s.asked, clock };
};

describe('hearing: a single-use token for ElevenLabs Scribe, within the day', () => {
  it('says it is here only where the key and the day are set', async () => {
    expect((await (await setup()).call('GET', '/api/hear')).body).toEqual({ ok: true });
    expect((await (await setup({ ELEVENLABS_API_KEY: undefined })).call('GET', '/api/hear')).status).toBe(404);
    expect((await (await setup({ HEAR_DAY_SECONDS: undefined })).call('GET', '/api/hear')).status).toBe(404);
  });

  it('gives a token for one hold, the key never leaving the server, and keeps the hold against the day', async () => {
    const t = await setup();
    const r = await t.call('POST', '/api/hear', {});
    expect(r.status).toBe(200);
    expect(r.body.seconds).toBe(60);
    expect(JSON.stringify(r.body)).not.toContain('"k"');
    const url = new URL(String(r.body.url));
    expect(url.origin + url.pathname).toBe('wss://api.elevenlabs.io/v1/speech-to-text/realtime');
    expect(url.searchParams.get('token')).toBe('sutkn_1');
    expect(url.searchParams.get('audio_format')).toBe('pcm_16000');
    // The language is found by Scribe, not fixed here.
    expect(url.searchParams.has('language_code')).toBe(false);
    // ElevenLabs itself closes the hold at its seconds.
    expect(t.asked[0]!.url).toContain('/v1/single-use-token/realtime_scribe?max_session_duration_seconds=60');
    expect(t.asked[0]!.key).toBe('k');
    expect(t.used()).toBe(60);
  });

  it('refuses a stranger and a cross-site post', async () => {
    const t = await setup();
    expect((await t.call('POST', '/api/hear', {}, null)).status).toBe(401);
    const { db } = d1();
    const bare = await hear(new Request(ORIGIN + '/api/hear', { method: 'POST' }), { DB: db, ELEVENLABS_API_KEY: 'k', HEAR_DAY_SECONDS: '6000' }, scribe().fetcher);
    expect(bare!.status).toBe(403);
  });

  it('over the day: the last hold is what is left, then no token at all', async () => {
    const t = await setup({ HEAR_DAY_SECONDS: '150' });
    expect((await t.call('POST', '/api/hear', {})).body.seconds).toBe(60);
    expect((await t.call('POST', '/api/hear', {})).body.seconds).toBe(60);
    expect((await t.call('POST', '/api/hear', {})).body.seconds).toBe(30);
    const over = await t.call('POST', '/api/hear', {});
    expect(over.status).toBe(429);
    expect(over.body.error).toBe('HEAR_LIMIT');
    expect(t.asked).toHaveLength(3);
    expect(t.used()).toBe(150);
  });

  it('an empty hold gives its seconds back', async () => {
    const t = await setup();
    const { body } = await t.call('POST', '/api/hear', {});
    expect((await t.call('POST', '/api/hear/done', { id: body.id, seconds: 0 })).status).toBe(200);
    expect(t.used()).toBe(0);
  });

  it('a hold that ran past its minute is kept at the minute, and is settled once', async () => {
    const t = await setup();
    const { body } = await t.call('POST', '/api/hear', {});
    await t.call('POST', '/api/hear/done', { id: body.id, seconds: 900 });
    expect(t.used()).toBe(60);
    const short = await t.call('POST', '/api/hear', {});
    await t.call('POST', '/api/hear/done', { id: short.body.id, seconds: 4.2 });
    expect(t.used()).toBe(65);
    // Told again, it changes nothing.
    await t.call('POST', '/api/hear/done', { id: short.body.id, seconds: 0 });
    expect(t.used()).toBe(65);
  });

  it('when ElevenLabs refuses, the hold is given back', async () => {
    const t = await setup({}, false);
    const r = await t.call('POST', '/api/hear', {});
    expect(r.status).toBe(502);
    expect(t.used()).toBe(0);
  });

  it('uses a key that was pasted with a line break at its end, trimmed', async () => {
    const t = await setup({ ELEVENLABS_API_KEY: 'k-1\n' });
    await t.call('POST', '/api/hear', {});
    expect(t.asked[0]?.key).toBe('k-1');
  });

  it('says what ElevenLabs answered, so a key that cannot make tokens is seen at once', async () => {
    const t = await setup({}, false);
    const r = await t.call('POST', '/api/hear', {});
    expect(r.body).toMatchObject({ error: 'HEAR_DOWN', upstream: 401 });
  });

  // Pentest 12-24: done's seconds are the app's word, and the token stays good at ElevenLabs for its whole hold.
  it('gives back no more than the time that really passed since the token was given', async () => {
    const t = await setup();
    const { body } = await t.call('POST', '/api/hear', {});
    t.clock.now += 20_000;
    await t.call('POST', '/api/hear/done', { id: body.id, seconds: 0 });
    expect(t.used()).toBe(20);
    // A hold that says more than the clock saw is kept at what it says.
    const long = await t.call('POST', '/api/hear', {});
    t.clock.now += 3_000;
    await t.call('POST', '/api/hear/done', { id: long.body.id, seconds: 9 });
    expect(t.used()).toBe(29);
  });

  it('a loop of tokens settled at nothing ends: a day has so many holds, whatever was given back', async () => {
    const t = await setup({ HEAR_DAY_SECONDS: '120', HEAR_HOLD_SECONDS: '60' });
    expect(holdsADay(120, 60)).toBe(8);
    let given = 0, last = { status: 0, body: {} as Record<string, unknown> };
    for (let i = 0; i < 20; i++) {
      last = await t.call('POST', '/api/hear', {});
      if (last.status !== 200) break;
      given++;
      await t.call('POST', '/api/hear/done', { id: last.body.id, seconds: 0 });
    }
    expect(given).toBe(8);
    expect(last.status).toBe(429);
    expect(last.body.error).toBe('HEAR_LIMIT');
    expect(t.asked).toHaveLength(8);
    // The refused hold kept nothing against the day.
    expect(t.used()).toBe(0);
  });

  it('the owner\'s day (100 minutes, a minute a hold) has 400 holds; a hold ElevenLabs refused is not one of them', async () => {
    expect(holdsADay(6000, 60)).toBe(400);
    const t = await setup({ HEAR_DAY_SECONDS: '60', HEAR_HOLD_SECONDS: '60' }, false);
    for (let i = 0; i < 6; i++) expect((await t.call('POST', '/api/hear', {})).status).toBe(502);
  });
});
