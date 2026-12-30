import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');

describe('a channel named in the drawer', () => {
  it('has two lines before it is cut, and breaks a name with no space in it', () => {
    const rule = /\n\.drawer-channels b \{([^}]*)\}/.exec(css)![1]!;
    expect(rule).toContain('-webkit-line-clamp: 2');
    expect(rule).toContain('overflow-wrap: anywhere');
    expect(rule).not.toContain('nowrap');
  });
});
