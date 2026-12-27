import { describe, expect, it } from 'vitest';
import type { Ai } from '../web/src/ais.js';
import type { Ask } from '../web/src/asking.js';
import { roomOf } from '../web/src/room.js';

/*
 * What the room says (web/src/room.ts): where an ask is, both sides of the talk over it, and the one thing to do now. It is read by whoever
 * has just told an AI something and looks for its answer, so nothing in it may be guessed.
 */
const T = 1_000_000_000, ask = (x: Partial<Ask> = {}): Ask => ({ id: 'ak_1', page: 'pg_1', as: 'pg_1', words: 'Warmer light', at: T, state: 'waiting', for: 'Claude', ...x });
const ai = (name: string, hears = false): Ai => ({ name, hears }) as unknown as Ai;
const on = (talk: Ask['talk'] = []): Ask => ask({ state: 'taken', app: 'Claude', taken: T, heard: T, talk });

describe('the room', () => {
  it('says that the words are with nobody yet, and gives the one press that brings them there', () => {
    const r = roomOf(ask(), [ai('Claude'), ai('ChatGPT', true)], T + 1000);
    expect(r).toMatchObject({ is: 'unsent', who: 'Claude', says: 'Not with Claude yet', last: '', loud: -1, go: { is: 'open', name: 'Claude' }, give: 'ChatGPT' });
    expect(r.talk).toEqual([{ by: 'me', words: 'Warmer light', at: T }]);
    expect(roomOf(ask(), [], T + 1000).go).toEqual({ is: 'connect' });
  });
  it('sent, or taken, asks nothing of them: they can go and watch something else', () => {
    expect(roomOf(ask({ told: { app: 'Claude', at: T } }), [ai('Claude', true)], T + 5000)).toMatchObject({ is: 'asked', says: 'Sent to Claude', last: 'just now', go: { is: 'leave' }, give: null });
    expect(roomOf(on(), [ai('Claude')], T + 5000)).toMatchObject({ is: 'on', says: 'Claude is on it', last: 'Took it just now', go: { is: 'leave' } });
  });
  it('tells the last thing it did here, and when; never one it did not do', () => {
    const r = roomOf(on([{ who: 'did', words: 'read', at: T + 1000 }, { who: 'did', words: 'played', at: T + 60_000 }]), [], T + 180_000);
    expect(r.last).toBe('Played it through, 2m ago'); expect(r.talk).toHaveLength(1);
  });
  it('has both sides in the order they came, the AI’s newest read first, and says which of theirs has reached it', () => {
    const r = roomOf(on([{ who: 'ai', words: 'Dusk rather than noon', at: T + 1 }, { who: 'person', words: 'And slower', at: T + 2, told: T + 3 }, { who: 'ai', words: 'Slower, then', at: T + 4 }, { who: 'person', words: 'And quiet', at: T + 5 }]), [], T + 9000);
    expect(r.talk.map((w) => [w.by, w.words, w.heard])).toEqual([['me', 'Warmer light', undefined], ['ai', 'Dusk rather than noon', undefined], ['me', 'And slower', true], ['ai', 'Slower, then', undefined], ['me', 'And quiet', false]]);
    expect(r.loud).toBe(3);
  });
  it('gone quiet, says so, and offers the way to it and another of theirs', () => {
    expect(roomOf(on(), [ai('Claude'), ai('ChatGPT', true)], T + 11 * 60_000)).toMatchObject({ is: 'quiet', says: 'No word from Claude for 11m', go: { is: 'open', name: 'Claude' }, give: 'ChatGPT' });
  });
  it('what came is its last word, said once, and there to be played', () => {
    const done = ask({ state: 'done', app: 'Claude', ended: T + 9, said: 'The sea at dusk', made: { page: 'pg_1', version: 2 } });
    expect(roomOf(done, [], T + 10)).toMatchObject({ is: 'done', says: 'Claude changed it', talk: [{ by: 'me' }, { by: 'ai', words: 'The sea at dusk' }], loud: 1, go: { is: 'play' } });
    expect(roomOf({ ...done, talk: [{ who: 'ai', words: 'The sea at dusk', at: T + 8 }] }, [], T + 10).talk).toHaveLength(2);
    expect(roomOf({ ...done, made: { page: 'pg_2', version: 1 } }, [], T + 10).says).toBe('Claude made your spin-off');
  });
  it('what could not be made says why, and is there to be said another way', () => {
    expect(roomOf(ask({ state: 'failed', app: 'Claude', ended: T + 9, said: 'It needs your voice' }), [], T + 10)).toMatchObject({ is: 'failed', says: 'Claude could not make it', talk: [{ by: 'me' }, { by: 'ai', words: 'It needs your voice' }], go: { is: 'again' } });
  });
});
