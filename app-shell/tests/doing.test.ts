import { describe, expect, it } from 'vitest';
import { doingOf } from '../web/src/doing.js';

/*
 * What the making card says it is doing (staging 2026-12-10: "Writing · 3.4k" stood still for minutes while the page was
 * designed, built and looked at). The card says the stage the run is in, from the last step told.
 */
describe('the making card says the stage it is in', () => {
  it('names each stage, its round, and how much the stage has written', () => {
    expect(doingOf([])).toBe('Starting');
    expect(doingOf([{ step: 'read', title: 'a', url: 'https://a.example' }])).toBe('Reading');
    expect(doingOf([{ step: 'read', title: 'a', url: 'https://a.example' }, { step: 'stage', stage: 'design' }])).toBe('Designing the page');
    expect(doingOf([{ step: 'write', chars: 3400 }, { step: 'stage', stage: 'build' }])).toBe('Building the page');
    expect(doingOf([{ step: 'stage', stage: 'build' }, { step: 'write', chars: 12_000 }])).toBe('Building · 12.0k');
    expect(doingOf([{ step: 'write', chars: 22_000 }, { step: 'stage', stage: 'look', round: 1, of: 3 }])).toBe('Checking the screen · 1/3');
    expect(doingOf([{ step: 'stage', stage: 'fix', round: 1, of: 2 }])).toBe('Refining the details · 1/2');
    expect(doingOf([{ step: 'stage', stage: 'fix', round: 2, of: 2 }, { step: 'write', chars: 4000 }])).toBe('Refining · 4.0k');
    expect(doingOf([{ step: 'write', chars: 4000 }])).toBe('Writing · 4.0k');
    expect(doingOf([{ step: 'write', chars: 4000 }, { step: 'check' }])).toBe('Checking the page');
  });

  it('given the time, says how long the run has been in its stage, so a stage that thinks before it writes still moves', () => {
    // Owner 12-11: "Building the page" stood still for 200 s while the builder thought.
    const at = 1_000_000;
    expect(doingOf([{ step: 'stage', stage: 'build', at }], at + 42_400)).toBe('Building the page · 42s');
    expect(doingOf([{ step: 'stage', stage: 'build', at }, { step: 'write', chars: 6000, at: at + 50_000 }], at + 61_000)).toBe('Building · 6.0k · 61s');
    expect(doingOf([{ step: 'stage', stage: 'fix', round: 1, of: 2, at }], at - 3000)).toBe('Refining the details · 1/2 · 0s');
    expect(doingOf([{ step: 'stage', stage: 'build' }], at)).toBe('Building the page');
  });
});
