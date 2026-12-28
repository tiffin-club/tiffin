import { createRequire } from 'node:module';
import { afterAll, describe, expect, it } from 'vitest';
import { forLook } from '../src/make/critic.js';
import { previewLoad, previewOf, type Abroad } from '../src/page/preview.js';
import { ems, longer, standIn } from '../src/tongue/longer.js';

/*
 * A page with words as wide as another tongue's in place of its own (src/tongue/longer.ts), for its maker to see before it
 * goes up: played in a real browser by the steps preview_page sends the box.
 */
type Page = { setContent(h: string): Promise<void>; evaluate(s: string): Promise<unknown>; close(): Promise<void> };
const chromium = (() => { try { return (createRequire(import.meta.url)('playwright') as { chromium: { launch(o?: unknown): Promise<unknown> } }).chromium; } catch { return null; } })();
const browser = chromium ? await (chromium.launch({ args: ['--no-sandbox'] }) as Promise<{ newPage(o?: unknown): Promise<Page>; close(): Promise<void> }>).catch(() => null) : null;
afterAll(async () => { await browser?.close(); });

describe('words that take the room of another tongue\'s', () => {
  it('are half again as wide or more, a short label most, and more so from Korean than from English', () => {
    const by = (s: string): number => ems(standIn([s])[s]!) / ems(s);
    expect(by('점수')).toBeGreaterThan(2.1); expect(by('점수')).toBeLessThan(2.7);
    expect(by('남은 시간을 모두 쓰면 처음으로 돌아갑니다')).toBeGreaterThan(1.6); expect(by('남은 시간을 모두 쓰면 처음으로 돌아갑니다')).toBeLessThan(1.8);
    expect(by('Lighthouse keeper')).toBeGreaterThan(1.2); expect(by('Lighthouse keeper')).toBeLessThan(1.45);
  });
  it('keep every number of their string', () => { expect(standIn(['{0}초 남음, {1}번째'])['{0}초 남음, {1}번째']).toMatch(/\{0\}.*\{1\}/); });
  it('are for a page that has words', () => {
    expect(longer({ html: '<html><body><canvas></canvas><b>42</b></body></html>', files: [] })).toBeNull();
    // A name in another script than the page's own stays, as in a translation.
    const step = longer({ html: '<html lang="ko"><body><p>오늘의 바다를 천천히 걸어 봅니다</p><b>Am F C G</b></body></html>', files: [] })!.set;
    expect(step).toContain('오늘의 바다를'); expect(step).not.toContain('Am F C G');
    // A German page is read in Spanish.
    expect(longer({ html: '<html lang="de"><body><p>Das ist für die Leute, die nicht auf der Insel und nicht im Haus sind.</p></body></html>', files: [] })!.set).toContain("==='es'");
  });
});

describe.skipIf(!browser)('a page seen with them', { timeout: 30_000 }, () => {
  async function abroad(body: string, then?: (end: unknown) => void): Promise<Abroad | null> {
    const html = `<!doctype html><html lang="ko"><head><style>body{margin:0;font:16px sans-serif}</style></head><body>${body}</body></html>`, ask = { at: [0], touch: [] };
    const page = await browser!.newPage({ viewport: { width: 390, height: 844 } }), wider = longer({ html, files: [] })!, { names, load } = previewLoad(ask, wider);
    try {
      // As the preview plays it, with the store that locks what a page is not to change (critic.ts forLook).
      await page.setContent(wider.page(forLook(html)));
      const outputs: unknown[] = [];
      for (const s of load.steps as { eval?: string; shot?: unknown }[]) outputs.push(s.shot ? '/9j/AAAA' : await page.evaluate(s.eval!));
      then?.(await page.evaluate('document.body.innerText.trim()'));
      return previewOf(html, [], ask, names, { ok: true, outputs, errors: [], seen: [] })!.abroad;
    } finally { await page.close(); }
  }
  it('names the line its own box cuts, with the picture of it', async () => {
    const v = await abroad('<h1 style="margin:40px 20px">바다</h1><button class="go" style="width:30px;height:44px;padding:0;border:0;overflow:hidden;white-space:nowrap;margin:20px">시작</button>');
    expect(v!.cut).toHaveLength(1);
    expect(v!.cut[0]).toMatchObject({ where: expect.stringMatching(/^button\.go/), measured: expect.stringMatching(/\d+px/), css: expect.stringContaining('nowrap') });
    expect(v!.shot).toBe('/9j/AAAA');
  });
  it('names the line that is only whole because it is set smaller', async () => {
    const v = await abroad('<h1 style="margin:40px 20px">바다</h1><button class="go" style="width:120px;height:44px;padding:0;border:0;font-size:17px;overflow:hidden;white-space:nowrap;margin:20px">다시 시작하기</button>');
    expect(v!.cut).toHaveLength(1);
    expect(v!.cut[0]).toMatchObject({ where: expect.stringMatching(/^button\.go "/), measured: expect.stringMatching(/^17px type set at 1[0-5](?:\.\d)?px to fit$/), css: expect.stringContaining('width:120px') });
    expect(v!.shot).toBe('/9j/AAAA');
  });
  it('finds nothing where the box grows with its words, and says so with no picture', async () => {
    expect(await abroad('<h1 style="margin:40px 20px">바다</h1><button class="go" style="min-width:96px;max-width:100%;min-height:44px;margin:20px">다시 시작하기</button>')).toEqual({ cut: [], shot: null });
  });
  it('gives the page its own words back after them, to tell them from what it does by itself', async () => {
    let end: unknown;
    expect((await abroad('<p style="margin:40px 20px">다시 시작하기</p><p>30초 남음</p>', (t) => { end = t; }))!.cut).toEqual([]);
    expect(end).toBe('다시 시작하기\n\n30초 남음');
  });
  it('leaves out what the page itself cuts already: that is told of the page', async () => {
    expect(await abroad('<p class="t" style="width:60px;overflow:hidden;white-space:nowrap;margin:40px 20px">처음부터 잘린 긴 줄입니다</p>')).toEqual({ cut: [], shot: null });
  });
});
