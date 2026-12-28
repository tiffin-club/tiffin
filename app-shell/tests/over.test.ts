import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dotOf, needsThem, overOf, READ_MS, thingOf } from '../web/src/over.js';
import type { Ask, Kept } from '../web/src/asking.js';
import type { Turn } from '../web/src/ais.js';

/*
 * What stands over a work that plays (web/src/over.ts): it is watched first. What a person can say to it is one mark at rest; how that
 * stands is said over the work only as it happens in front of them, and waits behind the ⋯ after that.
 */
const T = 1_000_000_000, ask = (x: Partial<Ask> = {}): Ask => ({ id: 'ak_1', page: 'pg_1', as: 'pg_1', words: 'Warmer', at: T, state: 'waiting', ...x });
const kept = { change: 'ch_1' } as Kept, turn = (is: Turn['is'], a: Ask | null = null, held: Kept | null = null): Turn => ({ is, ask: a, held, turns: false, shows: false });
const rest = { back: false, was: false, may: true, thing: null, here: false, read: null };

describe('over a work that plays', () => {
  it('nothing said, there is one mark, the way to their AIs, and none where there is nobody to say it to', () => {
    expect(overOf(rest)).toBe('door');
    expect(overOf({ ...rest, may: false })).toBe('none');
  });
  it('set back, the whole line stands under it, whatever it says', () => {
    for (const thing of [null, 'ak_1 came']) expect(overOf({ ...rest, back: true, thing, read: thing })).toBe('line');
  });
  it('what happens in front of them is said over it, until it is read; on another visit it is not', () => {
    const thing = thingOf(turn('done', ask({ state: 'done' })));
    expect(overOf({ ...rest, thing, here: true })).toBe('line');
    expect(overOf({ ...rest, thing, here: true, read: thing })).toBe('door');
    expect(overOf({ ...rest, thing, here: false })).toBe('door');
  });
  it('an AI that takes what was said says nothing new over the work; what it made does', () => {
    const said = thingOf(turn('waiting', ask())), on = thingOf(turn('taken', ask({ state: 'taken' }))), came = thingOf(turn('done', ask({ state: 'done' })));
    expect(on).toBe(said); expect(came).not.toBe(said);
    expect(overOf({ ...rest, thing: came, here: true, read: said })).toBe('line');
  });
  it('a change that came with no words of theirs is a thing too, and its Keep does not make it another', () => {
    expect(thingOf(turn('held', null, kept))).toBe('ch_1 came');
    expect(thingOf(turn('done', ask({ state: 'done' }), kept))).toBe(thingOf(turn('done', ask({ state: 'done' }))));
  });
  it('who else is at it is no news for whoever watches', () => {
    expect(thingOf(turn('beside'))).toBeNull(); expect(thingOf(turn('idle'))).toBeNull();
  });
  it('the page as it was is on the stage: the way back stands over it', () => {
    expect(overOf({ ...rest, was: true, thing: 'ak_1 came', read: 'ak_1 came' })).toBe('line');
  });
  it('a dot on the ⋯ tells of what the line would, until what came has been read', () => {
    const came = turn('done', ask({ state: 'done' })), read = thingOf(came);
    expect([dotOf(came, true, null), dotOf(came, false, null), dotOf(came, false, read)]).toEqual([false, true, false]);
    for (const t of [turn('waiting', ask()), turn('taken', ask({ state: 'taken' })), turn('held', null, kept), turn('done', ask({ state: 'done' }), kept), turn('failed', ask({ state: 'failed' }))]) expect(dotOf(t, false, thingOf(t))).toBe(true);
    for (const t of [turn('idle'), turn('beside')]) expect(dotOf(t, false, null)).toBe(false);
  });
  it('what waits for their word stays until they have seen it set back; the rest is read and gone', () => {
    expect(needsThem(turn('held', null, kept))).toBe(true); expect(needsThem(turn('done', ask({ state: 'done' }), kept))).toBe(true); expect(needsThem(turn('failed', ask({ state: 'failed' })))).toBe(true);
    for (const t of [turn('done', ask({ state: 'done' })), turn('waiting', ask()), turn('taken', ask({ state: 'taken' }))]) expect(needsThem(t)).toBe(false);
    expect(READ_MS).toBeGreaterThanOrEqual(5000);
  });
});

describe('on the stage', () => {
  const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8'), pages = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8');
  it('the mark and the line take each other\'s place, and the ⋯ tells of what is not said', () => {
    expect(app).toMatch(/\{says && atFoot === 'line' && !paused && !talking && <div className="focus-ask">/);
    expect(app).toMatch(/onClick=\{\(\) => talkOver\(true\)\}><i><Voice size=\{18\} \/><\/i><\/button> : <Door to=\{aiNow\} ais=\{ais \?\? \[\]\} busy=\{turn\?\.is === 'taken'\} onPress=\{\(\) => askOver\(\)\} onHold=\{hears \? /);
    expect(app).toMatch(/const lineSeen = atFoot === 'line' && !game && roomy === page\?\.id;/); expect(app).toMatch(/data-news=\{\(turn && dotOf\(turn, lineSeen, sawThing\)\) \|\|/);
  });
  it('the room at the foot is found for what stands there: the line\'s is not the mark\'s', () => {
    expect(pages).toMatch(/its = `\$\{current!\.id\} \$\{app\.offsetWidth\} \$\{tall\} \$\{line \? 'line' : 'mark'\}`/);
  });
});
