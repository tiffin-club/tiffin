import { describe, expect, it } from 'vitest';
import { admit, BURST_MAX, BURST_WINDOW_MS, closed, COOLDOWN_MS, DEDUPE_MS, gateOf, LABEL_MAX, opened, proposedOf, sentOf, whyNot, WORDS_MAX } from '../web/src/pageask.js';

/*
 * What a page proposes with tiffin.ask() (web/src/pageask.ts): the words as the server keeps them, and the gate that keeps a
 * page from flooding a person's AI: one prompt at a time, a cooldown, the same words deduped, and a ceiling per minute.
 */
const answer = { ask: { id: 'ak_000000000001' } as never };

describe('what a page proposed', () => {
  it('is trimmed as the server keeps it: lines stand, runs of spaces become one, and empty lines collapse', () => {
    expect(proposedOf({ words: '  Make   the sea\r\n\r\n\r\nwarmer  ' })).toEqual({ words: 'Make the sea\n\nwarmer' });
    expect(proposedOf({ words: 'Angle A · Deep-dive', label: '  Angle   A ' })).toEqual({ words: 'Angle A · Deep-dive', label: 'Angle A' });
    expect(proposedOf({ words: 'Snow', label: '' })).toEqual({ words: 'Snow' });
    expect(proposedOf({ words: 'Snow', label: 7 })).toEqual({ words: 'Snow' });
  });
  it('keeps a label short, and refuses no words, too many, or no string at all', () => {
    expect(proposedOf({ words: 'Snow', label: 'x'.repeat(200) })!.label!.length).toBe(LABEL_MAX);
    for (const body of [null, undefined, 'words', [], {}, { words: 7 }, { words: '' }, { words: '   \n  ' }, { words: 'x'.repeat(WORDS_MAX + 1) }]) expect(proposedOf(body)).toBeNull();
    expect(proposedOf({ words: 'x'.repeat(WORDS_MAX) })!.words.length).toBe(WORDS_MAX);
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
  it('says why a send did not go through in one line', () => {
    expect(whyNot('ASK_LIMIT')).toBe('Too many asks are waiting already.');
    expect(whyNot('SIGN_IN')).toBe('Sign in to send this to your own AI.');
    expect(whyNot('NO_AI')).toBe('No AI connected yet.');
    expect(whyNot('SOMETHING_ELSE')).toBe('That did not go through.');
  });
});
