import { describe, expect, it } from 'vitest';
import { heldAsk } from '../web/src/asking.js';
import { PROPOSED_MAX } from '../src/ask/proposed.js';
import { admit, BURST_MAX, BURST_WINDOW_MS, closed, COOLDOWN_MS, DEDUPE_MS, gateFor, gateOf, heldPageAsk, holdPageAsk, LABEL_MAX, opened, proposedOf, sentOf, whoHears, whyNot, type Gate } from '../web/src/pageask.js';

/*
 * What a page proposes with tiffin.ask() (web/src/pageask.ts): the words as the server keeps them, and the gate that keeps a
 * page from flooding a person's AI: one prompt at a time, a cooldown, the same words deduped, and a ceiling per minute.
 */
const answer = { ask: { id: 'ak_000000000001' } as never };

describe('what a page proposed', () => {
  it('is trimmed as the server keeps it: one paragraph, and nothing hidden in it', () => {
    expect(proposedOf({ words: '  Make   the sea\r\n\r\n\r\nwar\u200bmer  ' })).toEqual({ words: 'Make the sea warmer' });
    expect(proposedOf({ words: 'Angle A · Deep-dive', label: '  Angle   A ' })).toEqual({ words: 'Angle A · Deep-dive', label: 'Angle A' });
    expect(proposedOf({ words: 'Snow', label: '' })).toEqual({ words: 'Snow' });
    expect(proposedOf({ words: 'Snow', label: 7 })).toEqual({ words: 'Snow' });
  });
  it('keeps a label short, and refuses no words, too many, or no string at all', () => {
    expect(proposedOf({ words: 'Snow', label: 'x'.repeat(200) })!.label!.length).toBe(LABEL_MAX);
    for (const body of [null, undefined, 'words', [], {}, { words: 7 }, { words: '' }, { words: '   \n  ' }, { words: 'x'.repeat(PROPOSED_MAX + 1) }]) expect(proposedOf(body)).toBeNull();
    expect(proposedOf({ words: 'x'.repeat(PROPOSED_MAX) })!.words.length).toBe(PROPOSED_MAX);
  });
});

describe('the gate on a page’s prompts', () => {
  const T = 1_000_000_000;
  it('admits one prompt at a time, then holds a cooldown', () => {
    const g = gateOf();
    expect(admit(g, 'Angle A', T)).toEqual({ ok: true });
    opened(g, T);
    expect(admit(g, 'Angle B', T + 100)).toEqual({ ok: false, error: 'BUSY' });
    closed(g);
    expect(admit(g, 'Angle B', T + 100)).toEqual({ ok: false, error: 'COOLDOWN', retryIn: COOLDOWN_MS - 100 });
    expect(admit(g, 'Angle B', T + COOLDOWN_MS)).toEqual({ ok: true });
  });
  it('answers the same words again with the ask it already made, within DEDUPE_MS, and not after', () => {
    const g = gateOf();
    opened(g, T); closed(g); sentOf(g, 'Angle A', T, answer);
    expect(admit(g, 'Angle A', T + COOLDOWN_MS)).toEqual({ ok: false, error: 'DUPLICATE', answer });
    expect(admit(g, 'Angle B', T + COOLDOWN_MS)).toEqual({ ok: true });
    expect(admit(g, 'Angle A', T + DEDUPE_MS + COOLDOWN_MS)).toEqual({ ok: true });
  });
  it('lets a page put up so many prompts in a minute, then refuses until the oldest leaves the window', () => {
    const g = gateOf();
    for (let i = 0; i < BURST_MAX; i++) { opened(g, T + i * COOLDOWN_MS); closed(g); }
    const blocked = admit(g, 'One more', T + BURST_MAX * COOLDOWN_MS);
    expect(blocked).toMatchObject({ ok: false, error: 'RATE_LIMITED' });
    if (!blocked.ok && 'retryIn' in blocked) expect(blocked.retryIn).toBeGreaterThan(0);
    expect(admit(g, 'One more', T + BURST_WINDOW_MS)).toEqual({ ok: true });
  });
  it('counts a cancelled prompt as one put up: closing it frees the slot after the cooldown, not the rate', () => {
    const g = gateOf();
    for (let i = 0; i < BURST_MAX; i++) { expect(admit(g, `Cancel ${i}`, T + i * COOLDOWN_MS).ok).toBe(true); opened(g, T + i * COOLDOWN_MS); closed(g); }
    expect(admit(g, 'Next', T + BURST_MAX * COOLDOWN_MS)).toMatchObject({ ok: false, error: 'RATE_LIMITED' });
  });
  it('is each work\'s own: the same words from another work are never answered with the first work\'s ask', () => {
    const all = new Map<string, Gate>(), a = gateFor(all, 'pg_a');
    opened(a, T); closed(a); sentOf(a, 'Make the next chapter.', T, answer);
    expect(gateFor(all, 'pg_a')).toBe(a); expect(admit(gateFor(all, 'pg_a'), 'Make the next chapter.', T + COOLDOWN_MS)).toMatchObject({ error: 'DUPLICATE' });
    expect(admit(gateFor(all, 'pg_b'), 'Make the next chapter.', T + 100)).toEqual({ ok: true });
  });
  it('says why a send did not go through in one line', () => {
    expect(whyNot('ASK_LIMIT')).toBe('Too many asks are waiting already.');
    expect(whyNot('RATE_LIMITED')).toBe('Too many asks at once. Try again in a minute.');
    expect(whyNot('SERVER')).toBe('tiffin had a problem on its side. Try again.');
    expect(whyNot('SOMETHING_ELSE')).toBe('That did not go through.');
  });
});

describe('whom it goes to', () => {
  const ais = [{ name: 'Claude' }, { name: 'ChatGPT' }];
  it('is the AI on the sheet, and stays that one while the sheet is up, whichever called last since', () => {
    expect(whoHears(undefined, 'Claude', ais)).toEqual({ to: 'Claude', gone: false, others: ['ChatGPT'] });
    expect(whoHears('Claude', 'ChatGPT', ais)).toEqual({ to: 'Claude', gone: false, others: ['ChatGPT'] });
  });
  it('is no other when that one is gone: it is said, and the others are the person\'s to choose', () => {
    expect(whoHears('Claude', 'ChatGPT', [{ name: 'ChatGPT' }])).toEqual({ to: 'Claude', gone: true, others: ['ChatGPT'] });
    // Refused by tiffin before the list was read again.
    expect(whoHears('Claude', 'Claude', ais, 'Claude')).toEqual({ to: 'Claude', gone: true, others: ['ChatGPT'] });
    expect(whoHears('Claude', null, [])).toEqual({ to: 'Claude', gone: true, others: [] });
    expect(whoHears(undefined, null, [])).toEqual({ to: null, gone: false, others: [] });
  });
});

describe('proposed to someone not signed in', () => {
  const store = (): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> => { const m = new Map<string, string>(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }, removeItem: (k) => { m.delete(k); } }; };
  it('is kept in the tab for the sheet to come back once, for an hour, apart from what they said themselves', () => {
    const s = store(), h = { page: 'pg_a', key: 'k', words: 'Next chapter', at: 1000 };
    holdPageAsk(s, h); expect(heldAsk(s, 1000)).toBeNull();
    expect(heldPageAsk(s, 2000)).toEqual(h); expect(heldPageAsk(s, 2000)).toBeNull();
    holdPageAsk(s, h); expect(heldPageAsk(s, 1000 + 60 * 60_000)).toBeNull();
    holdPageAsk(s, h); holdPageAsk(s, null); expect(heldPageAsk(s, 2000)).toBeNull();
  });
});
