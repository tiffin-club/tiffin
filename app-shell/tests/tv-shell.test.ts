import { describe, expect, it } from 'vitest';
import { handle } from '../src/core.js';
import { playHeaders } from '../src/play/serve.js';
import { shellCsp } from '../src/shell.js';
import { d1 } from './d1.js';

/*
 * Tiffin TV at the app origin: /tv (and anything under it, /tv/pair) is the TV's own shell page (web/tv.html → dist/tv.html),
 * served under the app's same policy — nothing of the CSP is loosened, and the sandboxed pages it frames are still this
 * origin's alone. Every other path still goes home. And the app origin hears (/api/hear), what /tv's 🎤 말하기 needs: the
 * same route the agent version had (src/hear/hear.ts), mapped here; dark where no key or day is set.
 */
const ORIGIN = 'https://staging.tiffin.club';
const TV = '<!doctype html><html lang="ko"><div id="tv-root"></div><script type="module" src="/assets/tv-abc.js"></script></html>';
const ask = (path: string, env: unknown, init: RequestInit = {}) => handle(new Request(ORIGIN + path, { headers: { 'x-tiffin': '1' }, redirect: 'manual', ...init }), env as never);

const assetsOf = (found = true) => ({
  fetch: async (input: RequestInfo | URL): Promise<Response> => {
    const path = new URL(input instanceof Request ? input.url : String(input)).pathname;
    if (path === '/') return new Response('<!doctype html><div id="root"></div>', { headers: { 'content-type': 'text/html' } });
    if (path === '/tv' && found) return new Response(TV, { headers: { 'content-type': 'text/html' } });
    if (path.startsWith('/assets/')) return new Response('/* asset */', { headers: { 'content-type': 'text/javascript' } });
    return new Response('Not found', { status: 404 });
  },
});

describe('the TV shell is served at /tv under the app\'s own policy', () => {
  it('answers /tv and /tv/pair with tv.html, same-origin scripts only, framed by nobody, microphone for the app itself', async () => {
    const env = { DB: d1().db, APP_ORIGIN: ORIGIN, ASSETS: assetsOf() };
    for (const path of ['/tv', '/tv/pair?c=4829', '/tv/anything']) {
      const r = await ask(path, env);
      expect(r.status, path).toBe(200);
      expect(await r.text(), path).toContain('<div id="tv-root"></div>');
      const csp = r.headers.get('content-security-policy') ?? '';
      expect(csp, path).toBe(shellCsp(ORIGIN));
      expect(csp).toContain(`script-src ${ORIGIN}/assets/ ${ORIGIN}/look.js;`);
      expect(csp).toContain('frame-src \'self\'');
      expect(csp).toContain('connect-src \'self\'');
      expect(csp).toContain('wss://api.elevenlabs.io');
      expect(csp).toContain("frame-ancestors 'none'");
      expect(csp).not.toContain('sandbox allow-scripts');
      expect(r.headers.get('permissions-policy')).toContain('microphone=(self)');
      expect(r.headers.get('cache-control')).toBe('no-cache');
    }
  });

  it('does not loosen what a playing page is given: still sandboxed with no same-origin, framed by the app origin alone', () => {
    const csp = playHeaders(ORIGIN).get('content-security-policy') ?? '';
    expect(csp).toContain('sandbox allow-scripts allow-pointer-lock');
    expect(csp).not.toContain('allow-same-origin');
    expect(csp).toContain(`frame-ancestors ${ORIGIN}`);
    expect(csp).toContain("connect-src blob: data:");
  });

  it('says 404 where the build carries no tv.html, and sends every other path home as before', async () => {
    expect((await ask('/tv', { DB: d1().db, APP_ORIGIN: ORIGIN, ASSETS: assetsOf(false) })).status).toBe(404);
    const r = await ask('/somewhere', { DB: d1().db, APP_ORIGIN: ORIGIN, ASSETS: assetsOf() });
    expect(r.status).toBe(302);
    expect(r.headers.get('location')).toBe(ORIGIN + '/');
    expect((await ask('/api/nothing', { DB: d1().db, APP_ORIGIN: ORIGIN, ASSETS: assetsOf() })).status).toBe(404);
  });
});

describe('the app origin hears, so the TV can speak', () => {
  const env = (over: Record<string, unknown> = {}) => ({ DB: d1().db, APP_ORIGIN: ORIGIN, ASSETS: assetsOf(), ...over });

  it('answers GET /api/hear where the worker has the key and the day, and 404 NOT_HERE where it has neither', async () => {
    const on = await ask('/api/hear', env({ ELEVENLABS_API_KEY: 'k', HEAR_DAY_SECONDS: '6000', HEAR_HOLD_SECONDS: '60' }));
    expect(on.status).toBe(200);
    expect(await on.json()).toEqual({ ok: true });
    const off = await ask('/api/hear', env());
    expect(off.status).toBe(404);
    expect(await off.json()).toEqual({ error: 'NOT_HERE' });
  });

  it('asks a token only of someone signed in: a TV with no session gets 401 SIGN_IN, not a token', async () => {
    const r = await ask('/api/hear', env({ ELEVENLABS_API_KEY: 'k', HEAR_DAY_SECONDS: '6000', HEAR_HOLD_SECONDS: '60' }), { method: 'POST', headers: { 'content-type': 'application/json', 'x-tiffin': '1' }, body: '{}' });
    expect(r.status).toBe(401);
    expect(await r.json()).toEqual({ error: 'SIGN_IN' });
  });
});
