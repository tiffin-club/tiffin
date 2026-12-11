import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * Spec 12-11: onboarding shows what tiffin does as one small moving screen, not as a paragraph about it. The screens
 * are shapes only, so nothing made up is shown as if it were someone's data.
 */
const read = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');

describe('onboarding shows, in one small moving screen', () => {
  it('opens with one line and a page that turns over into your board', () => {
    expect(read('App.tsx')).toMatch(/hello: \{ lines: \['[^']+'\], body: <Mini kind="flip" \/>/);
  });

  it('sees a person off with a new page arriving, not a sentence about it', () => {
    expect(read('App.tsx')).toMatch(/ready: \{ lines: \['[^']+'\], body: <Mini kind="note" \/>/);
  });

  it('draws shapes only, hidden from screen readers, still when motion is reduced', () => {
    const mini = read('Mini.tsx');
    expect(mini).toMatch(/aria-hidden/);
    expect(mini.replace(/\/\*[\s\S]*?\*\//g, '').match(/>[^<>{}]*[A-Za-z]{2,}[^<>{}]*</g)).toBeNull();
    expect(read('styles.css')).toMatch(/prefers-reduced-motion: reduce\) \{ \.mini/);
  });
});
