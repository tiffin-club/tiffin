import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { allOf, backLine, besideLine, cameOf, handsOf, handTo, heldAsk, heldLine, holdAsk, inTurn, lineOf, madeByOf, nowOf, paceOf, QUIET_MS, short, standOf, toHand, toHear, TOLD_MS, type Ask, type AsksOn } from '../web/src/asking.js';
import { QUIET_MS as SERVERS } from '../src/ask/asks.js';

/*
 * What the stage says of an ask (web/src/asking.ts), beside a work that plays: every word of it is of something that happened.
 */
const T = 1_000_000_000, ask = (x: Partial<Ask> = {}): Ask => ({ id: 'ak_000000000001', page: 'pg_1', as: 'pg_1', words: 'Warmer', at: T, state: 'waiting', ...x });
const none: AsksOn = { may: true, mine: [], beside: [], shown: [] };

describe('a long text', () => {
  const long = 'Change these:\n- the light, warmer\n- ' + 'the sea, slower. '.repeat(200);
  it('is one short line where it is only named, and reaches the AI by its id', () => {
    expect(short('Warmer\nlight')).toBe('Warmer light'); expect(short(long).length).toBeLessThanOrEqual(80); expect(short(long)).toMatch(/^Change these: - the light, warmer - .*…$/);
    const to = handTo({ name: 'Claude', link: { id: 'claude', chat: 'https://claude.ai/new' } } as never, [ask({ words: long })]);
    expect(decodeURIComponent(to.open!)).toContain('Take ask ak_000000000001 from tiffin: "Change these: - the light'); expect(to.open!.length).toBeLessThan(600);
  });
});

describe('an ask in one line', () => {
  it('names an app only once that app has it, and says when it has gone quiet', () => {
    expect(lineOf(ask(), [], T)).toBe('No AI connected yet');
    // Kept here, and with nobody: that is what it says, and never that one is waited for, nor that there is none before they are read.
    expect([lineOf(ask()), lineOf(ask({ for: 'Aside' }))]).toEqual(['Not with an AI yet', 'Not with Aside yet']); expect(standOf(ask({ for: 'ChatGPT' }), null, T)).toBe('unsent');
    expect(lineOf(ask(), [{ name: 'Aside' }], T)).toBe('Not with Aside yet');
    expect(lineOf(ask(), [{ name: 'Aside' }, { name: 'Claude' }], T)).toBe('Not with an AI yet');
    const taken = ask({ state: 'taken', app: 'Claude', taken: T, heard: T });
    expect(lineOf(taken, [{ name: 'Aside' }], T + 60_000)).toBe('Claude is on it');
    // By the model it said it is, where it said one.
    expect(lineOf({ ...taken, model: 'claude-opus-5-6', thinking: 'medium' }, [], T + 60_000)).toBe('Claude Opus 5.6 is on it'); expect(madeByOf({ ...taken, model: 'claude-opus-5-6', thinking: 'medium' })).toBe('Claude Opus 5.6 · Medium'); expect(madeByOf(taken)).toBe('Claude');
    expect(lineOf(taken, [], T + QUIET_MS + 60_000)).toBe('No word from Claude for 11m');
    // What the AI that has it last said of how its work goes (take_ask with working) is what the line says, while it stands.
    expect(lineOf({ ...taken, working: { said: 'Making the sea warmer.', at: T + 60_000 } }, [], T + 61_000)).toBe('Making the sea warmer.');
    expect(lineOf({ ...taken, working: { said: 'Making the sea warmer.', at: T } }, [], T + QUIET_MS + 60_000)).toBe('No word from Claude for 11m');
    expect(QUIET_MS).toBe(SERVERS);
  });
  it('says an app was sent it, which is not that it is on it, and hands it over again where that app does not take it', () => {
    const told = ask({ told: { app: 'ChatGPT', at: T } });
    expect(lineOf(told, [], T + 1000)).toBe('Sent to ChatGPT'); expect(lineOf(told, [], T + TOLD_MS)).toBe('No answer from ChatGPT');
    expect(toHand([told, ask({ id: 'b' }), ask({ id: 'c', state: 'taken', app: 'Claude', heard: T })], T + 1000).map((a) => a.id)).toEqual(['b']);
    expect(toHand([told], T + TOLD_MS)).toEqual([told]);
  });
  it('was sent to nobody where the one it was said to does not hear by itself, whoever else does', () => {
    const ais = [{ name: 'ChatGPT', hears: true }, { name: 'Aside' }];
    expect(lineOf(ask({ for: 'Aside' }), ais, T)).toBe('Not with Aside yet'); expect(lineOf(ask({ for: 'Aside' }), [], T)).toBe('Not with Aside yet');
    // One that hears gets it in a moment; where it did not, that is said too.
    expect(lineOf(ask({ for: 'ChatGPT' }), ais, T)).toBe('Sending to ChatGPT'); expect(lineOf(ask({ for: 'ChatGPT' }), ais, T + TOLD_MS)).toBe('Not with ChatGPT yet');
  });
  it('stands in one of four ways, the same wherever it shows', () => {
    const ais = [{ name: 'ChatGPT', hears: true }, { name: 'Claude' }], told = { app: 'ChatGPT', at: T }, on = ask({ state: 'taken', app: 'Claude', heard: T });
    expect([ask({ for: 'Claude' }), ask({ for: 'ChatGPT' }), ask({ told }), on].map((a) => standOf(a, ais, T + 1000))).toEqual(['unsent', 'asked', 'asked', 'on']);
    expect([ask({ for: 'ChatGPT' }), ask({ told }), on].map((a) => standOf(a, ais, T + QUIET_MS + 1000))).toEqual(['unsent', 'quiet', 'quiet']);
  });
  it('says what changed, or why it did not, in the words of the app that did it', () => {
    expect(lineOf(ask({ state: 'done', app: 'Claude', said: 'The sea at dusk' }))).toBe('The sea at dusk');
    expect(lineOf(ask({ state: 'failed', app: 'Claude', said: 'The port has no open list' }))).toBe('The port has no open list');
    expect(lineOf(ask({ state: 'failed', app: 'ChatGPT' }))).toBe('ChatGPT could not make it');
  });
  it('says who sees what came, while its check has not passed', () => {
    const came = (check?: 'yours' | 'waits' | 'no') => ask({ state: 'done', made: { page: 'pg_1', version: null, ...(check ? { check } : {}) } });
    expect([came('yours'), came('waits'), came('no'), came()].map(heldLine)).toEqual(['Yours alone until you keep it', 'Yours alone until its check passes', 'Yours alone: its check did not pass', '']);
  });
});

