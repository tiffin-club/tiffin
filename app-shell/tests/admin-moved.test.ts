import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import worker from '../src/worker.js';
import { d1 } from './d1.js';

/*
 * The owner's admin left the app origin for admin.tiffin.club (admin-worker/, its own Worker behind Cloudflare Access).
 * The user-facing Worker answers 404 to the old paths for everyone; the admin Worker is the only thing that holds the
 * panel, and it never fails open: Access JWT verification first (team domain and AUD required), then the operator
 * whitelist (ckiwon7@gmail.com and support@tiffin.club), then x-tiffin: 1 and an audit_log row for every change.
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

describe('admin-worker is its own Worker and fails closed', () => {
  const toml = read('admin-worker/wrangler.toml');
  const auth = read('admin-worker/src/auth.js');
  const index = read('admin-worker/src/index.js');
  const actions = read('admin-worker/src/actions.js');

  it('is a separate Worker on staging data, with admin.tiffin.club as its custom domain', () => {
    expect(toml).toMatch(/^name = "tiffin-admin"/m);
    expect(toml).toMatch(/pattern = "admin\.tiffin\.club"\s*\n\s*custom_domain = true/);
    expect(toml).toMatch(/database_name = "tiffin-staging"[\s\S]*?database_id = "c5b1876d-64ad-4d3a-a615-5308e183a6a4"/);
    expect(toml).toMatch(/bucket_name = "tiffin-staging"/);
    expect(toml).not.toMatch(/migrations_dir/);
  });

  it('names both operators on the whitelist: the owner and support@tiffin.club', () => {
    expect(toml).toMatch(/ADMIN_EMAILS = "ckiwon7@gmail\.com,support@tiffin\.club"/);
    expect(auth).toMatch(/export const DEFAULT_ADMIN_EMAILS = 'ckiwon7@gmail\.com,support@tiffin\.club'/);
  });

  it('verifies the Access JWT itself: team domain and AUD required, iss/aud/exp/RS256/signature checked', () => {
    expect(auth).toMatch(/if \(!team \|\| !aud\) return \{ ok: false, status: 503, code: 'ACCESS_NOT_CONFIGURED' \}/);
    expect(auth).toMatch(/Cf-Access-Jwt-Assertion/);
    expect(auth).not.toMatch(/Cf-Access-Authenticated-User-Email/);
    expect(auth).toMatch(/header\.alg !== 'RS256'/);
    expect(auth).toMatch(/iss !== team/);
    expect(auth).toMatch(/auds\.includes\(aud\)/);
    expect(auth).toMatch(/claims\.exp \* 1000/);
    expect(auth).toMatch(/crypto\.subtle\.verify\('RSASSA-PKCS1-v1_5'/);
    expect(auth).toMatch(/\/cdn-cgi\/access\/certs/);
    expect(auth).toMatch(/DEFAULT_ADMIN_EMAILS/);
  });

  it('gates in order: Access, whitelist, x-tiffin on every change, audit_log on every act', () => {
    const iAccess = index.indexOf('verifyAccess(request, env');
    const iWhitelist = index.indexOf('adminEmailsOf(env).includes(actor)');
    const iHeader = index.indexOf("request.headers.get('x-tiffin') !== '1'");
    const iAction = index.indexOf('applyAct(env, actor, body, now)');
    expect(iAccess).toBeGreaterThan(0);
    expect(iWhitelist).toBeGreaterThan(iAccess);
    expect(iHeader).toBeGreaterThan(iWhitelist);
    expect(iAction).toBeGreaterThan(iHeader);
    // Every act that changes anything writes one audit_log row.
    const acts = actions.match(/await audit\(db, \{/g) ?? [];
    expect(acts.length).toBe(12); // invite, decide, appeal, upload, starter, knob, look, lounge, trash/untrash, pin/unpin
    expect(actions).toMatch(/INSERT INTO audit_log \(at, actor, role, action, target, before, after, place\)/);
  });

  it('runs its tests in the same npm test the PR and the release run', () => {
    const scripts = (JSON.parse(read('app-shell/package.json')) as { scripts: Record<string, string> }).scripts;
    expect(scripts.test).toContain('node --test ../admin-worker/tests/worker.test.mjs');
  });
});
