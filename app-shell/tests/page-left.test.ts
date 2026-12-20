import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { backAgain, leftFrom } from '../web/src/left';

/*
 * 12-20, measured on staging (Chromium, 390x844, the link probe's B2): a page that sends itself away with
 * location.href = 'https://…' left its card on an error frame, the work gone. #760 held it with the Navigation API, but in a
 * frame sandboxed without allow-same-origin (origin null) the browser fires no `navigate` at all: only beforeunload and
 * pagehide. The address cannot be caught from inside, so the work is brought back: the bridge says 'left' on pagehide, and
 * the app puts the frame back on its own page.
 */
describe('a page that sent its own frame away', () => {
  it('is brought back, at most three times a minute', () => {
    const log = new Map<string, number[]>();
    expect(backAgain(log, 'pg_a', 0)).toBe(true);
    expect(backAgain(log, 'pg_a', 1_000)).toBe(true);
    expect(backAgain(log, 'pg_a', 2_000)).toBe(true);
    // A page that leaves as soon as it loads is not reloaded for ever.
    expect(backAgain(log, 'pg_a', 3_000)).toBe(false);
    expect(backAgain(log, 'pg_b', 3_000)).toBe(true);
    // A minute on, it may be brought back again.
    expect(backAgain(log, 'pg_a', 62_000)).toBe(true);
  });

  /*
   * 12-20, measured on staging after #766: the 'left' message arrived, but from a window that was no longer the frame's
   * contentWindow (the browser swaps it when the frame goes to another site), so the app matched no frame and did nothing.
   * The bridge names its page; the app takes it from that page's frame, or from a window that is none of its frames now.
   */
  it('is known by the page it names, from its own frame or a window gone from every frame', () => {
    const own = { contentWindow: 'w-own' }, other = { contentWindow: 'w-other' };
    expect(leftFrom('w-own', own, [own, other])).toBe(true);
    expect(leftFrom('w-gone', own, [own, other])).toBe(true);
    // A neighbour cannot send another page away.
    expect(leftFrom('w-other', own, [own, other])).toBe(false);
    expect(leftFrom('w-gone', undefined, [own, other])).toBe(false);
  });

  it('is told by the bridge on pagehide, with its page', () => {
    const src = readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8');
    expect(src).toMatch(/addEventListener\("pagehide", function\(\) \{\s*say\(\{ tiffin: "left", page: /);
  });

  it('is put back on its own page by the app, before the check that the sender is one of its frames', () => {
    const pages = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8');
    const left = pages.indexOf("tiffin === 'left'"), ours = pages.indexOf('!Object.values(frames.current).some((f) => f?.contentWindow === e.source)) return;');
    expect(left).toBeGreaterThan(-1);
    expect(left).toBeLessThan(ours);
    expect(pages.slice(left, left + 600)).toMatch(/leftFrom\([\s\S]*backAgain\([\s\S]*\.src = /);
  });
});
