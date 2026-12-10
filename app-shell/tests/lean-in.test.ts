import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { tintsTop } from '../web/src/top.js';

/*
 * The first lean-in (owner 12-09): the page's motion froze as the curtain's lip came down. A lip must not repaint what
 * is behind the app (the bar's tint, html's colour) nor re-clip the playing page with an animated corner radius.
 */
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');

describe('the lean-in leaves the playing page alone', () => {
  it('tints the bar and html only for an open curtain', () => {
    expect(tintsTop('open')).toBe(true);
    expect(tintsTop('peek')).toBe(false);
    expect(tintsTop('closed')).toBe(false);
    expect(app).toContain("toggleAttribute('data-curtain', tintsTop(curtain))");
  });

  it('rounds the scene only when the curtain is open', () => {
    expect(app).toMatch(/borderRadius: curtain === 'open' \? 24 : 0,/);
  });
});

describe('the lean-in is brief', () => {
  it('presses the app for a quarter of the old six seconds', () => {
    expect(app).toMatch(/LEAN_OUT = 1500;/);
  });
});

/*
 * The curtain's first lean-in stays (owner 12-10), but it came down over a header that stayed on the screen, pushed
 * down beside it: a bar and its grip above, "Lounge / Mine" below, both at once. The header gives way while the lip is down.
 */
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
describe('the lip comes down over an empty top', () => {
  it('hides the header while the curtain leans in', () => {
    expect(app).toMatch(/data-leaning=\{curtain === 'peek' \? '' : undefined\}/);
    expect(css).toMatch(/^\.scene\[data-leaning\] \.header \{ opacity: 0; pointer-events: none; \}/m);
  });
});

/*
 * A question's lean-in closes itself after LEAN_OUT, but the list is read again whenever the curtain moves, and a new
 * object for the same question cleared that timer and left the lip down.
 */
describe('the question\u2019s lean-in always closes', () => {
  it('is keyed by the question, not by the object the list gives back', () => {
    expect(app).toMatch(/const askKey = asking \? asking\.id \+ asking\.waiting : null;/);
    expect(app).toMatch(/\}, \[askKey, started\]\);/);
    expect(app).not.toMatch(/\}, \[asking, started\]\);/);
  });
});
