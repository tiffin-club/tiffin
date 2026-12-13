import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { leanIn } from '../web/src/peek.js';

/*
 * Owner 12-13: the lean-in pressed the whole app 40px down and back up on the first visit, on a question and on a
 * reply, and on a phone that read as a bug. Nothing pushes the app any more: on a phone what waits is told by the
 * umbrella's dot alone, and docked beside the stage the curtain's pill still leans in, as it did.
 */
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');

describe('a lean-in never moves the app', () => {
  it('lights the umbrella\'s dot on a phone', () => {
    expect(leanIn(0)).toBe('dot');
  });

  it('leans the pill in beside the stage, as before', () => {
    expect(leanIn(1)).toBe('peek');
    expect(leanIn(2)).toBe('peek');
  });

  it('the scene is pushed only by the open curtain, never by a peek', () => {
    expect(app).not.toMatch(/peekPush/);
    expect(app).toMatch(/const pushed = stage === 'pushed' \? `translateY\(calc\(\$\{bottom\}px - var\(--safe-top\) \+ 8px\)\)` : 'none';/);
  });

  it('every lean-in goes through the one choice, so no peek is set on a phone', () => {
    expect(app).not.toMatch(/setCurtain\('peek'\)/);
    expect(app.match(/\? 'peek' : c\)/g)).toHaveLength(1);
    expect(app).toMatch(/const leanNow = [^\n]*\n    if \(leanIn\(panel\) === 'dot'\)/);
  });

  it('the first visit\'s hint is read inside the open curtain, by its grip', () => {
    expect(app).toMatch(/first=\{firstVisit\}/);
    expect(css).toMatch(/\.curtain\[data-state='open'\]\[data-first\] \.grip \.hint \{ display: flex; \}/);
  });
});
