import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import worker from '../src/worker.js';
import { beat } from '../src/beat/beat.js';
import { METEO } from './assets.js';
import { d1 } from './d1.js';

/*
 * /api/health answers anyone, so it says only what the release workflows read (release) and whether the system beat
 * (ok). How it beat and the C-Side day (seconds used, the cap, which use is stopped) are the admin's, on /api/admin.
 */
const STAGING = 'https://staging.tiffin.club';
function world() {
  const { db, raw } = d1();
  raw.prepare('INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, \'\', 1)').run('g_1', 'owner@x.example', 'A');
  raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(createHash('sha256').update('tok1tok1tok1tok1').digest('hex'), 'g_1', Date.now() + 3_600_000);
  const cside = { fetch: async () => Response.json({}) } as unknown as Fetcher;
  const env = { DB: db, APP_ORIGIN: STAGING, RELEASE: 'abc', CSIDE: cside, CSIDE_DAY_SECONDS: '7200', ADMIN_EMAILS: 'owner@x.example', ASSETS: {} as Fetcher } as never;
  return { db, env };
}

describe('/api/health', () => {
  it('tells anyone the release and whether it beat, and nothing more', async () => {
    const w = world();
    await beat({ DB: w.db, RELEASE: 'abc' }, async () => Response.json(METEO));
    const r = await worker.fetch(new Request(STAGING + '/api/health'), w.env);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true, release: 'abc' });
  });
  it('the beat and the C-Side day are on /api/admin, for an admin', async () => {
    const w = world();
    await beat({ DB: w.db, RELEASE: 'abc' }, async () => Response.json(METEO));
    const r = await worker.fetch(new Request(STAGING + '/api/admin', { headers: { cookie: 'tf_sess=tok1tok1tok1tok1', 'x-tiffin': '1' } }), w.env);
    expect(await r.json()).toMatchObject({ release: 'abc', beat: { ok: true, release: 'abc' }, cside: { perDay: 7200 } });
    const out = await worker.fetch(new Request(STAGING + '/api/admin', { headers: { 'x-tiffin': '1' } }), w.env);
    expect(out.status).toBe(404);
  });
});
