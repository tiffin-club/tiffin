import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');

describe('a channel named in the drawer', () => {
  it('has two lines before it is cut, and breaks a name with no space in it', () => {
    const rule = /\n\.drawer-row b \{([^}]*)\}/.exec(css)![1]!;
    expect(rule).toContain('-webkit-line-clamp: 2');
    expect(rule).toContain('overflow-wrap: anywhere');
    expect(rule).not.toContain('nowrap');
  });

  it('end where the glass is whole, before its edge fades and what lies behind can be read', () => {
    const glass = Number(/\n\.drawer::before \{[^}]*mask-image: linear-gradient\(90deg, #000 (\d+)%/.exec(css)![1]), room = Number(/\n\.drawer-place, \.drawer-row \{[^}]*padding: 0 (\d+)% 0/.exec(css)![1]);
    expect(room).toBeGreaterThanOrEqual(100 - glass);
  });

  it('and the mark of tiffin\'s own source is not taken for one more of them', () => {
    const house = /\n\.drawer-house \{([^}]*)\}/.exec(css)![1]!, px = (rule: string): number => Number(/width: (\d+)px/.exec(rule)![1]);
    expect(house).toContain('color: var(--t3)'); expect(px(house)).toBeGreaterThanOrEqual(44);
    expect(px(/\n\.drawer-house svg \{([^}]*)\}/.exec(css)![1]!)).toBeLessThan(22);
  });
});
