import { describe, expect, it } from 'vitest';
import { aiFor, aisOf, calledIn, fixesOf, handAt, lookSays, matesOf, offers, passTo, pinsOf, turnOf, wayOf, type Ai, type App } from '../web/src/ais.js';
import { AXIS } from '../src/make/devices.js';
import { ADVICE } from '../src/page/checks.js';
import { QUIET_MS, TOLD_MS, type Ask, type AsksOn, type Kept } from '../web/src/asking.js';

/* The AIs at the foot of a work that plays (web/src/ais.ts): each state is one tiffin knows, and the one thing said over them. */
const T = 1_000_000_000, ask = (x: Partial<Ask> = {}): Ask => ({ id: 'ak_000000000001', page: 'pg_1', as: 'pg_1', words: 'Warmer', at: T, state: 'waiting', ...x });
const on = (x: Partial<AsksOn> = {}): AsksOn => ({ may: true, mine: [], beside: [], shown: [], ...x });
const APPS: App[] = [{ name: 'Aside', live: true, at: 30 }, { name: 'ChatGPT', live: true, hears: 'on', at: 10 }, { name: 'Claude Code', live: true, at: 20 }, { name: 'Claude', live: true, hears: 'can', at: 5 }];

describe('who is at the foot of the work', () => {
  it('is each AI they have connected that may change a page, by the name it connected with, always in one order', () => {
    const more: App[] = [...APPS, { name: 'Google', live: true }, { name: 'Grok', live: false }, { name: 'Reader', live: true, may: ['tiffins'] }];
    expect(aisOf(more, null).map((a) => a.name)).toEqual(['Claude', 'Claude Code', 'ChatGPT', 'Aside']);
    expect(aisOf([...more].reverse(), null).map((a) => a.name)).toEqual(['Claude', 'Claude Code', 'ChatGPT', 'Aside']);
  });
  it('says one hears them only where what they say reaches it by itself', () => {
    expect(aisOf(APPS, null).map((a) => a.hears)).toEqual([false, false, true, false]);
  });
  it('says one was asked only once it was sent it, till it takes it, that it is on it till it goes quiet, and nothing of what is over', () => {
    const has = (a: Partial<Ask>, now = T + 1000) => aisOf(APPS, on({ mine: [ask(a)] }), now).filter((x) => x.has).map((x) => [x.name, x.has]);
    expect(has({ for: 'Claude' })).toEqual([]); expect(has({ for: 'ChatGPT' })).toEqual([['ChatGPT', 'asked']]);
    expect(has({ told: { app: 'ChatGPT', at: T } })).toEqual([['ChatGPT', 'asked']]);
    expect(has({ state: 'taken', app: 'Claude Code', taken: T, heard: T })).toEqual([['Claude Code', 'on']]);
    expect(has({ state: 'taken', app: 'Claude Code', taken: T, heard: T }, T + QUIET_MS + 1000)).toEqual([]);
    expect(has({ state: 'done', app: 'Claude' })).toEqual([]);
  });
  /* Owner 12-26: several AIs in one place, given work there. Whom the words go to is said as anyone calls another in a talk. */
  it('is called in the words, by "@" and how its name begins, and its name is no part of what is asked', () => {
    const ais = aisOf(APPS, null), of = (t: string) => { const c = calledIn(t, ais); return c && { ais: c.ais.map((a) => a.name), rest: c.rest, sure: c.sure }; };
    expect(of('@')).toEqual({ ais: ['Claude', 'Claude Code', 'ChatGPT', 'Aside'], rest: '', sure: false });
    expect(of('Warmer light @ch')).toEqual({ ais: ['ChatGPT'], rest: 'Warmer light ', sure: false }); expect(of('@chatgpt ')).toEqual({ ais: ['ChatGPT'], rest: '', sure: true });
    // One name begins as another does: it is whole once what follows is no part of the other.
    expect(of('@claude ')).toEqual({ ais: ['Claude', 'Claude Code'], rest: '', sure: false }); expect(of('@Claude c')!.ais).toEqual(['Claude Code']);
    expect(of('@Claude warmer')).toEqual({ ais: ['Claude'], rest: 'warmer', sure: true }); expect(of('Snow, @Claude Code by the sea')).toEqual({ ais: ['Claude Code'], rest: 'Snow, by the sea', sure: true });
    // Nobody of theirs: only what they wrote.
    for (const t of ['Warmer', 'ana@chat', '@nobody', 'at @ noon', '@ ']) expect(of(t)).toBeNull(); expect(calledIn('@', [])).toBeNull();
  });
});

