import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/* The light look (12-22): the header's dark ink was laid on a dark work in the Lounge, "Lounge" was white on grey over Mine, and Follow was black on black. */
const read = (p: string): string => readFileSync(new URL(`../web/src/${p}`, import.meta.url), 'utf8');
const app = read('App.tsx'), css = read('styles.css');

describe('the light look', () => {
  it('takes the header for the app\'s own ground only where no work is behind it', () => {
    expect(app).toContain("toggleAttribute('data-floor', !showing && !(tab === 'lounge' && stand) && !(tab === 'mine' && leads))");
    expect(app).toMatch(/\}, \[showing, page\?\.id, tab, stand, leads\]\);/);
  });
  it('gives the tabs clear glass and dark words on that ground, as over a light page', () => {
    expect(css).toMatch(/:root\[data-floor\]\[data-look='light'\], :root\[data-light-page\] \{\n {2}--glass-fill/);
    expect(css).toMatch(/:root\[data-floor\]\[data-look='light'\] \.header \.tabs button, [^{]*\{ color: #1c1c1e; \}/);
    expect(css).toMatch(/:root\[data-floor\]\[data-look='light'\] \.header \.tabs button\[aria-current\], [^{]*\{ color: #fff; \}/);
  });
  it('writes Follow in the ink that reads on its fill in either look', () => {
    expect(css).toMatch(/^\.maker-follow \{[^}]*color: var\(--on-t1\); background: var\(--t1\);/m);
  });
});
