import { createRequire } from 'node:module';
import { afterAll, describe, expect, it } from 'vitest';
import { BRIDGE_CLIENT } from '../src/play/bridge.gen.js';

/*
 * Owner 12-24: "컨텐츠 로딩이 그냥 텍스트인것은 말이 안됨". 'ready' is two frames in, when a heavy work has drawn only its own loader (its name
 * and a bar), and the app took the work's picture off it then. 'settled' says the work stands: its files in, no loader up.
 */
type Route = { request(): { url(): string }; fulfill(o: { body: string; contentType?: string }): Promise<void> };
type Page = { goto(u: string): Promise<unknown>; route(u: string, f: (r: Route) => unknown): Promise<void>; evaluate<T>(s: string): Promise<T>; mouse: { click(x: number, y: number): Promise<void> }; waitForTimeout(ms: number): Promise<void>; close(): Promise<void> };
const chromium = (() => { try { return (createRequire(import.meta.url)('playwright') as { chromium: { launch(o?: unknown): Promise<unknown> } }).chromium; } catch { return null; } })();
const browser = chromium ? await (chromium.launch({ args: ['--no-sandbox'] }) as Promise<{ newPage(o: unknown): Promise<Page>; close(): Promise<void> }>).catch(() => null) : null;
const wait = (ms: number): Promise<void> => new Promise((r) => { setTimeout(r, ms); });

/** The page played; /slow answers after `slow` ms. When each word of the bridge was said, in ms from the first 'ready'. */
async function play(body: string, slow = 0): Promise<{ page: Page; said: () => Promise<Record<string, number>> }> {
  const page = await browser!.newPage({ viewport: { width: 390, height: 844 } });
  await page.route('**/*', async (r) => {
    if (r.request().url().includes('/slow')) { await wait(slow); await r.fulfill({ body: '{}', contentType: 'application/json' }).catch(() => undefined); return; }
    await r.fulfill({ contentType: 'text/html', body: `<!doctype html><html><head><script>window.__at={};addEventListener('message',function(e){var t=e.data&&e.data.tiffin;if(t&&!(t in __at))__at[t]=performance.now()});</script><script>${BRIDGE_CLIENT}</script><style>body{margin:0}#ld{position:fixed;inset:0;background:#0b0a12;pointer-events:none}</style></head><body>${body}</body></html>` });
  });
  await page.goto('http://work.test/');
  return { page, said: async () => { const at = await page.evaluate<Record<string, number>>('window.__at'); return Object.fromEntries(Object.entries(at).map(([k, v]) => [k, Math.round(v - (at.ready ?? 0))])); } };
}

/** A picture drawn on a canvas over the screen: `gl` by the graphics chip, whose canvas is empty again once its frame is over. */
const SCREEN = '<canvas id="c" width="390" height="844" style="position:fixed;inset:0;width:100%;height:100%"></canvas>';
const TILES = 'for(var y=0;y<12;y++)for(var x=0;x<8;x++)';
const on2d = (each: string): string => `${SCREEN}<script>var g=document.getElementById("c").getContext("2d");(function f(t){${each};requestAnimationFrame(f)})(0)</script>`;
const inGl = `${SCREEN}<script>var g=document.getElementById("c").getContext("webgl");g.enable(g.SCISSOR_TEST);(function f(){${TILES}{g.scissor(x*49,y*71,49,71);g.clearColor((x*37%8)/8,(y*29%12)/12,((x+y)%5)/5,1);g.clear(g.COLOR_BUFFER_BIT)}requestAnimationFrame(f)})()</script>`;
const TILED = `${TILES}{g.fillStyle="hsl("+(x*47+y*31)+" 70% "+(20+(x*y)%6*12)+"%)";g.fillRect(x*49,y*71,49,71)}`;
const LATE = '<script>fetch("/slow")</script>';

