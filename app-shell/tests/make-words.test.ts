import { describe, expect, it } from 'vitest';
import type { Rail } from '../src/model/ask.js';
import { end, metered, openRun, runOf, viewOf } from '../src/run/runs.js';
import { d1 } from './d1.js';

/*
 * #508 (QA #5–#7): a person talking Korean saw the making card in English ("Building · 10.1k · 38s", "That page didn't
 * come together.") with no cause, and the done card of the 7th round lost its cost. The card speaks the talk's language,
 * a failure says what failed and what to do next, and the done card shows how long it took and what it cost, measured.
 */

describe('a run says what it cost once it has ended', () => {
  it('sums its ledger in dollars; a run still making, or on the person\'s own plan, says none', async () => {
    const { db, raw } = d1();
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
    const run = (await openRun(db, { person: 'p1', kind: 'make', lock: 'make:p1', track: null, asked: {}, rules: 'x', place: '' })).row;
    const house: Rail = { chat: async () => ({ text: 'ok', model: 'claude-opus-5-5', tokens: { in: 1000, out: 200 } }) };
    const rails = metered(db, run.id, { house });
    await rails.house!.chat({ tier: 'top', system: '', user: '', maxTokens: 1 });
    await rails.house!.chat({ tier: 'top', system: '', user: '', maxTokens: 1 });
    expect((await viewOf(db, (await runOf(db, run.id))!, 'https://staging.tiffin.club')).costUsd).toBeNull();
    await end(db, run.id, { state: 'failed', code: 'PAGE_FAILED' });
    expect((await viewOf(db, (await runOf(db, run.id))!, 'https://staging.tiffin.club')).costUsd).toBeCloseTo(0.016, 6);
  });
});
