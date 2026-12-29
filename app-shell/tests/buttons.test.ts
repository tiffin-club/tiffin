import { afterEach, describe, expect, it } from 'vitest';
import { GL } from '../web/src/glass.js';
import { buttonsKept } from '../web/src/glassway.js';
import { seatOf } from '../web/src/sidework.js';

afterEach(() => { GL.q = 1; });
describe('the size of the buttons', () => {
  it('is as drawn where nothing, or nonsense, is kept', () => { expect([buttonsKept(null), buttonsKept('x'), buttonsKept('0')]).toEqual([1, 1, 1]); });
  it('stays between .92 and 1.3', () => { expect([buttonsKept('.5'), buttonsKept('1.1'), buttonsKept('9')]).toEqual([.92, 1.1, 1.3]); });
  it('reaches the buttons that are placed by number, and they still end 28 from the foot', () => {
    GL.q = 1.3; const s = seatOf(1440, 900);
    expect([s.b, s.h, 900 - s.foot - s.h]).toEqual([73, 78, 28]);
  });
});
