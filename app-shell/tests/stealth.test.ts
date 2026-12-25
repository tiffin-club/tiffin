// The home keeps its chrome (owner 12-19): the header and the rail never step back after a while with no hand on the app.
// Only Focus hides them (docs/INTERACTION_SPEC.md §1, State B). The real browser holds it in tests/stealth.e2e.mjs.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');
const app = read('../web/src/App.tsx');
const css = read('../web/src/styles.css');
const pages = read('../web/src/Pages.tsx');
const bridge = read('../src/play/bridge.client.js');

describe('the home keeps its chrome', () => {
  it('has no timer that steps the marks back, and no touch hides them (State A, docs/INTERACTION_SPEC.md §1)', () => {
    expect(app).not.toMatch(/CALM_AFTER|setCalm|data-calm/);
    expect(app).not.toMatch(/onTouched/);
    expect(pages).not.toMatch(/onTouched/);
  });

  it('has no style that fades the header, the rail or the names out of Focus, and no band laid over the header to wake it', () => {
    expect(css).not.toMatch(/data-calm/);
    expect(css).not.toMatch(/^\.wake \{/m);
    expect(app).not.toMatch(/className="wake"/);
  });

  it('only Focus and the reel hide them', () => {
    expect(css).toMatch(/\.app:is\(\[data-focus\], \[data-reel\]\) \.header \{ opacity: 0; visibility: hidden; pointer-events: none;/);
  });

  it('the page is not told a mouse stirred: nothing waits to be woken', () => {
    expect(bridge).not.toMatch(/tiffin: "stir"/);
    expect(app).not.toMatch(/'stir'/);
  });

  it('the page stands below the header, with no rule keeping it above the foot', () => {
    expect(css).not.toMatch(/^\.app:not\(\[data-focus\]\) \.pages \{[^}]*bottom:/m);
  });
});
