import { describe, expect, it } from 'vitest';
import { passes } from '../web/src/onebody.js';
import src from '../web/src/onebody.ts?raw';

/*
 * The line at the foot of a work goes from the bar to the field and back as one body (web/src/onebody.ts): what of it travels, and
 * where it is two things and none of it does.
 */
const bar = { left: 60, right: 284, bottom: 818 }, field = { left: 60, right: 378, bottom: 818 };

describe('the bar and the field it becomes', () => {
  it('the field begins with its end where the bar ended, and the bar where the field did', () => {
    expect(passes(bar, field)).toEqual({ dx: 0, d: -94, dy: 0 });
    expect(passes(field, bar)).toEqual({ dx: 0, d: 94, dy: 0 });
  });
  it('where the keys had it up, it goes down with them', () => {
    expect(passes({ ...field, bottom: 482 }, bar)).toEqual({ dx: 0, d: 94, dy: -336 });
  });
  it('where the field stands in the middle of a wide screen, it goes there as it draws out, and back', () => {
    expect(passes({ left: 74, right: 114, bottom: 880 }, { left: 505, right: 1177, bottom: 882 })).toEqual({ dx: -431, d: -632, dy: -2 });
    expect(passes({ ...field, left: 320, right: 640 }, bar)).toEqual({ dx: 260, d: 96, dy: 0 });
  });
  it('nothing travels where there was nothing, where it is the same, or where a gap would show', () => {
    expect(passes(null, bar)).toBeNull();
    expect(passes(bar, { ...bar })).toBeNull();
    // The circle it is at rest over a playing work: a pill three times its width cannot come from under it.
    expect(passes(field, { left: 60, right: 108, bottom: 818 })).toBeNull();
    expect(passes({ left: 0, right: 0, bottom: 0 }, bar)).toBeNull();
  });
  it('and none of it for a person who asks for less motion', () => {
    expect(src).toContain("matchMedia('(prefers-reduced-motion: reduce)').matches ? passes(");
  });
});
