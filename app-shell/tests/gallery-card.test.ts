import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cardLook } from '../web/src/badge.js';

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
  it('fills its card from its top, as the page itself does, and on a wide screen lies out of focus under the first', () => {
    expect(css).toMatch(/\.card \{[^}]*background: var\(--tint\) center top \/ cover no-repeat;/);
    // Where works play it only holds the place until the page has drawn: out of focus, with no phone's shape to change (owner 12-23).
    expect(css).toMatch(/\.slot\[data-lead\] > \.card, \.pages \.wait \{ background-size: 0 0; overflow: hidden; \}\n  :is\([^{]*::before \{[^}]*background-size: cover;[^}]*filter: blur\(48px\); \}/);
    // Said inline it would win over the rule above.
    expect(cardLook({ color: '#1b2a4a', cover: '/a.jpg' })).not.toHaveProperty('backgroundSize');
  });
});
