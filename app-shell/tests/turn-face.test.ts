import { createRequire } from 'node:module';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BRIDGE_CLIENT } from '../src/play/bridge.gen.js';

/*
 * QA 12-13 (Campsite #629): on an article page Turn over turned the frame and nothing else, the screen as it was. The
 * bridge turns only a page that keeps its own time (tiffinTime); a page that only animates told its time too, so the app
 * took it for one with a back. Now the bridge says which face a page that can turn shows ('face'), and only such a page
 * is offered the turn.
 */
type Page = { setContent(h: string): Promise<void>; evaluate(s: string): Promise<unknown>; waitForTimeout(ms: number): Promise<void>; close(): Promise<void> };
const chromium = (() => { try { return (createRequire(import.meta.url)('playwright') as { chromium: { launch(o?: unknown): Promise<unknown> } }).chromium; } catch { return null; } })();
const browser = chromium ? await (chromium.launch({ args: ['--no-sandbox'] }) as Promise<{ newPage(o: unknown): Promise<Page>; close(): Promise<void> }>).catch(() => null) : null;

/** What the bridge tells the app about a page, in order, after `steps` (said to the page as the app would). */
async function told(body: string, steps: string[] = []): Promise<{ tiffin: string; back?: boolean }[]> {
  const page = await browser!.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await page.setContent(`<!doctype html><html><head><script>window.__said=[];addEventListener('message',function(e){if(e.data&&e.data.tiffin)window.__said.push(e.data)});</script><script>${BRIDGE_CLIENT}</script></head><body>${body}</body></html>`);
    await page.waitForTimeout(300);
    for (const s of steps) { await page.evaluate(`postMessage(${s}, '*')`); await page.waitForTimeout(300); }
    return (await page.evaluate('window.__said')) as { tiffin: string; back?: boolean }[];
  } finally { await page.close(); }
}
const faces = (m: { tiffin: string; back?: boolean }[]): boolean[] => m.filter((x) => x.tiffin === 'face').map((x) => x.back === true);

const TWO_FACES = `<style>.back{visibility:hidden}body.turned .back{visibility:visible}body.turned .front{visibility:hidden}</style>
<div class="face front">Front</div><div class="face back">Back</div>
<script>var d=8;function at(t){tiffinTime(t,d);document.body.classList.toggle('turned',t>=d)}at(0);
addEventListener('tiffinseek',function(e){at(Math.min(e.detail.t,d))});</script>`;

describe.skipIf(!browser)('which pages turn over, in a real browser', { timeout: 30_000 }, () => {
  it('a page with a front and a back says which it shows, and says it again when it turns', async () => {
    expect(faces(await told(TWO_FACES))).toEqual([false]);
    expect(faces(await told(TWO_FACES, ["{tiffin:'flip'}"]))).toEqual([false, true]);
  });
  it('a page that only animates tells its time but no face: it has nothing to turn to', async () => {
    const m = await told('<style>@keyframes a{from{opacity:0}to{opacity:1}}div{animation:a 3s both}</style><div>An article</div>');
    expect(m.some((x) => x.tiffin === 'time')).toBe(true);
    expect(faces(m)).toEqual([]);
  });
});

const { Rail } = (await import(/* @vite-ignore */ new URL('../web/src/Rail.tsx', import.meta.url).href)) as { Rail: (p: Record<string, unknown>) => null };
const page = { id: 'p', title: 'Pit wall', tiffin: 'F1', color: '#123', likes: 0 } as never;
const noop = (): void => undefined;

describe('the rail offers the turn only where there is a back', () => {
  it('no way to turn, no button', () => {
    expect(renderToStaticMarkup(createElement(Rail, { page, liked: false, onLike: noop, onShare: noop, onMore: noop, onFocus: noop }))).not.toMatch(/Turn over/);
  });
  it('the app offers the turn only for a page that told its face', async () => {
    const { readFileSync } = await import('node:fs');
    const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    expect(app).toMatch(/onTurn=\{faces\.has\(pg\.id\) \?/);
  });
});

describe('a page that said its face before it came on stage still turns', () => {
  // Staging 12-13, after #437: the bridge says a face once, so a neighbour that said it before coming on stage was offered
  // Turn over and did not turn (the second page of a tiffin). What has a back is kept by page, and the page on stage reads it.
  it('the page on stage turns by what any page said, not only by what it said on stage', async () => {
    const { readFileSync } = await import('node:fs');
    const pages = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8');
    expect(pages).toMatch(/backs\.current\.add\(id\)/);
    expect(pages).toMatch(/timed\.current = (current \? )?backs\.current\.has\(current(\?)?\.id/);
  });
});
