import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import worker from '../src/worker.js';
import { beat } from '../src/beat/beat.js';
import { METEO } from './assets.js';
import { d1 } from './d1.js';

/*
 * /api/health answers anyone, so it says only what the release workflows read (release) and whether the system beat
 * (ok). How it beat and the C-Side day are the admin's, on admin.tiffin.club (admin-worker/). The app origin's old
 * /admin, /admin/app.js and /api/admin answer 404 to everyone.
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
  it('the old /api/admin, /admin and /admin/app.js are 404 here, even for an admin', async () => {
    const w = world();
    await beat({ DB: w.db, RELEASE: 'abc' }, async () => Response.json(METEO));
    for (const path of ['/api/admin', '/admin', '/admin/app.js']) {
      const r = await worker.fetch(new Request(STAGING + path, { headers: { cookie: 'tf_sess=tok1tok1tok1tok1', 'x-tiffin': '1' } }), w.env);
      expect(r.status).toBe(404);
    }
    const post = await worker.fetch(new Request(STAGING + '/api/admin', { method: 'POST', headers: { cookie: 'tf_sess=tok1tok1tok1tok1', 'x-tiffin': '1', 'content-type': 'application/json' }, body: JSON.stringify({ key: 'makes_per_day', value: 500 }) }), w.env);
    expect(post.status).toBe(404);
  });
});
