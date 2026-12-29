import { describe, expect, it } from 'vitest';
import type { Ask } from '../web/src/asking.js';
import { lastHeard, lastOf, standSays, stateOf, talkAt, turnsOf, type TalkMode } from '../web/src/talkplace.js';

/* The talk with an AI over a work (web/src/talkplace.ts): where it stands, as it was drawn, on a phone (390x844, keys 336) and at a desk (1440x900). */
const box = (W: number, H: number, mode: TalkMode, room = false, full = false, keys = 0): number[] => { const p = talkAt(W, H, { mode, room, full, keys }); return [p.x, H - (p.low ?? 24) - p.tall, p.w, p.tall]; };
describe('where the talk stands', () => {
  it('on a phone: on the keys, at the foot, and what was said under the middle', () => {
    expect(box(390, 844, 'type', false, false, 336)).toEqual([16, 438, 358, 60]);
    expect(box(390, 844, 'speak')).toEqual([16, 756, 358, 64]);
    expect(box(390, 844, 'room')).toEqual([16, 756, 358, 64]);
    const room = talkAt(390, 844, { mode: 'room', room: true, full: false, keys: 0 }); expect([room.rx, room.top, room.rw]).toEqual([28, 426, 334]);
    expect(talkAt(390, 844, { mode: 'type', room: true, full: false, keys: 336 }).top).toBeNull();
  });
  it('at a desk: in the place of the buttons, and in the talk beside the work', () => {
    expect(box(1440, 900, 'type')).toEqual([742, 808, 568, 64]);
    expect(box(1440, 900, 'type', false, true)).toEqual([440, 808, 560, 64]);
    expect(box(1440, 900, 'room')).toEqual([742, 710, 568, 64]); expect(box(1440, 900, 'type', true)).toEqual([742, 710, 568, 64]);
    expect(talkAt(1440, 900, { mode: 'room', room: true, full: false, keys: 0 }).top).toBe(126);
  });
  it('the colour covers all of the work only while the talk is written in over the keys', () => {
    const at = (mode: TalkMode, room: boolean, keys = 0): number[] => talkAt(390, 844, { mode, room, full: false, keys }).ground.map((n) => Math.round(n * 100) / 100);
    expect(at('room', true)).toEqual([.33, .53]); expect(at('type', false, 336)).toEqual([.26, .46]); expect(at('type', true, 336)).toEqual([-.3, .1]); expect(at('speak', false)).toEqual([.24, .64]);
  });
});

const ask = (o: Partial<Ask>): Ask => ({ id: 'ak_1', page: 'pg_1', as: 'pg_1', words: 'Dawn light', at: 1000, state: 'waiting', ...o }) as Ask, NOW = 100_000_000;
describe('what was said', () => {
  it('each thing the person said, with the lines of the AI under it, and how it ended once', () => {
    const t = turnsOf([ask({ id: 'ak_2', at: 9000, words: 'Now the letters' }), ask({ state: 'done', said: 'Done', says: [{ id: 1, app: 'Claude', said: 'On it', at: 2000 }, { id: 2, said: 'Keep the bottle', at: 3000 }, { id: 3, app: 'Claude', said: 'Done', at: 4000 }] })]);
    expect(t.map((x) => [x.words, x.its.map((i) => i.said)])).toEqual([['Dawn light', ['On it']], ['Keep the bottle', ['Done']], ['Now the letters', []]]);
  });
  it('what others showed them is no part of it', () => expect(turnsOf([ask({ by: { name: 'Ben', picture: '' } })])).toEqual([]));
  it('says how it stands only by what tiffin saw', () => {
    const old = NOW - 60 * 60_000, hears = [{ name: 'Claude', hears: true }];
    expect(stateOf(ask({ at: NOW - 1000 }), hears, NOW)).toBe('told'); expect(stateOf(ask({ at: NOW - 1000 }), [{ name: 'Claude' }], NOW)).toBe('none'); expect(stateOf(ask({ at: old }), hears, NOW)).toBe('none');
    expect(stateOf(ask({ state: 'taken', app: 'Claude', at: old, heard: NOW - 1000 }), hears, NOW)).toBe('on'); expect(stateOf(ask({ state: 'taken', app: 'Claude', at: old, heard: old }), hears, NOW)).toBe('mute');
    expect(stateOf(ask({ state: 'taken', app: 'Claude', at: old, heard: old, asking: { said: 'Gold?', answers: ['Yes', 'No'], at: old } }), hears, NOW)).toBe('ask');
    expect(lastOf([ask({ id: 'ak_1', at: 1 }), ask({ id: 'ak_3', at: 3 }), ask({ id: 'ak_2', at: 2 })])?.id).toBe('ak_3'); expect([standSays('on', 'Claude'), standSays('none', 'Claude')]).toEqual(['Claude is on it', 'Not picked up yet']);
    expect(lastHeard(old, NOW)).toBe('Last heard 1 hour ago'); expect(lastHeard(NOW - 6 * 60_000, NOW)).toBe('Last heard 6 minutes ago');
  });
});
