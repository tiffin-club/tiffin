import { describe, expect, it } from 'vitest';
import { madeCard } from '../web/src/stand.js';

/*
 * QA 12-12 (staging, external sign-in): a reload lost the card of the page just made.
 */

describe('a reload gives back the card of a page made before it', () => {
  const run = (o: Record<string, unknown> = {}) => ({ id: 'run_1', kind: 'make', state: 'made', steps: [], tiffin: { name: 'Sea', fresh: false }, startedAt: 1000, endedAt: 61_000 as number | null, page: { id: 'pg_7', title: 'Tide table', color: '#123', tiffin: 'Sea' }, link: 'https://staging.tiffin.club/?p=pg_7' as string | null, ...o });
  it('the card of a page made before the reload keeps its link, title and time', () => {
    expect(madeCard(run(), 5)).toMatchObject({ id: 5, run: 'run_1', tiffin: { name: 'Sea' }, made: { id: 'pg_7', title: 'Tide table', link: 'https://staging.tiffin.club/?p=pg_7', took: 60_000 } });
    expect(madeCard(run({ state: 'failed' }), 5)).toBeNull();
    expect(madeCard(run({ link: null }), 5)).toBeNull();
  });
});
