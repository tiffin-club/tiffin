import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import worker from '../src/worker.js';
import { d1 } from './d1.js';

/*
 * The owner's admin left the app origin for admin.tiffin.club, its own Worker in a repo of its own. The user-facing Worker
 * answers 404 to the old paths for everyone, and this repo neither holds nor deploys the admin.
 */
const root = new URL('../../', import.meta.url);
const read = (p: string): string => readFileSync(new URL(p, root), 'utf8');
const STAGING = 'https://staging.tiffin.club';

describe('the app origin carries no admin', () => {
  it('answers 404 to /admin, /admin/app.js and /api/admin for an admin session too', async () => {
    const { db, raw } = d1();
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_1', 'owner@x.example', 'A', '', 1)").run();
    const env = { DB: db, APP_ORIGIN: STAGING, ADMIN_EMAILS: 'owner@x.example', ASSETS: { fetch: async () => new Response('asset') } as unknown as Fetcher } as never;
    for (const path of ['/admin', '/admin/app.js', '/api/admin', '/admin/anything']) {
      const r = await worker.fetch(new Request(STAGING + path, { headers: { 'x-tiffin': '1' } }), env);
      expect(r.status, path).toBe(404);
    }
    const post = await worker.fetch(new Request(STAGING + '/api/admin', { method: 'POST', headers: { 'x-tiffin': '1', 'content-type': 'application/json' }, body: JSON.stringify({ key: 'makes_per_day', value: 500 }) }), env);
    expect(post.status).toBe(404);
    // The knob was not written.
    expect(raw.prepare("SELECT value FROM settings WHERE key = 'makes_per_day'").get()).toBeUndefined();
  });

  it('no longer routes to the admin module from src/worker.ts', () => {
    const src = read('app-shell/src/worker.ts');
    expect(src).not.toMatch(/from '\.\/admin\/routes\.js'/);
    expect(src).not.toMatch(/await admin\(/);
    expect(src).toMatch(/url\.pathname === '\/admin' \|\| url\.pathname\.startsWith\('\/admin\/'\) \|\| url\.pathname === '\/api\/admin'/);
  });
});

describe('the admin is deployed from its own repo alone', () => {
  it('is not in this repo, and no release here puts a Worker over it', () => {
    expect(existsSync(new URL('admin-worker', root))).toBe(false);
    for (const f of readdirSync(new URL('.github/workflows/', root))) expect(read('.github/workflows/' + f), f).not.toMatch(/admin-worker|tiffin-admin/);
  });
});