/* Owner 12-26: a workshop for the AIs one has, each brought to the work and given its part. A mark with a ring said nothing of whom one speaks to. */
describe('the workshop: each of them by name, with what it is at', () => {
  const mates = (x: Partial<AsksOn> = {}, now = T + 1000) => matesOf(aisOf(APPS, on(x), now), APPS, on(x), now), of = (name: string, x: Partial<AsksOn>, now?: number) => { const m = mates(x, now).find((a) => a.name === name)!; return [m.is, m.says, m.part]; };
  it('says in words what a mark had to be learned for: who listens now, and when each of the others was last here', () => {
    expect(mates({}, T).map((m) => [m.name, m.is, m.says])).toEqual([['ChatGPT', 'hears', 'Listening'], ['Aside', 'away', expect.stringMatching(/^Here .+/)], ['Claude Code', 'away', expect.stringMatching(/^Here .+/)], ['Claude', 'away', expect.stringMatching(/^Here .+/)]]);
    expect(matesOf([{ name: 'New', hears: false }], [], null, T)[0]).toMatchObject({ is: 'away', says: 'Connected' });
  });
  it('and shows each its own part of this work, for as long as that is so', () => {
    const two = { mine: [ask({ id: 'a', words: 'Warmer light', state: 'taken', app: 'Claude', taken: T, heard: T }), ask({ id: 'b', words: 'A shorter title', for: 'ChatGPT' })] };
    expect(of('Claude', two)).toEqual(['on', 'On it', 'Warmer light']); expect(of('ChatGPT', two)).toEqual(['asked', 'Sent', 'A shorter title']);
    expect(mates(two).slice(0, 2).map((m) => m.name)).toEqual(['Claude', 'ChatGPT']);
    // What was said to one that hears nothing by itself is with it once they open it there; one that went quiet is not said to be on it.
    expect(of('Aside', { mine: [ask({ for: 'Aside' })] })).toEqual(['unsent', 'Open it to start', 'Warmer']);
    expect(of('Claude', two, T + QUIET_MS + 1000)[0]).toBe('away');
    expect(of('Aside', { held: { change: 'c', app: 'Aside', before: 1, ready: true } })).toEqual(['came', 'Changed it', undefined]);
  });
});

describe('whom the next words go to', () => {
  const ais = aisOf(APPS, null), hands = [{ v: 1, app: 'Aside' }, { v: 3, app: 'ChatGPT' }];
  it('is the AI the page is in the hands of, and where that one is not here the one that called last', () => {
    expect(aiFor(ais, APPS, on({ hands }))).toBe('ChatGPT');
    expect(aiFor(ais, APPS, on({ hands: [{ v: 1, app: 'Grok' }] }))).toBe('Aside');
    expect(aiFor(ais, APPS, on())).toBe('Aside'); expect(aiFor([], [], on())).toBeNull();
  });
  it('and what no AI is on can be given to another', () => {
    const waits = ask({ for: 'Claude' }), busy = ask({ id: 'b', state: 'taken', app: 'Claude', taken: T, heard: T });
    expect(passTo(on({ mine: [waits] }), 'ChatGPT', T)).toBe(waits); expect(passTo(on({ mine: [waits] }), 'Claude', T)).toBeNull();
    expect(passTo(on({ mine: [busy] }), 'ChatGPT', T + 1000)).toBeNull(); expect(passTo(on({ mine: [busy] }), 'ChatGPT', T + QUIET_MS + 1000)).toBe(busy);
    expect(passTo(on({ mine: [ask({ told: { app: 'ChatGPT', at: T } })] }), 'Claude', T + 1000)).toBeNull();
  });
  it('names what was the page before by the AI that had put it up', () => {
    expect([1, 2, 3, 9].map((v) => handAt(on({ hands }), v))).toEqual(['Aside', 'Aside', 'ChatGPT', 'ChatGPT']);
    expect(handAt(on({ hands }), 'abc')).toBeNull(); expect(handAt(on(), 1)).toBeNull();
  });
});