describe.skipIf(!browser)('the bridge says when its picture is on its screen, before all its files are in', { timeout: 30_000 }, () => {
  it.each([['drawn in two dimensions', on2d(TILED)], ['drawn by the graphics chip', inGl], ['in lines on a flat ground', on2d('g.fillStyle="#ece7da";g.fillRect(0,0,390,844);g.strokeStyle="#223355";g.lineWidth=6;for(var i=0;i<8;i++)g.strokeRect(20+i*22,60+i*40,350-i*44,720-i*80)')], ['under a shade seen through', on2d(TILED) + '<div style="position:fixed;inset:0;background:radial-gradient(transparent 60%,#000)"></div>'], ['that goes on moving', on2d(`g.save();g.translate((t||0)%390-390,0);${TILED};g.translate(390,0);${TILED};g.restore()`)]])('a picture %s', async (_, body) => {
    const { page, said } = await play(body + LATE, 5000);
    await page.waitForTimeout(3500);
    const at = await said();
    expect(at.pictured).toBeLessThan(2500); expect(at.settled).toBeUndefined();
    await page.close();
  });
  it.each([
    ['a name and a bar on a flat ground', on2d('g.fillStyle="#0b0a12";g.fillRect(0,0,390,844);g.fillStyle="#fff";g.font="28px serif";g.fillText("Onsen",150,400);g.fillRect(100,440,(t||0)/20,2)')],
    ['a wash of colour, its world still to come', on2d('var w=g.createLinearGradient(0,0,0,844);w.addColorStop(0,"#1b2a6b");w.addColorStop(1,"#f3b27a");g.fillStyle=w;g.fillRect(0,0,390,844)')],
    ['its own loader over a picture', on2d(TILED) + '<div id="ld">Onsen</div>'],
    ['its name on a ground that lies over a picture', on2d(TILED) + '<div style="position:fixed;inset:0;background:#111;pointer-events:none"><h1>Onsen</h1></div>'],
    ['a page of words', '<h1>Onsen</h1>'],
  ])('not for %s', async (_, body) => {
    const { page, said } = await play(body + LATE, 5000);
    await page.waitForTimeout(3500);
    expect((await said()).pictured).toBeUndefined();
    await page.close();
  });
});

describe.skipIf(!browser)('the bridge says when a work stands', { timeout: 30_000 }, () => {
  afterAll(async () => { await browser?.close(); });
  it('soon after its first frame, for a page with nothing more to load', async () => {
    const { page, said } = await play('<h1>Onsen</h1>');
    await page.waitForTimeout(1200);
    expect((await said()).settled).toBeLessThan(1000);
    await page.close();
  });
  it('not while a file it asked for is on its way', async () => {
    const { page, said } = await play('<h1>Onsen</h1><script>fetch("/slow")</script>', 1800);
    await page.waitForTimeout(1500);
    expect((await said()).ready).toBe(0); expect((await said()).settled).toBeUndefined();
    await page.waitForTimeout(1500);
    expect((await said()).settled).toBeGreaterThan(1500);
    await page.close();
  });
  it('not while its own loader is up, by its name or by its role; and at once it has faded', async () => {
    for (const el of ['<div id="ld">富士見小路</div>', '<i class="bar" role="progressbar" aria-label="Loading" style="position:fixed;top:50%;width:160px;height:2px"></i>']) {
      const { page, said } = await play(`<canvas></canvas>${el}<script>setTimeout(function(){document.querySelector("#ld,.bar").style.opacity=0},1600)</script>`);
      await page.waitForTimeout(1300);
      expect((await said()).settled).toBeUndefined();
      await page.waitForTimeout(1000);
      expect((await said()).settled).toBeGreaterThan(1200);
      await page.close();
    }
  });
  it('does not take a start screen, a small control or a dark veil at rest for a loader', async () => {
    const { page, said } = await play('<div id="ld"><button>Start</button></div><input id="load" type="range"><div class="boot" style="position:fixed;inset:0;opacity:0"></div>');
    await page.waitForTimeout(1200);
    expect((await said()).settled).toBeLessThan(1000);
    await page.close();
  });
  it('not at ten seconds while its loader is up and a big file is still coming (12-24: a game of 26 MB bared its own loader), and says it waits', async () => {
    const { page, said } = await play('<div id="ld">富士見小路</div><script>fetch("/slow").then(function(r){return r.text()}).then(function(){document.getElementById("ld").remove()})</script>', 12_500);
    await page.waitForTimeout(12_000);
    expect((await said()).settled).toBeUndefined(); expect((await said()).waiting).toBeLessThan(4000);
    await page.waitForTimeout(2500);
    expect((await said()).settled).toBeGreaterThan(12_000);
    await page.close();
  });
  it('nor while its files are in and its bar still moves; a loader that has stopped gives way at ten seconds', async () => {
    const { page, said } = await play('<div id="ld"><i id="b"></i></div><script>var n=0,t=setInterval(function(){document.getElementById("b").style.width=++n+"px";if(n>12){clearInterval(t);document.getElementById("ld").remove()}},1000)</script>');
    await page.waitForTimeout(12_000); expect((await said()).settled).toBeUndefined();
    await page.waitForTimeout(2500); expect((await said()).settled).toBeGreaterThan(12_000);
    await page.close();
  });
  it('at a press in it, whatever is still loading, and never later than about ten seconds', async () => {
    const [pressed, never] = await Promise.all([play('<div id="ld"></div>'), play('<div id="ld"></div>')]);
    await pressed.page.waitForTimeout(600); await pressed.page.mouse.click(200, 400); await pressed.page.waitForTimeout(100);
    expect((await pressed.said()).settled).toBeLessThan(1500);
    await never.page.waitForTimeout(8000); expect((await never.said()).settled).toBeUndefined();
    await never.page.waitForTimeout(3500); expect((await never.said()).settled).toBeLessThan(11_500);
    await pressed.page.close(); await never.page.close();
  });
});
