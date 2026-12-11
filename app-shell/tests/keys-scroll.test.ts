import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Owner 12-11: a key does what the finger does. A page that can still scroll keeps the arrow, as it keeps the finger
// (#278): the key reaches the page turn only at the page's end, once its scroll has stood still a moment.
const bridge = readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8');
const keys = /Keys and wheel the work did not use[\s\S]*?\n  \}\);/.exec(bridge)?.[0] ?? '';

describe('an arrow scrolls a page that can scroll, and turns it only at its end', () => {
  it('up, down, Page Up and Page Down ask whether the page can still scroll that way', () => {
    expect(keys).toMatch(/canScroll\(at, dy\)/);
  });
  it('left and right ask the same of a sideways scroller', () => {
    expect(keys).toMatch(/canScrollX\(at, dx\)/);
  });
  it('a scroll that moved a moment ago keeps the next key, as it keeps the next touch', () => {
    expect(keys).toMatch(/glides\(at, e\.timeStamp\)/);
  });
  it('the element that has the keys is asked, not only where the event landed', () => {
    expect(keys).toMatch(/document\.activeElement/);
  });
});