describe('the one ask the stage speaks of', () => {
  it('is what moved last, of those open and those whose end they have not seen; one they stopped is not spoken of', () => {
    const open = ask({ id: 'a' }), done = ask({ id: 'b', state: 'done', ended: T + 9 }), old = ask({ id: 'c', state: 'done', ended: T + 20, seen: true }), let_go = ask({ id: 'd', state: 'stopped', ended: T + 30 });
    expect(nowOf([old, let_go], new Set())).toBeNull();
    expect(nowOf([open, done, old, let_go], new Set())?.id).toBe('b');
    expect(nowOf([open, done, old, let_go], new Set(['c']))?.id).toBe('c');
  });
  it('says who else is at the work, and whether that is the work itself or a spin-off', () => {
    const b = (name: string, maker = 0) => ({ name, picture: '', app: 'Claude', since: T, maker });
    expect([[b('Ana')], [b('Ben', 1)], [b('Ana'), b('Ben', 1), b('Cy')]].map(besideLine)).toEqual(['Ana is making a spin-off', 'Ben is changing it', 'Ana and 2 more are at it']);
  });
  it('is asked after often while something is open or someone is there, and seldom while nothing is', () => {
    expect(paceOf(none)).toBeGreaterThan(10_000);
    expect(paceOf({ ...none, mine: [ask()] })).toBeLessThan(5_000);
    expect(paceOf({ ...none, mine: [ask({ state: 'done' })] })).toBe(paceOf(none));
  });
});

describe('shown to the maker of the work it was made from', () => {
  const done = ask({ state: 'done', app: 'Claude', said: 'Snow', ended: T, seen: true }), to = (x: object) => ({ ...done, to: { name: 'Ben', ...x } });
  it('says what came back only once it did', () => {
    expect([done, to({}), to({ shown: T }), to({ shown: T, seen: true }), to({ shown: T, seen: true, liked: true })].map(backLine)).toEqual(['', '', 'Shown to Ben', 'Ben has seen it', 'Ben likes it']);
  });
  it('is news again once it is liked, and what changed is still said beside it', () => {
    const liked = { ...to({ shown: T, liked: true }), seen: undefined }; delete liked.seen;
    expect(nowOf([liked], new Set())).toBe(liked); expect(lineOf(liked)).toBe('Ben likes it'); expect(cameOf(liked)).toBe('Snow');
  });
  it('stands with what the maker said themself, in the order it reached them', () => {
    const sent = { ...done, id: 's', at: T - 99, ended: T + 5, by: { name: 'Ana', picture: '' } }, on = { ...none, mine: [ask({ id: 'm2', at: T + 9 }), ask({ id: 'm1', at: T + 1 })], shown: [sent] };
    expect(allOf(on)).toHaveLength(3); expect(inTurn(on).map((a) => a.id)).toEqual(['m1', 's', 'm2']);
  });
});

