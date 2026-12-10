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
 * The curtain's first lean-in stays (owner 12-10), but its lip painted the status bar's band dark and the header sat just
 * under it: the top changed colour with a bar and grip over the header. Leaning in or closed, only the lip's last 52px is
 * drawn, so the band keeps the page's colour and the lip comes down below it; the header stays.
 */
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
describe('the lip never paints the status bar band', () => {
  it('clips the curtain to its lip unless it is open, and animates the clip with the drop', () => {
    expect(css).toMatch(/^\.curtain:not\(\[data-state='open'\]\) \{ clip-path: inset\(calc\(100% - 52px\) /m);
    expect(css).toMatch(/^\.curtain \{[^}]*transition: transform var\(--umbrella\) var\(--ease\), clip-path var\(--umbrella\) var\(--ease\);/m);
    expect(app).not.toMatch(/data-leaning/);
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
