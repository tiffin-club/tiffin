import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * Owner 12-18 (VC Lounge E1): a link that does not open says so by shape, not by sentences. The page's place is a card
 * turned face down (its maker's) or an empty outline (no page); signed out, one Google sign-in is the only control.
 * Owner 12-21: the Lounge blurred behind it read as the Lounge locked, so the ground is plain; a tap on it goes to the Lounge.
 */
const shut = readFileSync(new URL('../web/src/Shut.tsx', import.meta.url), 'utf8');
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const shown = (src: string): string[] => [...src.replace(/aria-label=\{?['"`][^'"`]*['"`]\}?/g, '').matchAll(/>([^<>{};\n]*[A-Za-z][^<>{};\n]*)</g)].map((m) => (m[1] ?? '').trim()).filter(Boolean);

describe('a link that does not open', () => {
  it('shows no sentence: the only word on screen is the sign-in\'s', () => {
    expect(shown(shut)).toEqual(['Sign in']);
    expect(shut).not.toMatch(/isn.t public|keeps it in Mine|className="shut-(title|line)"/);
  });

  it('has a plain ground, a tap on which goes to the Lounge, named for a screen reader', () => {
    expect(shut).toMatch(/<button type="button" className="shut-behind" aria-label="Open the Lounge" onClick=\{onLounge\} \/>/);
    expect(app).toMatch(/<Shut why=\{closed\} onLounge=/);
    expect(css).not.toMatch(/\.shut-behind \{[^}]*filter: blur\(/);
  });

  it('where no answer came, is the page\'s place with a turning arrow: a press asks again, and it is no way to the Lounge', () => {
    expect(shut).toMatch(/<button type="button" className="shut-card" aria-label="Try again" aria-busy=\{again\.going\}/);
    expect(shut).toMatch(/unanswered: 'This page did not answer'/);
    expect(css).toMatch(/button\.shut-card \{[^}]*pointer-events: auto;/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{ \.shut-card \{ animation: none; \} \.shut-card\[aria-busy="true"\] svg \{ animation: none;/);
  });

  it('says what it is to a screen reader, and lets a tap on the card fall through to the Lounge', () => {
    expect(shut).toMatch(/role="status" aria-label=\{SAYS\[why\]\}/);
    expect(css).toMatch(/\.shut-card \{[^}]*pointer-events: none;/);
  });
});
