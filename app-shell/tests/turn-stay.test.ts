import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { BRIDGE_CLIENT } from '../src/play/bridge.gen.js';

/*
 * #469 (QA #7): Turn over to the front, and 8 to 14 s later the page went back to its back by itself, the button's
 * aria-pressed with it. The front played again from its start and its own end turned it over. A front the person turned
 * to now plays and stands on its last front frame; it turns again only when they ask, or when the page comes on stage anew.
 */
type Page = { setContent(h: string): Promise<void>; evaluate(s: string): Promise<unknown>; waitForTimeout(ms: number): Promise<void>; close(): Promise<void> };
const chromium = (() => { try { return (createRequire(import.meta.url)('playwright') as { chromium: { launch(o?: unknown): Promise<unknown> } }).chromium; } catch { return null; } })();
const browser = chromium ? await (chromium.launch({ args: ['--no-sandbox'] }) as Promise<{ newPage(o: unknown): Promise<Page>; close(): Promise<void> }>).catch(() => null) : null;

/** A page whose front plays for one second and turns itself to its back at the end, as made pages do. */
const PLAYS = `<style>.back{visibility:hidden}body.turned .back{visibility:visible}body.turned .front{visibility:hidden}</style>
<div class="face front">Front</div><div class="face back">Back</div>
<script>var d=1,t=0,held=false,last=performance.now();function at(x){t=Math.min(x,d);tiffinTime(t,d);document.body.classList.toggle('turned',t>=d)}
addEventListener('tiffinseek',function(e){at(e.detail.t)});addEventListener('tiffinhold',function(){held=true});addEventListener('tiffinresume',function(e){held=false;at(e.detail.t)});
(function f(n){var dt=(n-last)/1000;last=n;if(!held&&t<d)at(t+dt);requestAnimationFrame(f)})(performance.now());</script>`;

async function faces(steps: [string, number][]): Promise<boolean[]> {
  const page = await browser!.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await page.setContent(`<!doctype html><html><head><script>window.__f=[];addEventListener('message',function(e){if(e.data&&e.data.tiffin==='face')window.__f.push(e.data.back===true)});</script><script>${BRIDGE_CLIENT}</script></head><body>${PLAYS}</body></html>`);
    for (const [s, ms] of steps) { if (s) await page.evaluate(`postMessage(${s}, '*')`); await page.waitForTimeout(ms); }
    return (await page.evaluate('window.__f')) as boolean[];
  } finally { await page.close(); }
}

describe.skipIf(!browser)('a front the person turned to stays', { timeout: 30_000 }, () => {
  it('the page turns to its back at its end by itself, as before', async () => {
    expect((await faces([['', 1800]])).at(-1)).toBe(true);
  });
  it('turned back to the front, it plays and does not turn to its back again by itself', async () => {
    const f = await faces([['', 1500], ["{tiffin:'flip'}", 300], ['', 2500]]);
    expect(f.at(-1)).toBe(false);
  });
  it('held and let go (a sheet over it), the front the person chose still stays', async () => {
    const f = await faces([['', 1500], ["{tiffin:'flip'}", 1200], ["{tiffin:'pause',on:true}", 300], ["{tiffin:'pause',on:false}", 2000]]);
    expect(f.at(-1)).toBe(false);
  });
  it('told to stay (a reload that kept the chosen front, #499), it plays and does not turn to its back by itself', async () => {
    expect((await faces([['', 200], ["{tiffin:'stay'}", 2500]])).at(-1)).toBe(false);
  });
  it('asked again, it turns to its back; come on stage anew (seek to 0), it plays to its back as any page does', async () => {
    expect((await faces([['', 1500], ["{tiffin:'flip'}", 1500], ["{tiffin:'flip'}", 400]])).at(-1)).toBe(true);
    expect((await faces([['', 1500], ["{tiffin:'flip'}", 1500], ["{tiffin:'seek',t:0}", 2000]])).at(-1)).toBe(true);
  });
});

/** As the page made in QA 12-15 (#526): its front fades out by script over the last 40% of its one second, and its back is dark. */
const FADES = `<style>.back{opacity:0}body.turned .back{opacity:1}</style>
<div class="face front" id="front">Front</div><div class="face back">Back</div>
<script>var d=1,t=0,held=false,last=performance.now(),fr=document.getElementById('front');function at(x){t=Math.min(x,d);fr.style.opacity=t>.6?String(1-(t-.6)/.4):'1';tiffinTime(t,d);document.body.classList.toggle('turned',t>=d)}
addEventListener('tiffinseek',function(e){at(e.detail.t)});addEventListener('tiffinhold',function(){held=true});addEventListener('tiffinresume',function(e){held=false;at(e.detail.t)});
(function f(n){var dt=(n-last)/1000;last=n;if(!held&&t<d)at(t+dt);requestAnimationFrame(f)})(performance.now());</script>`;

describe.skipIf(!browser)('a front that fades out before its end', { timeout: 30_000 }, () => {
  it('turned to by the person, it stands whole, never on a faded frame (#526: a black stage)', async () => {
    const page = await browser!.newPage({ viewport: { width: 390, height: 844 } });
    try {
      await page.setContent(`<!doctype html><html><head><script>${BRIDGE_CLIENT}</script></head><body>${FADES}</body></html>`);
      await page.waitForTimeout(1500);
      await page.evaluate("postMessage({tiffin:'flip'}, '*')");
      await page.waitForTimeout(2500);
      const o = Number(await page.evaluate("getComputedStyle(document.getElementById('front')).opacity"));
      expect(o).toBeGreaterThanOrEqual(.95);
      expect(await page.evaluate("document.body.classList.contains('turned')")).toBe(false);
    } finally { await page.close(); }
  });
});

describe.skipIf(!browser)('a page says its new face as soon as it turns', { timeout: 30_000 }, () => {
  // play.e2e (12-15): the face came up to 250 ms after a flip, on the bridge's timer; a drag begun in that time moved the
  // page as if on its front and left it standing 133px up the stage when the back's rule took over.
  it('turned by the app, its face is said within a few frames, not on the next tick of a timer', async () => {
    const f = await faces([['', 1500], ["{tiffin:'flip'}", 40]]);
    expect(f.slice(-2)).toEqual([true, false]);
    const g = await faces([['', 1500], ["{tiffin:'flip'}", 1200], ["{tiffin:'flip'}", 40]]);
    expect(g.at(-1)).toBe(true);
  });
});

describe('Turn over says it is pressed once the turn has come round', async () => {
  const { pressedOf } = await import('../web/src/turn.js');
  it('follows the face the page said, and holds what it was while a turn is in the air', () => {
    expect(pressedOf(true, null)).toBe(true);
    expect(pressedOf(undefined, null)).toBe(false);
    expect(pressedOf(true, false)).toBe(false);
    expect(pressedOf(false, true)).toBe(true);
  });
});
