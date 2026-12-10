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
 * Hermes on staging (owner 12-10, device recording): a dark bar and its grip stayed at the top and the header sat lower. The
 * question's lean-in closes itself after LEAN_OUT, but the list is read again whenever the curtain moves, and a new object
 * for the same question cleared that timer and left the lip down.
 */
describe('the question\u2019s lean-in always closes', () => {
  it('is keyed by the question, not by the object the list gives back', () => {
    expect(app).toMatch(/const askKey = asking \? asking\.id \+ asking\.waiting : null;/);
    expect(app).toMatch(/\}, \[askKey, started\]\);/);
    expect(app).not.toMatch(/\}, \[asking, started\]\);/);
  });
});

describe('the app does not lean in on its own at the start', () => {
  it('has no timed first lean-in; only a waiting question leans in', () => {
    expect(app).not.toMatch(/LEAN_IN/);
    expect(app).toMatch(/const askKey = /);
  });
});
