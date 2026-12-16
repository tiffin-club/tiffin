import { describe, expect, it } from 'vitest';
import { doingOf, cardShownOf, gateOf } from '../web/src/doing.js';

/*
 * What the making card says it is doing (staging 2026-12-10: "Writing · 3.4k" stood still for minutes while the page was
 * designed, built and looked at). The card says the stage the run is in, from the last step told.
 */
describe('the making card says the stage it is in', () => {
  it('names each stage, its round, and how much the stage has written', () => {
    // Nothing told yet: no waiting line, only the card's clock and dot move.
    expect(doingOf([])).toBe('');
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

describe('a page shown while its run still works on it', () => {
  it('the card becomes its link once, as soon as the run has a page', () => {
    const v = { page: { id: 'pg_1', title: 'Orbits', color: '#0F1A2E' }, link: 'https://app.example/?p=pg_1', startedAt: 1000 };
    expect(cardShownOf(v, {}, 61_000)).toEqual({ made: { id: 'pg_1', title: 'Orbits', color: '#0F1A2E', link: 'https://app.example/?p=pg_1', took: 60_000 } });
    expect(cardShownOf(v, { made: { id: 'pg_1' } }, 90_000)).toBeNull();
    expect(cardShownOf({ ...v, page: null, link: null }, {}, 61_000)).toBeNull();
  });
});

describe('the done card says what the gates measured, never a tick it did not measure', () => {
  const step = (v: Record<string, string>) => [{ step: 'stage' }, { step: 'gate', v }];
  const all = (x: string) => ({ g1: x, g2: x, g3: x, g4: x, g5: x });
  it('all five passed, the gates that failed, or the ones no eyes reached', () => {
    expect(gateOf(step(all('pass')), false)).toBe('G1–G5 ✓');
    expect(gateOf(step(all('pass')), true)).toBe('G1~G5 통과');
    expect(gateOf(step({ ...all('pass'), g3: 'fail' }), false)).toBe('G3 ✗');
    expect(gateOf(step({ ...all('pass'), g2: 'fail', g3: 'fail' }), true)).toBe('G2·G3 미통과');
    expect(gateOf(step({ ...all('unchecked'), g1: 'pass' }), false)).toBe('G2–G5 not checked');
    expect(gateOf(step({ ...all('unchecked'), g1: 'pass' }), true)).toBe('G2~G5 미검사');
    expect(gateOf(step({ ...all('pass'), g2: 'unchecked', g4: 'unchecked' }), false)).toBe('G2 G4 not checked');
    expect(gateOf(step({ ...all('pass'), g4: 'unchecked' }), true)).toBe('G4 미검사');
    expect(gateOf([{ step: 'stage' }], false)).toBeNull();
  });
});
