import { describe, expect, it } from 'vitest';
import { turnsOn } from '../web/src/sheet.js';

describe('a switch taken across by the finger', () => {
  it('stays on the side it is let go on', () => { expect(turnsOn(.7, 0)).toBe(true); expect(turnsOn(.3, 0)).toBe(false); });
  it('goes the way it was flicked, from either side', () => { expect(turnsOn(.2, .01)).toBe(true); expect(turnsOn(.8, -.01)).toBe(false); });
});
