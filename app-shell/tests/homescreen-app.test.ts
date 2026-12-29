import { parseHTML } from 'linkedom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { followsTheWork, manifestFor, mayPin, STAYED_MS } from '../web/src/homescreen.js';

/* What the app's page says of the work on stage to a Home Screen, as the person goes on from the one its link opened. */
const ID = 'pg_0123456789ab';

describe('what the page says follows the person', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
  it('an address names a work\'s manifest, with the key it came by, and any other address none', () => {
    expect(manifestFor(`?p=${ID}`)).toBe(`/manifest.webmanifest?p=${ID}`);
    expect(manifestFor(`?p=${ID}&k=g1.a`)).toBe(`/manifest.webmanifest?p=${ID}&k=g1.a`);
    for (const q of ['', `?at=${ID}`, '?p=weather', '?p=../x']) expect(manifestFor(q), q).toBeNull();
  });
  it('tiffin\'s own at once, then the work they stay with; a turn past one asks for nothing', async () => {
    vi.useFakeTimers();
    const run = async () => {
      const { document } = parseHTML(`<!doctype html><html><head><meta name="apple-mobile-web-app-title" content="First"><link rel="manifest" href="/first"><link rel="apple-touch-icon" href="/first.png"></head><body></body></html>`);
      const location = { search: '?p=pg_firstfirst00' }, history = { replaceState: (_: unknown, _u: string, to: string) => { location.search = to.slice(1); } }, asked: string[] = [];
      const g = { document, location, history, addEventListener: () => undefined, window: globalThis,
        fetch: async (u: string) => { asked.push(u); return new Response(JSON.stringify({ id: '/?p=' + ID, name: 'Paper boat', icons: [{ src: `/play/${ID}/~icon.png` }] }), { headers: { 'content-location': '/named' } }); } };
      for (const [k, v] of Object.entries(g)) vi.stubGlobal(k, v);
      const says = () => ['meta', 'link[rel="manifest"]', 'link[rel="apple-touch-icon"]'].map((q) => { const e = document.querySelector(q)!; return e.getAttribute('content') ?? e.getAttribute('href'); });
      followsTheWork();
      history.replaceState(null, '', '/?p=pg_passedpassed'); const passed = says();
      await vi.advanceTimersByTimeAsync(STAYED_MS / 2);
      history.replaceState(null, '', `/?p=${ID}`); await vi.advanceTimersByTimeAsync(STAYED_MS + 1); const stayed = says();
      history.replaceState(null, '', '/'); return { passed, stayed, left: says(), asked };
    };
    const TIFFIN = ['tiffin', '/manifest.webmanifest', '/apple-touch-icon.png'];
    expect(await run()).toEqual({ passed: TIFFIN, stayed: ['Paper boat', '/named', `/play/${ID}/~icon.png`], left: TIFFIN, asked: [`/manifest.webmanifest?p=${ID}`] });
  });
});

describe('a work is put on a Home Screen from the app', () => {
  const [SAFARI, INSIDE] = ['Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Mobile/15E148 Safari/604.1', 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 400.0'];
  it('where the browser can: an iPhone\'s own, one that offers it itself; not one inside another app, nor from an app already there', () => {
    expect(mayPin({ userAgent: SAFARI, standalone: false }, false, false)).toBe(true);
    expect(mayPin({ userAgent: 'Mozilla/5.0 (Linux; Android 16) Chrome/145 Mobile Safari/537.36' }, false, true)).toBe(true);
    expect(mayPin({ userAgent: 'Mozilla/5.0 (Linux; Android 16) Chrome/145 Mobile Safari/537.36' }, false, false)).toBe(false);
    expect(mayPin({ userAgent: INSIDE, standalone: false }, false, false)).toBe(false);
    expect(mayPin({ userAgent: SAFARI, standalone: true }, true, false)).toBe(false);
  });
});
