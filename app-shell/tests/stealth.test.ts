// The stage stepped back (spec 12-16 ④): the page runs under the whole screen, the app's marks go after 2.5 s with no hand
// (a touch on the page never hides them, docs/INTERACTION_SPEC.md §1), and a touch on the app brings them back. The real browser holds it in tests/stealth.e2e.mjs.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');
const app = read('../web/src/App.tsx');
const css = read('../web/src/styles.css');
const pages = read('../web/src/Pages.tsx');

describe('the stage steps back', () => {
  it('after 2.5 s with no hand on the app, and never because the page was touched (State A, docs/INTERACTION_SPEC.md §1)', () => {
    expect(app).toMatch(/export const CALM_AFTER = 2500;/);
    expect(app).toMatch(/window\.setTimeout\(\(\) => setCalm\(true\), CALM_AFTER\)/);
    expect(app).not.toMatch(/onTouched/);
    expect(pages).not.toMatch(/onTouched/);
    // Not while the opening mark is still up: the person sees the header once the app is there.
    expect(app).toMatch(/const quiet = started && curtain === 'closed'/);
  });

  it('comes back when the agent leans in or answers: the friend speaks first', () => {
    expect(app).toMatch(/useEffect\(\(\) => \{ if \(nudged \|\| unread\) \{ setCalm\(false\); settle\(\); \} \}, \[nudged, unread, settle\]\);/);
  });

  it('the page is not moved as the marks go and come: it stands below the header either way, and no rule keeps it above the foot', () => {
    expect(css).not.toMatch(/^\.app:not\(\[data-focus\]\) \.pages \{[^}]*bottom:/m);
    expect(css).not.toMatch(/data-calm\][^{]*\.pages \{/);
  });

  it('only the foot\'s arrows, dots and day stay: the rail goes whole, Focus too, so no lone ⛶ floats on a page that already fills the screen', () => {
    expect(css).toMatch(/\.app\[data-calm\] :is\(\.header, \.tiffins, \.rail\) \{ opacity: 0; pointer-events: none; \}/);
    expect(css).toMatch(/\.app\[data-calm\] :is\(\.info \.title, \.info \.from > :not\(\.day, \.by\)\) \{ opacity: 0; \}/);
    expect(css).not.toMatch(/data-calm\][^{]*aria-label='Focus'/);
  });

  it('comes back within 200 ms of a touch on the app, without drawing the app again mid-key', () => {
    expect(css).toMatch(/\.header, \.rail, \.rail > \* \{ transition: opacity 160ms/);
    expect(app).toMatch(/addEventListener\('pointerdown', wake, true\); addEventListener\('keydown', wake, true\)/);
    expect(app).not.toMatch(/setStirred/);
    // A touch where the header stood wakes it: the band the page is told is not its own (Pages \`measure\`).
    expect(css).toMatch(/\.wake \{[^}]*height: calc\(var\(--safe-top\) \+ 56px\)/);
  });
});
