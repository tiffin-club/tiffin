import { describe, expect, it } from 'vitest';
import worker from '../src/worker.js';
import { same, testLoginOn } from '../src/gate.js';
import { ASSETS } from './assets.js';

const ask = (path: string, init: RequestInit = {}) => new Request('https://staging.tiffin.club' + path, init);
const env = { STAGING_PASS: 'river stone lantern', APP_ORIGIN: 'https://staging.tiffin.club', ASSETS };

describe('staging is closed to anyone without its phrase', () => {
  it('production, which has no phrase, is not gated', async () => {
    const r = await worker.fetch(ask('/'), { ASSETS });
    expect(r.status).toBe(200);
  });
  it('without the cookie the app and its pages answer with the door', async () => {
    for (const p of ['/', '/play/first', '/api/feed', '/assets/index-abc.js']) expect((await worker.fetch(ask(p), env)).status).toBe(401);
  });
  it('a wrong phrase stays at the door; the right one sets a cookie that opens everything', async () => {
    const wrong = await worker.fetch(ask('/gate', { method: 'POST', body: new URLSearchParams({ pass: 'river stone' }) }), env);
    expect(wrong.status).toBe(401);
    const right = await worker.fetch(ask('/gate', { method: 'POST', body: new URLSearchParams({ pass: env.STAGING_PASS }) }), env);
    expect(right.status).toBe(303);
    const cookie = right.headers.get('set-cookie')!;
    expect(cookie).toMatch(/HttpOnly; Secure; SameSite=Lax/);
    expect(cookie).not.toContain(env.STAGING_PASS);
    const kept = cookie.split(';')[0]!;
    expect((await worker.fetch(ask('/', { headers: { cookie: kept } }), env)).status).toBe(200);
    expect((await worker.fetch(ask('/', { headers: { cookie: kept } }), { ...env, STAGING_PASS: 'a new phrase' })).status).toBe(401);
  });
  it('the doors outside apps must reach stay open', async () => {
    for (const p of ['/mcp', '/.well-known/oauth-authorization-server', '/oauth/token', '/auth/google/callback', '/auth/chatgpt/callback']) {
      expect((await worker.fetch(ask(p), env)).status).not.toBe(401);
    }
  });
  it('says which commit it runs, to anyone, so a release can promote what staging verified', async () => {
    const r = await worker.fetch(ask('/api/health'), { ...env, RELEASE: 'abc1234' } as never);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true, release: 'abc1234' });
  });
  it('the test sign-in exists only behind a gate and never on the production origin', () => {
    expect(testLoginOn(env)).toBe(true);
    expect(testLoginOn({ APP_ORIGIN: 'https://staging.tiffin.club' })).toBe(false);
    expect(testLoginOn({ STAGING_PASS: 'x', APP_ORIGIN: 'https://app.tiffin.club' })).toBe(false);
  });
  it('compares without an early exit', () => {
    expect(same('abc', 'abc')).toBe(true);
    expect(same('abc', 'abd')).toBe(false);
    expect(same('abc', 'abcd')).toBe(false);
  });
});
