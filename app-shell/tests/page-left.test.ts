import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { backAgain } from '../web/src/left';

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

  it('is told by the bridge on pagehide', () => {
    const src = readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8');
    expect(src).toMatch(/addEventListener\("pagehide", function\(\) \{\s*say\(\{ tiffin: "left" \}\);/);
  });

  it('is put back on its own page by the app', () => {
    const pages = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8');
    expect(pages).toMatch(/m\.tiffin === 'left'[\s\S]{0,400}backAgain\([\s\S]{0,200}\.src = /);
  });
});
