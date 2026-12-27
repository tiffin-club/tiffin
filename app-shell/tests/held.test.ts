// The controls over a work that has the whole screen: in the reel and in Focus alike, where the design has them.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (p: string): string => readFileSync(new URL(`../web/src/${p}`, import.meta.url), 'utf8');
const app = read('App.tsx'), css = read('styles.css'), rule = (sel: string): string => css.split('\n').find((l) => l.startsWith(sel + ' {')) ?? '';

describe('the whole screen\'s controls', () => {
  it('are Back, More, Pause and the hand, by those names, in the reel as in Focus', () => {
    for (const [cls, name] of [['focus-exit', 'Back'], ['focus-more', 'More'], ['focus-pause', 'Pause'], ['focus-hand', 'Touch the work']]) {
      expect(app).toMatch(new RegExp(`<button className="${cls} held tap" type="button" aria-label="${name}"`));
    }
    expect(app).toContain('className="reel-name tap"');
  });
  it('stand with Back and More at the top, Pause and the hand at the foot, 48 and 56 on a phone', () => {
    expect(rule('.held')).toMatch(/position: absolute/);
    expect(rule('.focus-exit')).toMatch(/top: var\(--head-y\); left: 16px; width: 48px; height: 48px/);
    expect(rule('.focus-more')).toMatch(/top: var\(--head-y\); right: 16px; width: 48px; height: 48px/);
    expect(rule('.focus-pause')).toMatch(/left: 16px; width: 56px; height: 56px/);
    expect(rule('.focus-hand')).toMatch(/left: 100px; width: 56px; height: 56px/);
  });
  it('draw down to 28 after a while, and stand aside while a turn moves, but for Back', () => {
    expect(app).toContain('3200');
    expect(read('Leaves.tsx')).toContain("data-turning={s ? '' : undefined}");
    expect(css).toContain('.app:has(.reel .leaves[data-turning]) :is(.focus-more, .focus-pause, .focus-hand, .reel-name)');
  });
});
