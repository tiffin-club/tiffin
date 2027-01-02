import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { BRIDGE_CLIENT } from '../src/play/bridge.gen.js';
import { readFileSync } from 'node:fs';
import { NUDGE_MS, STAND_MAX_MS, drawn, waitStyle } from '../web/src/ready.js';

/*
 * #513 (QA #7): a page just made, opened from its card, stood as an empty black stage for about 48 s until it was
 * tapped; its words were already in the page. The stage now keeps the page's own colour and picture until the page says
 * it has drawn its first frame ('ready', after two animation frames), asks again when the page comes on stage ('shown'),
 * and nudges a frame that has not drawn by NUDGE_MS so it paints with no tap.
 */
type Page = { setContent(h: string): Promise<void>; evaluate(s: string): Promise<unknown>; waitForTimeout(ms: number): Promise<void>; close(): Promise<void> };
const chromium = (() => { try { return (createRequire(import.meta.url)('playwright') as { chromium: { launch(o?: unknown): Promise<unknown> } }).chromium; } catch { return null; } })();
const browser = chromium ? await (chromium.launch({ args: ['--no-sandbox'] }) as Promise<{ newPage(o: unknown): Promise<Page>; close(): Promise<void> }>).catch(() => null) : null;

describe.skipIf(!browser)('the bridge says when a page has drawn', { timeout: 30_000 }, () => {
  it('says ready once its first frame is drawn, and again when the app says it is shown', async () => {
    const page = await browser!.newPage({ viewport: { width: 390, height: 844 } });
    try {
      await page.setContent(`<!doctype html><html><head><script>window.__said=[];addEventListener('message',function(e){if(e.data&&e.data.tiffin)window.__said.push(e.data.tiffin)});</script><script>${BRIDGE_CLIENT}</script></head><body><h1>Onsen</h1></body></html>`);
      await page.waitForTimeout(300);
      const first = (await page.evaluate('window.__said')) as string[];
      expect(first.filter((t) => t === 'ready')).toHaveLength(1);
      await page.evaluate(`postMessage({tiffin:'shown'}, '*')`);
      await page.waitForTimeout(300);
      expect(((await page.evaluate('window.__said')) as string[]).filter((t) => t === 'ready')).toHaveLength(2);
    } finally { await page.close(); }
  });
  it('says ready with no animation frame, as in a WebKit frame from another origin that holds them back', async () => {
    const page = await browser!.newPage({ viewport: { width: 390, height: 844 } });
    try {
      await page.setContent(`<!doctype html><html><head><script>requestAnimationFrame=function(){return 0};window.__said=[];addEventListener('message',function(e){if(e.data&&e.data.tiffin)window.__said.push(e.data.tiffin)});</script><script>${BRIDGE_CLIENT}</script></head><body><h1>Onsen</h1></body></html>`);
      await page.waitForTimeout(400);
      expect(((await page.evaluate('window.__said')) as string[]).filter((t) => t === 'ready')).toHaveLength(1);
    } finally { await page.close(); }
  });
});

describe('what stands on the stage until the page has drawn', () => {
  const w1 = {}, w2 = {};
  it('a page is drawn only in the frame that said so: the same page loaded again has not drawn yet', () => {
    const said = new Map<string, unknown>([['pg_a', w1]]);
    expect(drawn(said, 'pg_a', w1)).toBe(true);
    expect(drawn(said, 'pg_a', w2)).toBe(false);
    expect(drawn(said, 'pg_b', w1)).toBe(false);
    expect(drawn(said, 'pg_a', null)).toBe(false);
  });
  it('is the page\'s own colour and its picture, never a black box or words', () => {
    expect(waitStyle({ color: '#24343A', cover: 'https://staging.tiffin.club/play/pg_a/assets/web-1.jpg' })).toEqual({ backgroundColor: '#24343A', backgroundImage: 'url("https://staging.tiffin.club/play/pg_a/assets/web-1.jpg")' });
    expect(waitStyle({ color: '#24343A' })).toEqual({ backgroundColor: '#24343A' });
    expect(waitStyle({ color: '' })).toEqual({});
  });
  it('on a wide stage stands the picture at its own shape in the middle, on the page\'s colour, never blown up to the width', () => {
    const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
    expect(css).toMatch(/@media \(min-width: 720px\) \{ \.pages \.wait \{ background-size: contain; background-repeat: no-repeat; \} \}/);
  });
  it('nudges a frame that has not drawn well within a second', () => {
    expect(NUDGE_MS).toBeLessThan(1000);
  });
  it('keeps the colour until the page itself is there: no clock lifts it before the frame has its document (12-15)', () => {
    const pages = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8');
    expect(pages).not.toMatch(/WAIT_MAX_MS/);
    expect(pages).toMatch(/const el = e\.currentTarget; window\.setTimeout\(\(\) => drewIn\(p\.id, el\), 1500\); standsBy\(\(\) => waits\.current\.has\(el\), \(\) => stoodIn\(p\.id, el\)\)/);
  });
  it('takes its poster off only once the page stands or its own picture is on its screen, not on its first frame: a page draws its own loader first (owner 12-24)', () => {
    const pages = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8'), card = readFileSync(new URL('../web/src/InPlace.tsx', import.meta.url), 'utf8');
    expect(pages).toMatch(/className="wait"[^\n]*drawn\(stood, current\.id/);
    expect(pages).toMatch(/const up = Boolean\(current && drawn\(stood,/);
    expect(card).toMatch(/there = stood \|\| pictured;/); expect(card).toMatch(/data-drawn=\{there &&/);
    expect(pages).toMatch(/m\.tiffin === 'settled' \|\| m\.tiffin === 'pictured'\)[^\n]*stoodIn\(/);
    // The next one waits for its files, not for its picture: what is on the screen has the phone's net.
    expect(card).toMatch(/done = stood \|\| gaveWay/);
    expect(STAND_MAX_MS).toBeGreaterThan(10_000);
  });
  it('knows a drawn page by its frame element, never by the frame\'s window, which WebKit hands out anew (12-15)', () => {
    const pages = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8');
    expect(pages).toMatch(/useState<ReadonlyMap<string, HTMLIFrameElement>>/);
    expect(pages).not.toMatch(/drawn\([^)]*contentWindow/);
    expect(pages).not.toMatch(/drewIn\([^)]*(contentWindow|e\.source)/);
    // The clock of a frame already gone does not speak for the version in its place (12-26: cards of a line pressed one after another).
    for (const f of ['drewIn', 'stoodIn']) expect(pages).toMatch(new RegExp(`const ${f} = [^\\n]*if \\(el && frames\\.current\\[id\\] === el\\)`));
  });
});
