import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { forLook, PHONE, PHONE_UA, ERRS, VOIDS } from '../src/make/critic.js';
import { GEOMETRY, type Defect } from '../src/make/geometry.js';
import { CANVAS_CLIENT, withCanvas } from '../src/play/canvas.js';

/*
 * The look plays a page as /play serves it (12-21, after #933/#944): /play gives a page that draws its DOM into a canvas
 * the HTML-in-Canvas polyfill where the browser has none of it, as every iPhone has none. The look plays as an iPhone
 * (PHONE_UA) in a box that has none either; without the polyfill it refused, for a blank canvas, a page an iPhone plays.
 */
type Page = { goto(u: string): Promise<unknown>; setContent(h: string): Promise<void>; addInitScript(s: string): Promise<void>; evaluate(s: string): Promise<unknown>; waitForTimeout(ms: number): Promise<void>; close(): Promise<void> };
const chromium = (() => { try { return (createRequire(import.meta.url)('playwright') as { chromium: { launch(o?: unknown): Promise<unknown> } }).chromium; } catch { return null; } })();
const browser = chromium ? await (chromium.launch({ args: ['--no-sandbox'] }) as Promise<{ newPage(o: unknown): Promise<Page>; close(): Promise<void> }>).catch(() => null) : null;

/** A browser with none of the API, as WebKit and the look's box are: the names the polyfill looks for, taken away first. */
const NONE = `(function(){function rm(p,ns){if(p)ns.forEach(function(n){try{delete p[n]}catch(e){}})}
rm(HTMLCanvasElement.prototype,['layoutSubtree','requestPaint','onpaint','updateElementGeometry','getElementImageDefaultSize']);
[window.WebGLRenderingContext,window.WebGL2RenderingContext].forEach(function(k){if(k)rm(k.prototype,['texElementImage2D','texElementSubImage2D'])});
rm(CanvasRenderingContext2D.prototype,['drawElementImage','drawElement'])})()`;

/** A card drawn into a canvas with the API, as Exploded View draws its panels. */
const DRAWN = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#d8d4cb}canvas{display:block;width:390px;height:600px}</style></head><body>
<canvas id="c" layoutsubtree><div id="card" style="width:300px;height:220px;background:#1c2330;color:#fff;font:32px sans-serif;padding:16px">Tour planner</div><div id="swatch" style="width:200px;height:120px;background:#8a7f6a"></div></canvas>
<script>var c=document.getElementById('c'),g;c.width=780;c.height=1200;g=c.getContext('2d');
c.onpaint=function(){g.clearRect(0,0,c.width,c.height);g.fillStyle='#c9c3b6';g.fillRect(0,0,c.width,c.height);g.drawElementImage(document.getElementById('card'),40,40);g.drawElementImage(document.getElementById('swatch'),40,600)};c.requestPaint();</script></body></html>`;

async function played(html: string): Promise<{ errors: unknown[]; defects: Defect[]; voids: string[] }> {
  const page = await browser!.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: PHONE_UA });
  try {
    await page.addInitScript(NONE);
    // An init script runs on a document loaded, not on about:blank: load one, then write the page into it.
    await page.goto('data:text/html,');
    expect(await page.evaluate("'drawElementImage' in CanvasRenderingContext2D.prototype || 'requestPaint' in HTMLCanvasElement.prototype")).toBe(false);
    await page.setContent(html);
    await page.waitForTimeout(500);
    return { errors: (await page.evaluate(ERRS)) as unknown[], defects: (await page.evaluate(GEOMETRY('front'))) as Defect[], voids: (await page.evaluate(VOIDS)) as string[] };
  } finally { await page.close(); }
}

describe('the look plays a page as /play serves it', () => {
  it('with the HTML-in-Canvas polyfill where the page names the API, as /play gives it, and none where it does not', () => {
    expect(forLook(DRAWN)).toContain(CANVAS_CLIENT);
    expect(withCanvas(DRAWN)).toContain(CANVAS_CLIENT);
    expect(forLook('<!doctype html><html><head></head><body><canvas></canvas></body></html>')).not.toContain(CANVAS_CLIENT);
  });

  it.skipIf(!browser)('so a page that draws its DOM into a canvas is seen drawn on an iPhone with none of the API, not thrown or blank', async () => {
    const seen = await played(forLook(DRAWN));
    expect(seen.errors).toEqual([]);
    expect(seen.defects.map((d) => d.kind)).not.toContain('CANVAS_BLANK');
    expect(seen.defects.map((d) => d.kind)).not.toContain('CANVAS_FLAT');
    // What the polyfill lays over the canvas, unseen, to be hit (opacity 0), is drawn in the canvas: no empty box.
    expect(seen.voids).toEqual([]);
  });
});

/*
 * The look's own finger (critic.ts DRAG) is made of events, so the browser knows no pointer of its id. Three's
 * OrbitControls lets its pointer go on pointerup, which then throws, and hermes refused every page with OrbitControls at
 * publishing for it (12-23); preview_page, whose finger is real, saw nothing wrong.
 */
const HOLDS = `<!doctype html><html><head></head><body style="margin:0"><canvas id="c" style="display:block;width:390px;height:600px;touch-action:none"></canvas>
<script>var c=document.getElementById('c');c.addEventListener('pointerdown',function(e){c.setPointerCapture(e.pointerId)});
c.addEventListener('pointerup',function(e){window.up=1;c.releasePointerCapture(e.pointerId);window.after=1})</script></body></html>`;
describe('the look\'s own finger', () => {
  const drag = PHONE.steps[PHONE.names.indexOf('drag')]!.eval as string;

  it('may be captured and let go: both are held in the page the look plays', () => {
    const page = forLook(HOLDS);
    for (const f of ['setPointerCapture', 'releasePointerCapture']) expect(page).toContain(`'${f}'`);
  });

  it.skipIf(!browser)('so a page that captures it and lets it go is not heard throwing; one that throws by itself still is', async () => {
    const heardOf = async (html: string): Promise<{ errs: string; after: unknown }> => {
      const page = await browser!.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
      try {
        await page.setContent(forLook(html));
        expect(await page.evaluate(drag)).toBe(true);
        return { errs: JSON.stringify(await page.evaluate(ERRS)), after: await page.evaluate('window.after') };
      } finally { await page.close(); }
    };
    expect(await heardOf(HOLDS)).toEqual({ errs: '[]', after: 1 });
    expect((await heardOf(HOLDS.replace('window.up=1;', "throw new Error('mine');"))).errs).toContain('mine');
  });
});