describe('what can be said in one press', () => {
  it('is what a look found of the page, three at most, and never twice; of a page nothing was found of, nothing', () => {
    expect(fixesOf(on())).toEqual([]); expect(fixesOf(on({ fixes: ['NEW_CODE'] }))).toEqual([]);
    const f = fixesOf(on({ fixes: ['POSTER', 'TEXT_WALL', 'LEANS_LEFT', 'WORD_BROKEN'] })); expect(f).toHaveLength(3);
    expect(fixesOf(on({ fixes: ['POSTER'], mine: [ask({ words: 'Give it a picture, and motion' })] }))).toEqual([]);
    expect(fixesOf(on({ fixes: ['POSTER'], mine: [ask({ words: 'Give it a picture, and motion', state: 'done' })] }))).toHaveLength(1);
    // Two codes of one thing are said once.
    expect(fixesOf(on({ fixes: ['H_OVERFLOW', 'OFF_SCREEN'] }))).toEqual(['Make it fit every screen']);
  });
  it('is the way to the AI that waits to be opened, and none where the words reach it by themselves', () => {
    const ais = aisOf(APPS, null);
    expect(wayOf(ask({ for: 'Claude' }), ais, T)).toMatchObject({ name: 'Claude', open: expect.stringMatching(/^https:\/\/claude\.ai\/new\?q=/) });
    expect(wayOf(ask({ for: 'Aside' }), ais, T)).toMatchObject({ name: 'Aside', open: null, copy: expect.stringMatching(/^Take ask/) });
    expect(wayOf(ask({ for: 'ChatGPT' }), ais, T + 1000)).toBeNull(); expect(wayOf(ask({ for: 'ChatGPT', told: { app: 'ChatGPT', at: T } }), ais, T + 1000)).toBeNull();
    // It did not take it after all.
    expect(wayOf(ask({ for: 'ChatGPT', told: { app: 'ChatGPT', at: T } }), ais, T + TOLD_MS)?.name).toBe('ChatGPT');
    expect(wayOf(ask({ state: 'taken', app: 'Claude', taken: T, heard: T }), ais, T + 1000)).toBeNull(); expect(wayOf(null, ais, T)).toBeNull(); expect(wayOf(ask(), [], T)).toBeNull();
  });
});

describe('the one thing said over them', () => {
  const held: Kept = { change: 'n1', said: 'Calmer', app: 'Claude', before: 2, ready: true }, none = new Set<string>();
  it('is the ask that moved last; two at once, the other shows on its mark', () => {
    const a = ask({ id: 'a', state: 'taken', app: 'Claude', taken: T, heard: T }), b = ask({ id: 'b', state: 'taken', app: 'ChatGPT', taken: T + 5, heard: T + 5 }), o = on({ mine: [a, b] });
    expect(turnOf(o, none, null)).toMatchObject({ is: 'taken', ask: b }); expect(aisOf(APPS, o, T + 9).filter((x) => x.has).map((x) => x.name)).toEqual(['Claude', 'ChatGPT']);
  });
  it('is a change that waits for their word before what is over, and an ask under way before that', () => {
    const over = ask({ state: 'done', ended: T, made: { page: 'pg_1', version: 3 } }), open = ask({ id: 'c', at: T + 9 });
    expect(turnOf(on({ held, mine: [over] }), none, { of: 'n1', was: false })).toMatchObject({ is: 'held', ask: null, held, turns: true });
    expect(turnOf(on({ held, mine: [over, open] }), none, null)).toMatchObject({ is: 'waiting', ask: open, held });
  });
  it('turns to what was only of what it speaks of, and offers to show what came once', () => {
    const came = ask({ state: 'done', ended: T, made: { page: 'pg_2', version: 1 }, to: { name: 'Ben' } }), o = on({ mine: [came] });
    expect(turnOf(o, none, { of: came.id, was: false })).toMatchObject({ turns: true, shows: true });
    expect(turnOf(o, none, { of: came.id, was: true })).toMatchObject({ turns: true, shows: false }); expect(turnOf(o, none, { of: 'other', was: false })).toMatchObject({ turns: false, shows: false });
    expect(turnOf(on({ mine: [{ ...came, to: { name: 'Ben', shown: T } }] }), none, { of: came.id, was: false }).shows).toBe(false);
  });
  it('is who else is at the work where there is nothing of theirs, and nothing where there is nobody', () => {
    expect(turnOf(on({ beside: [{ name: 'Ana', picture: '', app: 'Claude', since: T, maker: 0 }] }), none, null).is).toBe('beside'); expect(turnOf(on(), none, null).is).toBe('idle');
  });
});

