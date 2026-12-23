import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cardLook } from '../web/src/badge.js';
import { fitOf } from '../web/src/wave.js';

/* A Mine card shows its page's picture where the page has one (iPhone, 12-13: two cards were a blank tint with a title). */
describe('a Mine card', () => {
  it('shows the page\'s picture whole, with no dark fall laid over it', () => {
    const s = cardLook({ color: '#1b2a4a', cover: '/play/pg_a/assets/web-1.jpg' }) as Record<string, string>;
    expect(s.backgroundImage).toBe('url("/play/pg_a/assets/web-1.jpg")');
  });
  /* The picture is the page's shot and carries its own words: a title laid over it crossed them (staging 12-19, 1440 by 900). */
  it('is its page\'s tint where the page has no picture', () => {
    const s = cardLook({ color: '#1b2a4a' }) as Record<string, string>;
    expect(s.backgroundImage).toBeUndefined();
    expect(s['--tint']).toBe('#1b2a4a');
  });
});

/* A phone's picture in the Lounge on a wide screen (owner 12-21, 1905 by 915): filling the width blew it up five times. */
describe('the work on the Lounge\'s screen', () => {
  const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
  it('stands whole on its colour from 720 px, the turning sheet\'s print with it, and fills a phone', () => {
    expect(css).toMatch(/\.card \{[^}]*background: var\(--tint\) center top \/ cover no-repeat;/);
    expect(css).toMatch(/@media \(min-width: 720px\) \{ \.slot\[data-hero\] \.card, \.leaf-back \{ background-size: contain; background-position: center; \} \}/);
    // Where works play it only holds the place until the page has drawn: out of focus, with no phone's shape to change (owner 12-23).
    expect(css).toMatch(/@media \(min-width: 720px\) and \(prefers-reduced-motion: no-preference\) \{\n  \.leaf-back \{ background-size: cover; \}\n  \.slot\[data-hero\] > \.card, \.pages \.wait \{ background-size: 0 0; overflow: hidden; \}\n  :is\([^)]*\)[^{]*::before \{[^}]*background-size: cover;[^}]*filter: blur\(48px\); \}/);
    expect(readFileSync(new URL('../web/src/membrane.ts', import.meta.url), 'utf8')).toMatch(/\.card-live\[data-drawn\]'\) \|\| softIn\(el\) \? el\.parentElement : null/);
    // Said inline it would win over the rule above.
    expect(cardLook({ color: '#1b2a4a', cover: '/a.jpg' })).not.toHaveProperty('backgroundSize');
  });
  it('is drawn by the press where the card shows it', () => {
    expect(fitOf(1505, 915, 390, 844, false)[3]).toBeGreaterThan(3200); // the as-is: 3.6 screens tall
    const [x, y, w, h] = fitOf(1505, 915, 390, 844, true);
    expect([y, h]).toEqual([0, 915]);
    expect(w).toBeCloseTo(422.8, 1);
    expect(x).toBeCloseTo((1505 - w) / 2, 5);
    expect(fitOf(390, 844, 390, 844, false)).toEqual([0, 0, 390, 844]);
  });
  it('goes on playing beside a docked panel, and waits only under a curtain that covers it', () => {
    const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    expect(app).toMatch(/quiet=\{focus \|\| \(curtain !== 'closed' && !panel\) \|\|/);
  });
});
