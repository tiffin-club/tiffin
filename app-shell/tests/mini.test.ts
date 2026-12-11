import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * Spec 12-11: onboarding shows what tiffin does as one small moving screen, not as a paragraph about it. The screens
 * are shapes only, so nothing made up is shown as if it were someone's data.
 */
const read = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');

describe('onboarding shows, in one small moving screen', () => {
  // Spec 12-11, three acts: what you keep gathers into one cover (1), the cover turns over to its back (2), and a page
  // from the Lounge is kept as yours (3), after which the talk's own first card (real data) takes over.
  it('opens with one line, then acts one and two: sources gather into a cover, and the cover turns over', () => {
    expect(read('App.tsx')).toMatch(/hello: \{ lines: \['[^']+'\], body: <Mini kind="acts" \/>/);
    const mini = read('Mini.tsx');
    expect(mini).toMatch(/className="mini-gather"/);
    expect(read('styles.css')).toMatch(/\.curtain\[data-state='open'\] \.mini\[data-kind='acts'\] \.mini-card \{ animation: mini-cover /);
  });

  it('sees a person off with act three: a Lounge page kept into Mine, not a sentence about it', () => {
    expect(read('App.tsx')).toMatch(/ready: \{ lines: \[[^\]]+\], body: <Mini kind="fork" \/>/);
    expect(read('Mini.tsx')).toMatch(/className="mini-fork"/);
  });

  it('shows where in the three acts it is, as a pill of three marks', () => {
    expect(read('Mini.tsx')).toMatch(/className="mini-acts"/);
  });

  it('draws shapes only, hidden from screen readers, still when motion is reduced', () => {
    const mini = read('Mini.tsx');
    expect(mini).toMatch(/aria-hidden/);
    expect(mini.replace(/\/\*[\s\S]*?\*\//g, '').match(/>[^<>{}]*[A-Za-z]{2,}[^<>{}]*</g)).toBeNull();
    expect(read('styles.css')).toMatch(/prefers-reduced-motion: reduce\) \{ \.mini/);
  });
});
