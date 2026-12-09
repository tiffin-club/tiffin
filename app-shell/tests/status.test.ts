import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * Under the status bar of the iPhone home-screen app (owner 12-09, IMG_2241/2244: the header blurred). iOS 26 looks for
 * a fixed element at the top edge, by hit-testing, to take the bar's colour from; where it finds none it lays a soft
 * blur over the page there, far enough down to take the header with it. The band under the status bar is that
 * element: fixed, solid in the page's colour, and hit-testable (pointer-events none hid it from iOS).
 */
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const rule = (sel: string): string => css.match(new RegExp(`^${sel.replace('.', '\\.')} \\{([^}]*)\\}`, 'm'))?.[1] ?? '';

describe('the band under the status bar', () => {
  it('is a fixed, solid band iOS can find at the top edge', () => {
    const s = rule('.status-strip');
    expect(s).toMatch(/position: fixed/);
    expect(s).toMatch(/top: 0/);
    expect(s).toMatch(/height: env\(safe-area-inset-top/);
    expect(s).toMatch(/background-color: inherit/);
    expect(s).not.toMatch(/pointer-events: none/);
  });
});

describe('the band under the profile', () => {
  it('carries the profile’s deep colour, not the page’s tone behind it', () => {
    expect(css).toMatch(/body\[data-profile\] \{ background: var\(--deep\); \}/);
    expect(readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8')).toMatch(/toggleAttribute\('data-profile', profile\)/);
  });
});
