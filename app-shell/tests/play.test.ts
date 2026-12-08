import { describe, expect, it } from 'vitest';
import { bridgeModule } from '../scripts/build-bridge.mjs';
import { readFileSync } from 'node:fs';
import { withBridge } from '../src/play/bridge.js';
import { marked, MODEL_PAGE, modelPage, pictureHosts, picturesOf, playHeaders } from '../src/play/serve.js';
import { handle } from '../src/worker.js';

describe('a page plays sandboxed, with no way out but the bridge', () => {
  it('has no origin of its own, can call no server, and may be framed by the app alone', () => {
    const csp = playHeaders('https://app.tiffin.club').get('content-security-policy')!;
    expect(csp.startsWith('sandbox allow-scripts allow-pointer-lock;')).toBe(true);
    expect(csp).not.toMatch(/allow-(same-origin|top-navigation|popups|forms)/);
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain('connect-src blob: data:;');
    expect(csp).toContain('frame-ancestors https://app.tiffin.club');
  });
  it('a page a model wrote is marked by the server once, and shows no picture from the web but those the server read', () => {
    const site = '<!doctype html><html><head><meta name="tiffin-page" content="model" data-pictures="account-check.example"><title>s</title></head><body></body></html>';
    expect(modelPage(site)).toBe(true);
    const page = marked(site, ['images.club.example', 'evil"> <x']);
    expect(page.split('<meta name="tiffin-page"').length).toBe(2);
    expect(picturesOf(page)).toEqual(['images.club.example']);
    expect(marked(marked('<html><head></head></html>')).split(MODEL_PAGE).length).toBe(2);
    const tight = playHeaders('https://app.test', picturesOf(page)).get('content-security-policy')!;
    expect(tight).toContain('img-src data: blob: https://i.ytimg.com https://images.club.example;');
    expect(tight).toContain('media-src data: blob:;');
    expect(playHeaders('https://app.test').get('content-security-policy')).toContain('img-src data: blob: https:;');
    expect(pictureHosts(Array.from({ length: 30 }, (_, i) => `https://h${i}.example/a.jpg`)).length).toBe(12);
    expect(pictureHosts(['https://10.0.0.8/a.jpg', 'http://plain.example/a.jpg'])).toEqual([]);
  });
  it('the bridge goes inside <head>, after the doctype', () => {
    const out = withBridge('<!doctype html><html><head><title>x</title></head><body></body></html>');
    expect(out.startsWith('<!doctype html><html><head><script>')).toBe(true);
    expect(withBridge('<p>bare</p>').endsWith('<p>bare</p>')).toBe(true);
  });
  it('the bridge served is the bridge source as it stands', () => {
    expect(readFileSync(new URL('../src/play/bridge.gen.ts', import.meta.url), 'utf8')).toBe(bridgeModule());
  });
});

describe('the app serves it', () => {
  const get = (path: string, dest = 'iframe'): Promise<Response> => handle(new Request('https://app.tiffin.club' + path, { headers: { 'sec-fetch-dest': dest } }));
  it('plays a page framed by the app, with the bridge and the sandbox', async () => {
    const r = await get('/play/first');
    expect(r.status).toBe(200);
    expect(r.headers.get('content-security-policy')).toContain('sandbox allow-scripts');
    // Cached for the frame, it is not reused for a tab that opens the same address.
    expect(r.headers.get('vary')).toBe('Sec-Fetch-Dest');
    expect(await r.text()).toContain('tiffin:"open"');
  });
  it('a page opened by itself is sent to the app', async () => {
    const r = await get('/play/first', 'document');
    expect(r.status).toBe(302);
    expect(r.headers.get('location')).toBe('https://app.tiffin.club/');
  });
  it('a page it does not hold is not found, and the app page frames only its own pages', async () => {
    expect((await get('/play/nope')).status).toBe(404);
    const app = await get('/', 'document');
    expect(app.headers.get('content-security-policy')).toContain("frame-src 'self'");
    expect(await app.text()).toContain('src="/play/first"');
  });
  it('the app page and the manifest keep the public hardening: HSTS, no framing, no sniffing, no device access', async () => {
    for (const r of [await get('/', 'document'), await get('/manifest.webmanifest', 'manifest')]) {
      expect(r.headers.get('strict-transport-security')).toBe('max-age=31536000; includeSubDomains; preload');
      expect(r.headers.get('x-frame-options')).toBe('DENY');
      expect(r.headers.get('x-content-type-options')).toBe('nosniff');
      expect(r.headers.get('permissions-policy')).toBe('camera=(), microphone=(), geolocation=(), payment=()');
    }
    // A page is framed by the app, so it is not denied framing; HSTS still holds.
    const page = await get('/play/first');
    expect(page.headers.get('strict-transport-security')).toContain('max-age=31536000');
    expect(page.headers.get('x-frame-options')).toBeNull();
  });
});
