import { afterEach, describe, expect, it, vi } from 'vitest';
import worker from '../src/worker.js';
import { testLoginOn } from '../src/gate.js';
import { ASSETS, METEO } from './assets.js';

const ask = (path: string, init: RequestInit = {}) => new Request('https://staging.tiffin.club' + path, init);
const env = { STAGING_PASS: 'river stone lantern', APP_ORIGIN: 'https://staging.tiffin.club', GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'secret', ASSETS };

describe('staging opens like production, signed in with Google', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('the app and its pages answer without a phrase, kept out of search engines', async () => {
    vi.stubGlobal('fetch', async () => Response.json(METEO));
    for (const p of ['/', '/play/weather']) {
      const r = await worker.fetch(ask(p), env);
      expect(r.status).toBe(200);
      expect(r.headers.get('x-robots-tag')).toBe('noindex');
    }
  });
  it('production is not marked noindex', async () => {
    const r = await worker.fetch(new Request('https://app.tiffin.club/'), { APP_ORIGIN: 'https://app.tiffin.club', ASSETS });
    expect(r.status).toBe(200);
    expect(r.headers.get('x-robots-tag')).toBeNull();
  });
  it('the old phrase door is gone', async () => {
    const r = await worker.fetch(ask('/gate', { method: 'POST', body: new URLSearchParams({ pass: env.STAGING_PASS }) }), env);
    expect(r.headers.get('set-cookie')).toBeNull();
  });
  it('says which commit it runs, to anyone, so a release can promote what staging verified', async () => {
    const r = await worker.fetch(ask('/api/health'), { ...env, RELEASE: 'abc1234' } as never);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true, release: 'abc1234' });
  });
  it('the test sign-in runs only on a twin without Google, never on the production origin', () => {
    expect(testLoginOn(env)).toBe(false);
    expect(testLoginOn({ STAGING_PASS: 'x', APP_ORIGIN: 'http://localhost:8790' })).toBe(true);
    expect(testLoginOn({ APP_ORIGIN: 'https://staging.tiffin.club' })).toBe(false);
    expect(testLoginOn({ STAGING_PASS: 'x', APP_ORIGIN: 'https://app.tiffin.club' })).toBe(false);
  });
});
