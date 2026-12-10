import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * An arrival while the curtain is closed (owner: "Peek의 한 줄 + 버튼 2개"): the curtain leans in with one line and
 * exactly two buttons, a way in and a way off, and holds until one is tapped or ARRIVAL_HOLD passes.
 */
const read = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
const app = read('App.tsx'), curtain = read('Curtain.tsx'), css = read('styles.css');

describe('an arrival leans the curtain in', () => {
  it('shows one line and exactly two buttons, and no list', () => {
    const block = curtain.match(/state === 'peek' && arrival && <div className="choices">([\s\S]*?)<\/div>/)![1]!;
    expect(block.match(/<button /g)).toHaveLength(2);
    expect(curtain).toContain('linesOf(last, steps).slice(0, 1)');
  });

  it('opens on the first button and clears the arrival on the second', () => {
    expect(curtain).toMatch(/solid" type="button" onClick=\{\(\) => onState\('open'\)\}/);
    expect(curtain).toMatch(/quiet" type="button" onClick=\{onLater\}/);
    expect(app).toMatch(/const later = useCallback\(\(\) => \{ setLanded\(false\); setWaiting\(false\); setCurtain\('closed'\); \}/);
  });

  it('comes from a line another window said while closed, and holds past the other lean-in timers', () => {
    expect(app).toMatch(/if \(shut\.current\) \{ setLanded\(true\); setWaiting\(true\); setCurtain\('peek'\); \}/);
    expect(app).toMatch(/ARRIVAL_HOLD = 8000;/);
    expect(app.match(/if \(!holding\.current\) setCurtain/g)).toHaveLength(2);
  });

  it('draws the whole of its body below the status band, not only the lip', () => {
    expect(css).toMatch(/^\.curtain\[data-arrival\] \{ transform: none; clip-path: inset\(var\(--safe-top\) /m);
  });
});
