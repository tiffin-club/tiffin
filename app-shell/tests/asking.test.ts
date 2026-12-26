import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { besideLine, handsOf, handTo, heldAsk, heldLine, holdAsk, lineOf, nowOf, paceOf, QUIET_MS, type Ask, type AsksOn } from '../web/src/asking.js';
import { QUIET_MS as SERVERS } from '../src/ask/asks.js';

/*
 * What the stage says of an ask (web/src/asking.ts), beside a work that plays: every word of it is of something that happened.
 */
const T = 1_000_000_000, ask = (x: Partial<Ask> = {}): Ask => ({ id: 'ak_000000000001', page: 'pg_1', as: 'pg_1', words: 'Warmer', at: T, state: 'waiting', ...x });
const none: AsksOn = { may: true, mine: [], beside: [] };

describe('an ask in one line', () => {
  it('names an app only once that app has it, and says when it has gone quiet', () => {
    expect(lineOf(ask())).toBe('Waiting for your AI');
    const taken = ask({ state: 'taken', app: 'Claude', taken: T, heard: T });
    expect(lineOf(taken, T + 60_000)).toBe('Claude is on it');
    expect(lineOf(taken, T + QUIET_MS + 60_000)).toBe('No word from Claude for 11m');
    expect(QUIET_MS).toBe(SERVERS);
  });
  it('says what changed, or why it did not, in the words of the app that did it', () => {
    expect(lineOf(ask({ state: 'done', app: 'Claude', said: 'The sea at dusk' }))).toBe('The sea at dusk');
    expect(lineOf(ask({ state: 'failed', app: 'Claude', said: 'The port has no open list' }))).toBe('The port has no open list');
    expect(lineOf(ask({ state: 'failed', app: 'ChatGPT' }))).toBe('ChatGPT could not make it');
  });
  it('says who sees what came, while its check has not passed', () => {
    const came = (check?: 'waits' | 'no') => ask({ state: 'done', made: { page: 'pg_1', version: null, ...(check ? { check } : {}) } });
    expect([came('waits'), came('no'), came()].map(heldLine)).toEqual(['Yours alone until its check passes', 'Yours alone: its check did not pass', '']);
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

describe('handing it to an AI of theirs', () => {
  it('offers the apps they have connected and that are live, no other', () => {
    expect(handsOf([{ name: 'Claude', live: true }, { name: 'ChatGPT', live: false }]).map((a) => a.id)).toEqual(['claude']);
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
    expect(app).toMatch(/\{says && !paused && <div className="focus-ask">/);
    expect(app).toMatch(/askPage = focus && !closed && !withHermes && /);
    expect(more).not.toMatch(/Make a spin-off/);
    expect(more.match(/<AskRow /g)).toHaveLength(2);
  });
});
