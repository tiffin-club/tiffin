import { describe, expect, it } from 'vitest';
import { scopeMay } from '../web/src/talked.js';

/*
 * Spec 12-11 (baseline 2): turning to another tiffin turns the talk to it, but only when no talk is going on. A talk the
 * person is in is never replaced by a proposal for the tiffin they swiped to.
 */
describe('a tiffin turned to may speak first', () => {
  it('over the talk at rest: the greeting, a question waiting, or another tiffin’s proposal', () => {
    expect(scopeMay([{ step: 'home' }])).toBe(true);
    expect(scopeMay([{ step: 'align' }])).toBe(true);
    expect(scopeMay([{ step: 'talk', scope: 'F1 2026', lines: ['Abu Dhabi is next.'] }])).toBe(true);
  });
  it('never over a talk the person is in, a page being made, or a step of joining', () => {
    expect(scopeMay([{ step: 'home', answer: 'Keep F1' }, { step: 'talk', lines: ['On it.'] }])).toBe(false);
    expect(scopeMay([{ step: 'talk', scope: 'F1 2026', answer: 'Race preview' }, { step: 'talk', waiting: true }])).toBe(false);
    expect(scopeMay([{ step: 'talk', lines: [], making: { id: 1, from: 0, steps: [] } }])).toBe(false);
    expect(scopeMay([{ step: 'born' }])).toBe(false);
    expect(scopeMay([{ step: 'apps' }])).toBe(false);
  });
});
