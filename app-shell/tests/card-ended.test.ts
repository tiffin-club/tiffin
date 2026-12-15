import { describe, expect, it } from 'vitest';
import { cardEndedOf } from '../web/src/doing.js';

/*
 * #508 on staging (QA 12-15): a page is shown as soon as it can be kept, and the look and the fixes go on behind it, so
 * its card is a made card before the run ends. The run's end then brought the measured cost and the whole time, and the
 * card, already made, kept neither: no "$" on any made card whose page was shown early, which is most of them.
 */
describe('a made card takes what the run says at its end', () => {
  const shown = { id: 1, steps: [], made: { id: 'pg_1', title: 'Spas', color: '#123', link: 'https://x/?p=pg_1', took: 259_000 } };
  const end = { made: { id: 'pg_1', title: 'Spas', color: '#123', link: 'https://x/?p=pg_1', took: 329_000, cover: null, cost: 0.637967 } };

  it('a card shown early gets the cost and the whole time, and keeps the rest', () => {
    expect(cardEndedOf(shown, end)).toEqual({ ...shown, made: { ...shown.made, took: 329_000, cost: 0.637967 } });
  });

  it('a card still making becomes the made one, or the failed one', () => {
    const making: { id: number; steps: never[]; made?: typeof shown.made } = { id: 1, steps: [] };
    expect(cardEndedOf(making, end)).toEqual({ id: 1, steps: [], ...end });
    expect(cardEndedOf(making, { failed: 'Not made' })).toEqual({ id: 1, steps: [], failed: 'Not made' });
  });

  it('a card shown early is not turned into a failure by a stop after it', () => {
    expect(cardEndedOf(shown, { failed: 'Stopped' })).toBe(shown);
  });
});
