import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * Owner 12-18 (VC Lounge, S4): Mine signed out is neither empty nor hidden. It shows Mine blurred, Lounge pages as its
 * gallery would hold them, under one Google button: the invitation is a shape, not a sentence.
 */
const src = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');

describe('Mine, signed out', () => {
  // The release's e2e (#661): the app opening on Mine signed out still plays the house page; Locked comes on the person's own turn to Mine.
  it('lies over Mine when the person turns to it signed out, and goes once they are in', () => {
    expect(src('App.tsx')).toMatch(/onTab=\{\(t\) => \{ if \(closed\) unshut\(\); if \(t === 'mine'\) setAskedMine\(true\); setTab\(t\); \}\}/);
    expect(src('App.tsx')).toMatch(/\{tab === 'mine' && askedMine && me && !me\.person && !closed && <Locked pages=\{held\.lounge\?\.all \?\? \[\]\} way=\{signInWay\(me\)\} \/>\}/);
    expect(src('App.tsx')).toMatch(/m\.google \? \{ href: googleStart\(null\) \}/);
  });

  it('is the gallery blurred and one button, with no line of text asking', () => {
    const l = src('Locked.tsx');
    expect(l).toMatch(/className="locked-grid" aria-hidden="true"/);
    expect(l).toMatch(/<GoogleG \/><span>Sign in<\/span>/);
    // Its only words are the button's.
    expect(l.replace(/\/\*\*[\s\S]*?\*\//g, '').match(/>[A-Za-z][^<{]*</g)).toEqual(['>Sign in<']);
    const css = src('styles.css');
    expect(css).toMatch(/\.locked-grid \{[^}]*filter: blur\(/);
    expect(css).toMatch(/\.locked-in \{[^}]*min-height: 48px/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{ \.locked-in \{ animation: none; \} \}/);
  });
});
