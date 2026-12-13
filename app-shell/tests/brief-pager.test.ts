import { createRequire } from 'node:module';
import { afterAll, describe, expect, it } from 'vitest';
import { briefPage } from '../src/make/brief.js';

/*
 * Owner 12-13: a tracking page is one screen, never a column to scroll. The front is today's one main change; the
 * articles are read one to a screen, turned sideways, each with its own source.
 */
type Page = { setViewportSize(s: { width: number; height: number }): Promise<void>; setContent(h: string): Promise<void>; evaluate(s: string): Promise<unknown>; waitForTimeout(ms: number): Promise<void>; close(): Promise<void> };
const chromium = (() => { try { return (createRequire(import.meta.url)('playwright') as { chromium: { launch(o?: unknown): Promise<unknown> } }).chromium; } catch { return null; } })();
const browser = chromium ? await (chromium.launch({ args: ['--no-sandbox'] }) as Promise<{ newPage(o?: unknown): Promise<Page>; close(): Promise<void> }>).catch(() => null) : null;
afterAll(async () => { await browser?.close(); });

const item = (n: number) => ({ area: 'Fabs', at: '2026-12-12', title: `Event ${n}: a long headline about what moved in the fabs today`, context: 'What led to it, in two sentences of context. '.repeat(2), facts: ['2 fabs', 'N3 and N2', '18% more', 'a fourth fact'], why: 'Why it matters, in one sentence.', sure: n % 2 === 0, source: `https://news${n}.example/a`, also: [`https://other${n}.example/b`], weight: n === 1 ? 3 : 1 });
const DATA = { asOf: '2026-12-12', since: 'Two fabs moved', lede: 'TSMC moves N2 forward', context: 'The schedule moved by a quarter.', parts: ['Design', 'Fabs', 'Packaging'], items: [1, 2, 3, 4, 5, 6, 7].map(item) };

describe.skipIf(!browser)('a tracking page is one screen: its articles are turned sideways, one to a screen', () => {
  for (const [w, h] of [[390, 844], [390, 530], [768, 1024], [1440, 900]] as const) {
    it(`at ${w}x${h}, neither face scrolls down, every article is its own screen with its own source`, async () => {
      const page = await browser!.newPage();
      await page.setViewportSize({ width: w, height: h });
      await page.setContent(briefPage('AI chips', 'en').replace('<head>', `<head><script>window.__INITIAL_DATA__=${JSON.stringify(DATA)}</script>`));
      await page.evaluate(`dispatchEvent(new CustomEvent('tiffinseek', { detail: { t: 99 } }))`);
      await page.waitForTimeout(100);
      const got = await page.evaluate(`(() => {
        const de = document.documentElement, read = document.querySelector('[data-read]');
        const cards = [...read.children].filter((c) => c.querySelector('article'));
        const tall = [...document.querySelectorAll('.back *')].some((e) => { const s = getComputedStyle(e); return (s.overflowY === 'auto' || s.overflowY === 'scroll') && e.scrollHeight > e.clientHeight + 1; });
        return { down: Math.max(de.scrollHeight, document.body.scrollHeight) - innerHeight, tall, across: getComputedStyle(read).overflowX, snap: getComputedStyle(read).scrollSnapType,
          widths: cards.map((c) => c.offsetWidth === read.clientWidth), sources: cards.map((c) => [...c.querySelectorAll('.links a')].map((a) => a.href)[0] || ''),
          front: document.querySelectorAll('.front [data-toc] li, .front .toc li').length, lede: document.querySelector('.front [data-lede]').textContent };
      })()`) as { down: number; tall: boolean; across: string; snap: string; widths: boolean[]; sources: string[]; front: number; lede: string };
      expect(got.down).toBeLessThanOrEqual(0);
      expect(got.tall).toBe(false);
      expect([got.across, got.snap]).toEqual(['auto', 'x mandatory']);
      expect(got.widths).toEqual(Array(7).fill(true));
      expect(got.sources).toEqual(DATA.items.map((x) => x.source));
      // The front is the one main change: no list of the others on it.
      expect([got.front, got.lede]).toEqual([0, 'TSMC moves N2 forward']);
      await page.close();
    });
  }
});
