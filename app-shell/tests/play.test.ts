import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bridgeModule } from '../scripts/build-bridge.mjs';
import { readFileSync } from 'node:fs';
import { withBridge } from '../src/play/bridge.js';
import { marked, MODEL_PAGE, modelPage, pictureHosts, picturesOf, playHeaders } from '../src/play/serve.js';
import { handle } from '../src/worker.js';
import { subjectOf } from '../src/track/track.js';
import { ASSETS, METEO } from './assets.js';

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
  beforeEach(() => vi.stubGlobal('fetch', async () => Response.json(METEO)));
  afterEach(() => vi.unstubAllGlobals());
  const get = (path: string, dest = 'iframe'): Promise<Response> => handle(new Request('https://app.tiffin.club' + path, { headers: { 'sec-fetch-dest': dest } }), { ASSETS });
  it('plays a page framed by the app, with the bridge and the sandbox', async () => {
    const r = await get('/play/weather');
    expect(r.status).toBe(200);
    expect(r.headers.get('content-security-policy')).toContain('sandbox allow-scripts');
    // Cached for the frame, it is not reused for a tab that opens the same address.
    expect(r.headers.get('vary')).toBe('Sec-Fetch-Dest');
    expect(await r.text()).toContain('tiffin:"open"');
  });
  it('a page opened by itself is sent to the app', async () => {
    const r = await get('/play/weather', 'document');
    expect(r.status).toBe(302);
    expect(r.headers.get('location')).toBe('https://app.tiffin.club/');
  });
  it('a page it does not hold is not found, and the app page frames its own pages and the four players only', async () => {
    expect((await get('/play/nope')).status).toBe(404);
    const app = await get('/', 'document');
    const csp = app.headers.get('content-security-policy')!;
    expect(csp).toContain("frame-src 'self' https://www.youtube-nocookie.com https://open.spotify.com https://embed.music.apple.com https://w.soundcloud.com;");
    // Its own bundle and look.js only: a page's uploaded script under /play/ is on the same origin and never runs as the app.
    expect(csp).toMatch(/script-src https?:\/\/[^ ]+\/assets\/ https?:\/\/[^ ]+\/look\.js;/);
    expect(csp).not.toMatch(/script-src[^;]*'self'/);
    expect(app.headers.get('content-type')).toContain('text/html');
    expect(await app.text()).toContain('id="root"');
  });
  it('the app asks for its pages, and every page it is given plays', async () => {
    const { pages } = await (await get('/api/feed', 'empty')).json() as { pages: { id: string; title: string; tiffin: string; color: string }[] };
    expect(pages.length).toBeGreaterThan(0);
    // tiffin's own tiffin follows the same rule as everyone's: it says what it is about ("from tiffin 아님").
    for (const p of pages) expect(subjectOf(p.tiffin)).toBe(p.tiffin);
    expect(pages[0]!.tiffin).toBe('Weather');
    for (const p of pages) {
      expect(p.color).toMatch(/^#[0-9A-F]{6}$/i);
      expect((await get('/play/' + p.id)).status).toBe(200);
    }
  });
  it('the build files are kept for a year; an address it does not know goes to the app', async () => {
    expect((await get('/assets/index-abc.js', 'script')).headers.get('cache-control')).toContain('immutable');
    expect((await get('/wordmark.png', 'image')).headers.get('x-content-type-options')).toBe('nosniff');
    expect((await get('/look.js', 'script')).status).toBe(200);
    expect((await get('/somewhere', 'document')).status).toBe(302);
  });
  it('the manifest describes the app by the line tiffin.club opens on (holding/tests/first-line.test.mjs)', async () => {
    const { description } = await (await get('/manifest.webmanifest', 'manifest')).json() as { description: string };
    expect(description).toBe('A social feed you can touch');
  });
  it('the app put on a home screen has its icon: the manifest names it, the page links it for iOS, and each is served', async () => {
    const { icons } = await (await get('/manifest.webmanifest', 'manifest')).json() as { icons: { src: string; sizes: string; type: string; purpose: string }[] };
    expect(icons.map((i) => `${i.sizes} ${i.purpose}`).sort()).toEqual(['192x192 any', '192x192 maskable', '512x512 any', '512x512 maskable']);
    const page = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
    expect(page).toContain('<link rel="apple-touch-icon" href="/apple-touch-icon.png">');
    for (const src of [...new Set(icons.map((i) => i.src)), '/apple-touch-icon.png']) {
      expect(readFileSync(new URL('../web/public' + src, import.meta.url)).subarray(1, 4).toString()).toBe('PNG');
      const r = await get(src, 'image');
      expect(r.status).toBe(200);
      expect(r.headers.get('x-content-type-options')).toBe('nosniff');
    }
  });
  it('the app page and the manifest keep the public hardening: HSTS, no framing, no sniffing, no device access but the app hearing the person, asking where they are and reading a QR', async () => {
    const [app, manifest] = [await get('/', 'document'), await get('/manifest.webmanifest', 'manifest')];
    for (const r of [app, manifest]) {
      expect(r.headers.get('strict-transport-security')).toBe('max-age=31536000; includeSubDomains; preload');
      expect(r.headers.get('x-frame-options')).toBe('DENY');
      expect(r.headers.get('x-content-type-options')).toBe('nosniff');
    }
    // Speaking to the agent: the app's own page may use the microphone; nothing it frames may. The camera is the app's
    // own too, to read a Hermes terminal's QR (Campsite's ScanCurtain); a page it frames never gets it.
    expect(app.headers.get('permissions-policy')).toBe('camera=(self), microphone=(self), geolocation=(self), payment=()');
    expect(manifest.headers.get('permissions-policy')).toBe('camera=(), microphone=(), geolocation=(), payment=()');
    expect(app.headers.get('content-security-policy')).toContain("img-src 'self' data: blob: ");
    // A page is framed by the app, so it is not denied framing; HSTS still holds.
    const page = await get('/play/weather');
    expect(page.headers.get('strict-transport-security')).toContain('max-age=31536000');
    expect(page.headers.get('x-frame-options')).toBeNull();
  });
  it('a plugin\'s installer and files carry the public hardening too, found or not', async () => {
    const env = { ASSETS, APP_ORIGIN: 'https://hermes.tiffin.club', PLACE: 'hermes' } as never;
    for (const [path, status] of [['/hermes/install.sh', 200], ['/hermes/tiffin/plugin.yaml', 200], ['/claude/install.sh', 200], ['/claude/tree.json', 200], ['/hermes/none', 404], ['/claude/none', 404]] as const) {
      const r = await handle(new Request('https://hermes.tiffin.club' + path), env);
      expect([path, r.status, r.headers.get('strict-transport-security'), r.headers.get('x-frame-options'), r.headers.get('x-content-type-options')]).toEqual([path, status, 'max-age=31536000; includeSubDomains; preload', 'DENY', 'nosniff']);
    }
  });
});