describe('tiffin’s look at their page, in words', () => {
  it('says where it plays, where something was found, and where it has not been', () => {
    expect(lookSays({ is: 'passed', on: { phone: 'ok', tablet: 'ok', web: 'ok' } })).toBe('Plays on a phone, a tablet and a computer');
    expect(lookSays({ is: 'passed', on: { phone: 'ok', tablet: 'unchecked', web: 'fix' } })).toBe('Plays on a phone. Something to mend on a computer. Not looked at yet on a tablet');
  });
  // A code nobody gave a word is found and never said (src/make/devices.ts); what is only advice is not theirs to mend.
  it('has a word for all that a look can find of a page', () => {
    for (const code of [...Object.keys(AXIS), 'THROWS', 'VOID', 'DEAD_TOUCH']) if (!ADVICE.includes(code)) expect(fixesOf(on({ fixes: [code] })), code).toHaveLength(1);
  });
});

describe('what an AI noticed', () => {
  const n = (app: string, words = 'Bigger numbers', at?: { x: number; y: number; w: number; h: number }) => ({ app, words, ...(at ? { at } : {}) }), AT = { x: 195, y: 190, w: 390, h: 844 };
  const seen = (x: Partial<AsksOn>): (string | undefined)[] => aisOf(APPS, on(x), T).flatMap((a) => (a.noticed ? [a.name] : []));
  it('is on the AI that left it, while that one is here and nothing they said is about it', () => {
    const noticed = [n('Claude'), n('Aside', 'Warmer'), n('Grok')];
    expect(seen({ noticed })).toEqual(['Claude', 'Aside']);
    expect(seen({ noticed, mine: [ask({ for: 'Claude', words: 'Slower' })] })).toEqual(['Aside']);
    // Said to another in the same words.
    expect(seen({ noticed, mine: [ask({ state: 'taken', app: 'ChatGPT', words: 'Warmer', heard: T })] })).toEqual(['Claude']);
    expect(seen({ noticed, mine: [ask({ state: 'failed', for: 'Claude' })] })).toEqual(['Claude', 'Aside']);
  });
  it('is one press from being said, before what the look found, and not twice', () => {
    const o = on({ fixes: ['WORD_BROKEN', 'LEANS_LEFT', 'POSTER'] }), a: Ai = { name: 'Claude', hears: false, noticed: n('Claude') };
    expect(offers(o, a, '')).toEqual(['Bigger numbers', 'Mend the words cut in two', 'Fill the empty strip on the right']);
    expect(offers(o, a, 'Bigger numbers')).toEqual(['Mend the words cut in two', 'Fill the empty strip on the right', 'Give it a picture, and motion']);
    expect(offers(o, { ...a, noticed: n('Claude', 'Mend the words cut in two') }, '')).toHaveLength(3); expect(offers(null, undefined, '')).toEqual([]);
  });
  it('stands on the work where it was seen, on a stage near the size of that screen and nowhere else', () => {
    const ais: Ai[] = [{ name: 'Claude', hears: false, noticed: n('Claude', 'Bigger numbers', AT) }, { name: 'Aside', hears: false, noticed: n('Aside') }], at = (w: number, h: number) => pinsOf(ais, { w, h }).map((p) => [p.app, p.x, p.y]);
    expect(at(390, 844)).toEqual([['Claude', 195, 190]]); expect(at(430, 932)).toEqual([['Claude', 215, 210]]);
    expect(at(375, 667)).toEqual([]); expect(at(1440, 900)).toEqual([]);
  });
  it('is whole at an edge, and beside another at the same point', () => {
    const pin = (name: string, x: number, y: number): Ai => ({ name, hears: false, noticed: n(name, name, { ...AT, x, y }) }), at = (...ais: Ai[]) => pinsOf(ais, { w: 390, h: 844 }).map((p) => [p.x, p.y]);
    expect(at(pin('Claude', 0, 0), pin('Aside', 390, 300))).toEqual([[28, 28], [362, 300]]);
    expect(at(pin('Claude', 195, 190), pin('ChatGPT', 200, 196), pin('Aside', 195, 190))).toEqual([[195, 190], [139, 196], [251, 190]]);
  });
});
