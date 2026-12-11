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

/*
 * Owner 12-10 (real phone): leaning in showed a 36×4 bar and nothing said a chat was there. The lip names itself, and until the
 * person has opened the talk once it stays down instead of stepping back after a second and a half.
 */
const curtainSrc = readFileSync(new URL('../web/src/Curtain.tsx', import.meta.url), 'utf8');
describe('the lip says there is a chat', () => {
  it('carries the agent\u2019s mark and what to tell it, shown leaning in and in the docked pill only', () => {
    expect(curtainSrc).toMatch(/<span className="hint"><Canopy size=\{16\} \/>\{docked \? 'Ask me' : 'Tell me what to keep'\}<\/span>/);
    expect(css).toMatch(/^\.grip \.hint \{ display: none;/m);
    expect(css).toMatch(/\.curtain\[data-state='peek'\] \.grip \.hint, [^{]*\.curtain\[data-state='closed'\] \.grip \.hint \{ display: flex; \}/);
  });
  // Owner 12-11: on a phone the lip that stayed was a band under the status bar over the page's picture. The lit umbrella in the
  // header already says the talk waits (lit.ts), so on a phone the lip leans in and steps back; docked, the pill stays.
  it('stays down until the talk has been opened once, docked only; on a phone it leans in and out', () => {
    expect(app).toMatch(/localStorage\.getItem\(TALKED\) \|\| panel === 0 \? setTimeout\(\(\) => setCurtain\(\(c\) => \(c === 'peek' \? 'closed' : c\)\), LEAN_IN \+ LEAN_OUT\) : undefined/);
    expect(app).toMatch(/if \(open\) \{[^}]*localStorage\.setItem\(TALKED, '1'\);/);
  });
});