describe('handing it to an AI of theirs', () => {
  it('offers the apps they have connected and that are live, no other', () => {
    expect(handsOf([{ name: 'Claude', live: true }, { name: 'ChatGPT', live: false }]).map((h) => h.name)).toEqual(['Claude']);
  });
  it('offers each of them, whether tiffin knows a way to its chat or not, the one that called last first', () => {
    const apps = [{ name: 'Aside', live: true, at: 30 }, { name: 'Claude', live: true, at: 10 }, { name: 'Claude Code', live: true, at: 20 }, { name: 'Google', live: true, at: 40 }, { name: 'Grok', live: true }];
    expect(handsOf(apps).map((h) => [h.name, h.link?.id])).toEqual([['Aside', undefined], ['Claude', 'claude'], ['Grok', 'grok']]);
    expect(handTo(handsOf(apps)[0]!, [ask()])).toEqual({ open: null, copy: 'Take ask ak_000000000001 from tiffin: "Warmer"' });
  });
  it('offers to send all of them to ChatGPT where it can hear of them, and not once an app does', () => {
    const can = { name: 'ChatGPT', live: true, hears: 'can' as const };
    expect(toHear([can])).toMatchObject({ app: { id: 'chatgpt' }, open: expect.stringMatching(/^https:\/\/chatgpt\.com\/\?q=.*ask\.created/) });
    for (const apps of [[], [{ name: 'ChatGPT', live: true }], [{ ...can, live: false }], [{ ...can, name: 'Claude' }], [{ ...can, hears: 'on' as const }], [can, { name: 'Hermes', live: true, hears: 'on' as const }]]) expect(toHear(apps)).toBeNull();
  });
  it('opens that app with the ask written in, or copies it where its address takes none', () => {
    const [claude, grok] = handsOf([{ name: 'Claude', live: true }, { name: 'Grok', live: true }]);
    const words = 'Take ask ak_000000000001 from tiffin: "Warmer"';
    expect(handTo(claude!, [ask()])).toEqual({ open: `https://claude.ai/new?q=${encodeURIComponent(words)}`, copy: null });
    expect(handTo(grok!, [ask()]).copy).toBe(words);
    expect(handTo(grok!, [ask(), ask({ id: 'ak_000000000002', words: 'Slower' })]).copy).toBe(`${words}, then ask ak_000000000002 from tiffin: "Slower"`);
  });
});

describe('said signed out', () => {
  it('is kept for the hour it takes to come in, and given back once', () => {
    const kept = new Map<string, string>(), store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); }, removeItem: (k: string) => { kept.delete(k); } };
    const h = { page: 'pg_1', key: null, words: 'Fog', at: T };
    holdAsk(store, h); expect(heldAsk(store, T + 1000)).toEqual(h); expect(heldAsk(store, T + 1000)).toBeNull();
    holdAsk(store, h); expect(heldAsk(store, T + 2 * 3_600_000)).toBeNull();
  });
});

describe('where it is', () => {
  const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8'), more = readFileSync(new URL('../web/src/More.tsx', import.meta.url), 'utf8');
  it('is on the stage and in the menus, wherever Hermes is not at hand; and nothing copies a work before something is said to it', () => {
    expect(app).toMatch(/\{says && atFoot === 'line' && !paused && !talking && <div className="focus-ask">/);
    expect(app).toMatch(/askPage = focus && !closed && \(!withHermes \|\| ofMine\) && /);
    // Where Hermes is, their own page is asked after for one thing: a change of it to keep, which the talk with Hermes shows too.
    expect(app).toMatch(/const spoken = askPage && asks\?\.may && \(!withHermes \|\| unkept\) \?/);
    expect(app).toMatch(/const says = spoken && <AskBar on=\{spoken\} ais=\{withHermes \? null : ais\}/);
    expect(app).toMatch(/<StageTalk page=\{copy \?\? page\} waiting=\{ofMine && <Waiting /);
    expect(more).not.toMatch(/Make a spin-off/);
    expect(more.match(/<AskRow /g)).toHaveLength(2);
  });
  it('is found by the maker it was shown to in Mine, which carries a mark until it is seen; and is not theirs to share', () => {
    const header = readFileSync(new URL('../web/src/Header.tsx', import.meta.url), 'utf8'), covers = readFileSync(new URL('../web/src/MineCovers.tsx', import.meta.url), 'utf8');
    expect(header).toMatch(/data-fresh=\{fresh \? '' : undefined\} onClick=\{\(\) => onTab\('mine'\)\}/);
    expect(app).toMatch(/received=\{receivedAll\}/); expect(covers).toMatch(/unseen: received\.some\(\(p\) => p\.sent\?\.fresh\)/);
    expect(app.match(/onShare=\{page\.journal \|\| lent \? undefined/g)).toHaveLength(3);
  });
});
