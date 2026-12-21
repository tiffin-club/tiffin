import { createRequire } from 'node:module';
import { afterAll, describe, expect, it } from 'vitest';
import { withBridge, withStore } from '../src/play/bridge.js';

/*
 * A page plays with no origin (sandbox without allow-same-origin), so its own files are another site's to it: a canvas
 * that draws its own picture is tainted, and getImageData, toDataURL and WebGL's texImage2D throw SecurityError. Seen on
 * staging 12-21: NOCTURNE No. 04 (getImageData of assets/starry.jpg) and SILVER HALIDE (texImage2D of assets/sample.jpg)
 * broke on tiffin and in the look alike. tiffin serves a page's files to anyone (CORS *), so the store asks for the
 * page's own pictures and media in CORS mode (src/play/store.client.js), and a canvas may read them.
 */
type Frame = { evaluate(s: string): Promise<unknown> };
type Page = { route(u: string, f: (r: { request(): { url(): string }; fulfill(o: unknown): Promise<void> }) => Promise<void>): Promise<void>; goto(u: string): Promise<unknown>; waitForFunction(s: string, a?: unknown, o?: unknown): Promise<unknown>; frames(): Frame[]; close(): Promise<void> };
const chromium = (() => { try { return (createRequire(import.meta.url)('playwright') as { chromium: { launch(o?: unknown): Promise<unknown> } }).chromium; } catch { return null; } })();
const browser = chromium ? await (chromium.launch({ args: ['--no-sandbox'] }) as Promise<{ newPage(): Promise<Page>; close(): Promise<void> }>).catch(() => null) : null;
afterAll(async () => { await browser?.close(); });

// A 2x2 red PNG.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEklEQVR4nGP4z8DAwMDAwMAAAA0EAf+bU0K2AAAAAElFTkSuQmCC', 'base64');
const PAGE = `<!doctype html><html><head></head><body><img id="m" src="assets/p.png"><canvas id="c" width="2" height="2"></canvas><script>
function read(img){ var c=document.createElement('canvas'); c.width=2; c.height=2; var x=c.getContext('2d'); x.drawImage(img,0,0); try { return x.getImageData(0,0,1,1).data[0]; } catch (e) { return e.name; } }
window.out={};
var a=new Image(); a.onload=function(){ window.out.made=read(a); }; a.onerror=function(){ window.out.made='error'; }; a.src='assets/p.png';
var b=document.createElement('img'); b.onload=function(){ window.out.set=read(b); }; b.setAttribute('src','p.png');
var m=document.getElementById('m'); (m.complete && m.naturalWidth ? Promise.resolve() : new Promise(function(r){ m.onload=r; })).then(function(){ setTimeout(function(){ window.out.markup=read(m); }, 50); });
</script></body></html>`;

async function played(wrap: (h: string) => string): Promise<Record<string, unknown>> {
  const page = await browser!.newPage();
  try {
    await page.route('https://play.test/**', async (r) => {
      const u = r.request().url();
      if (u === 'https://play.test/') return r.fulfill({ contentType: 'text/html', body: '<iframe sandbox="allow-scripts" src="/play/pg_1/"></iframe>' });
      if (u === 'https://play.test/play/pg_1/') return r.fulfill({ contentType: 'text/html', body: wrap(PAGE) });
      if (/\/play\/pg_1\/(assets\/)?p\.png$/.test(u)) return r.fulfill({ contentType: 'image/png', body: PNG, headers: { 'access-control-allow-origin': '*' } });
      return r.fulfill({ status: 404, body: '' });
    });
    await page.goto('https://play.test/');
    const f = page.frames().find((x) => (x as unknown as { url(): string }).url().includes('/play/pg_1/'))!;
    for (let i = 0; i < 50; i++) {
      const o = await f.evaluate('JSON.stringify(window.out||{})') as string;
      if (Object.keys(JSON.parse(o)).length === 3) return JSON.parse(o);
      await new Promise((ok) => setTimeout(ok, 100));
    }
    return JSON.parse(await f.evaluate('JSON.stringify(window.out||{})') as string);
  } finally { await page.close(); }
}

describe.skipIf(!browser)('a page reads back its own pictures from a canvas', { timeout: 30_000 }, () => {
  it('on tiffin: made by new Image, set by setAttribute, and in its markup', async () => {
    expect(await played(withBridge)).toEqual({ made: 255, set: 255, markup: 255 });
  });
  it('in the look, which plays it with the store', async () => {
    expect(await played(withStore)).toEqual({ made: 255, set: 255, markup: 255 });
  });
});
