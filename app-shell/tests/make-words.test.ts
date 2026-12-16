import { describe, expect, it } from 'vitest';
import type { Rail } from '../src/model/ask.js';
import { end, metered, openRun, runOf, viewOf } from '../src/run/runs.js';
import { costLine, doingOf } from '../web/src/doing.js';
import { failedOf } from '../web/src/makeWords.js';
import { d1 } from './d1.js';

/*
 * #508 (QA #5–#7): a person talking Korean saw the making card in English ("Building · 10.1k · 38s", "That page didn't
 * come together.") with no cause, and the done card of the 7th round lost its cost. The card speaks the talk's language,
 * a failure says what failed and what to do next, and the done card shows how long it took and what it cost, measured.
 */
describe('the making card speaks the talk\'s language', () => {
  const steps = [{ step: 'stage', stage: 'build', at: 1000 } as const, { step: 'write', chars: 10_100 } as const];
  it('says the stage, what is written and the time in Korean for a Korean talk, in English otherwise', () => {
    expect(doingOf(steps, 39_000, true)).toBe('만드는 중 · 10.1k · 38초');
    expect(doingOf(steps, 39_000)).toBe('Building · 10.1k · 38s');
    expect(doingOf([{ step: 'stage', stage: 'look', round: 1, of: 3 }], undefined, true)).toBe('화면 확인 중 · 1/3');
    expect(doingOf([{ step: 'check' }], undefined, true)).toBe('페이지 점검 중');
    expect(doingOf([{ step: 'search', query: 'x' } as never], undefined, true)).toBe('자료 읽는 중');
  });
  it('a failure says what failed and what to do next, in the talk\'s language; no English is left on a Korean card', () => {
    for (const code of ['PAGE_FAILED', 'MODEL_FAILED', 'MODEL_OFF', 'MODEL_BUSY', 'STOPPED', 'STALE', 'CHECK_FAILED', 'OFFLINE', 'MAKING', 'NOT_PUBLISHED', 'SCRIPT_HOST', 'UPLOAD_LIMIT', 'TIFFIN_LIMIT', 'SOMETHING_NEW']) {
      const ko = failedOf(code, true);
      expect(ko).toMatch(/[가-힣]/);
      expect(ko).not.toMatch(/[A-Za-z]{3,}/);
    }
    expect(failedOf('PAGE_FAILED', true)).toMatch(/다시/);
    expect(failedOf('PAGE_FAILED', false)).toMatch(/check/i);
  });
  it('the cost reads as dollars, with three places under ten cents', () => {
    expect(costLine(0.4234)).toBe('$0.42');
    expect(costLine(0.0421)).toBe('$0.042');
    expect(costLine(null)).toBeNull();
    expect(costLine(0)).toBeNull();
  });
});

describe('a run says what it cost once it has ended', () => {
  it('sums its ledger in dollars; a run still making, or on the person\'s own plan, says none', async () => {
    const { db, raw } = d1();
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
    const run = (await openRun(db, { person: 'p1', kind: 'make', lock: 'make:p1', track: null, asked: {}, rules: 'x' })).row;
    const house: Rail = { chat: async () => ({ text: 'ok', model: 'claude-opus-5-5', tokens: { in: 1000, out: 200 } }) };
    const rails = metered(db, run.id, { house });
    await rails.house!.chat({ tier: 'top', system: '', user: '', maxTokens: 1 });
    await rails.house!.chat({ tier: 'top', system: '', user: '', maxTokens: 1 });
    expect((await viewOf(db, (await runOf(db, run.id))!, 'https://staging.tiffin.club')).costUsd).toBeNull();
    await end(db, run.id, { state: 'failed', code: 'PAGE_FAILED' });
    expect((await viewOf(db, (await runOf(db, run.id))!, 'https://staging.tiffin.club')).costUsd).toBeCloseTo(0.016, 6);
  });
});
