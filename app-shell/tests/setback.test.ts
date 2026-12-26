import { readFileSync } from 'node:fs';
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BACK_AIR, BACK_LEAST, backIn } from '../web/src/setback.js';

/*
 * Owner 2026-12-26: what the app drew over a work hid it, and helped little. Called, the work stands back whole and what is the app's stands
 * around it: never on it.
 */
const read = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
const css = read('styles.css'), app = read('App.tsx');
/** Where the work's edges come to. */
const edges = (r: Parameters<typeof backIn>[0]): { l: number; t: number; r: number; b: number; s: number } => { const b = backIn(r); return { l: b.x, t: b.y, r: b.x + r.w * b.s, b: b.y + r.h * b.s, s: b.s }; };

describe('the work set back', () => {
  const rooms = { phone: { w: 390, h: 844, top: 0, foot: 660, side: 330 }, 'installed phone': { w: 393, h: 852, top: 59, foot: 634, side: 333 }, small: { w: 320, h: 568, top: 20, foot: 400, side: 260 }, 'duo, inside': { w: 951, h: 669, top: 0, foot: 557, side: 887 }, desk: { w: 1440, h: 900, top: 0, foot: 788, side: 1376 } };
  it.each(Object.entries(rooms))('%s: is whole, and clear of what stands under it and beside it', (_, room) => {
    const e = edges(room);
    expect(e.l).toBeGreaterThanOrEqual(BACK_AIR); expect(e.t).toBeGreaterThanOrEqual(BACK_AIR);
    expect(e.r).toBeLessThanOrEqual(room.side - BACK_AIR + .5); expect(e.b).toBeLessThanOrEqual(room.foot - BACK_AIR + .5);
    expect(e.s).toBeGreaterThan(.6); expect(e.s).toBeLessThan(1);
  });
  it('keeps what the page keeps clear of the device\'s bar where it was', () => {
    const { top } = rooms['installed phone'], e = edges(rooms['installed phone']);
    expect(e.t + top * e.s).toBeCloseTo(top, 5);
  });
  it('is never so small that it cannot be seen, nor larger than it is', () => {
    expect(backIn({ w: 390, h: 844, top: 59, foot: 300, side: 390 }).s).toBe(BACK_LEAST);
    expect(backIn({ w: 200, h: 200, top: 0, foot: 900, side: 900 }).s).toBe(1);
  });
  it('is only seen smaller, never laid out anew, and has no transform at all while it has the screen', () => {
    expect(css).toMatch(/\.app\[data-back\] \.stage \{ transform: var\(--back\);/);
    const rest = /^\.stage \{([^}]*)\}/m.exec(css)![1]!;
    expect(rest).not.toMatch(/[; ]transform:|will-change|scale:/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{ \.stage \{ transition: none; \} \}/);
  });
  it('stands so when it is called or its line is written in, in Focus and in the Lounge\'s reel', () => {
    expect(app).toMatch(/const backed = Boolean\(focus && page && !closed && !paused && \(around === 'called' \|\| saying\)\)/);
    expect(app).toMatch(/const reelBack = Boolean\(reeling && !focus && railUp && page\);/);
    expect(app).toMatch(/data-back=\{backed \|\| reelBack \? '' : undefined\}/);
  });
});

describe('the way back to it', () => {
  const at = async (p: object): Promise<string> => { const { BackTo } = await import(/* @vite-ignore */ new URL('../web/src/BackTo.tsx', import.meta.url).href) as { BackTo: (p: object) => ReactElement }; return renderToStaticMarkup(createElement(BackTo, { title: 'Ashfall', onBack: () => undefined, onTurn: () => undefined, ...p } as never) as unknown as ReactElement); };
  it('is the work itself, a button over the whole of it with its name, so a key does it too', async () => {
    expect(await at({})).toBe('<button class="back-to" type="button" aria-label="Back to Ashfall"></button>');
    expect(css).toMatch(/^\.back-to \{ position: absolute; z-index: 40; inset: 0; width: 100%; height: 100%; touch-action: none;/m);
  });
});

describe('a press on it', () => {
  /** What it does with these, as React calls it: without a page, since it holds nothing but where the press began. */
  const play = async (steps: [string, object][], down = false): Promise<unknown[]> => {
    const said: unknown[] = [], { BackTo } = await import(/* @vite-ignore */ new URL('../web/src/BackTo.tsx', import.meta.url).href) as { BackTo: (p: object) => ReactElement };
    let on: Record<string, (e: object) => void> = {};
    const Catch = (): ReactElement => { const el = BackTo({ title: 'Ashfall', down, onBack: () => said.push('back'), onTurn: (n: number) => said.push(n) }); on = el.props as never; return el; };
    renderToStaticMarkup(createElement(Catch) as unknown as ReactElement);
    for (const [k, e] of steps) on[k]!(e); return said;
  };
  // The press is the work's until it ends, wherever a mouse lets go of it.
  const held: number[] = [], at = (clientX: number, clientY: number): object => ({ clientX, clientY, pointerId: 7, currentTarget: { setPointerCapture: (id: number) => { held.push(id); } } });
  it('gives the work the screen, and so does a key', async () => {
    expect(await play([['onPointerDown', at(100, 100)], ['onPointerUp', at(104, 98)], ['onClick', { detail: 1 }]])).toEqual(['back']);
    expect(await play([['onClick', { detail: 0 }]])).toEqual(['back']);
  });
  it('is not the click of the tap that set the work back, which was begun on the work', async () => {
    expect(await play([['onClick', { detail: 1 }]])).toEqual([]);
  });
  it('turns to the next work where it goes along, and does no more', async () => {
    expect(await play([['onPointerDown', at(200, 100)], ['onPointerUp', at(120, 110)], ['onClick', { detail: 1 }]])).toEqual([1]); expect(held).toContain(7);
    expect(await play([['onPointerDown', at(200, 100)], ['onPointerUp', at(190, 190)], ['onClick', { detail: 1 }]], true)).toEqual([-1]);
  });
});

describe('the one line at the foot', () => {
  const bar = async (on: object, more: object = {}): Promise<string> => {
    const { AskBar } = await import(/* @vite-ignore */ new URL('../web/src/AskLine.tsx', import.meta.url).href) as { AskBar: (p: object) => ReactElement };
    return renderToStaticMarkup(createElement(AskBar, { on: { may: true, mine: [], beside: [], shown: [], ...on }, ais: [{ name: 'Claude', hears: false }, { name: 'ChatGPT', hears: true }], to: 'Claude', own: true, wide: false, news: new Set(), flip: null, onSay: () => undefined, onShow: () => undefined, onKeep: async () => true, onConnect: () => undefined, onCopied: () => undefined, ...more } as never) as unknown as ReactElement);
  };
  const ask = (x: object): object => ({ id: 'ak_1', page: 'pg_1', as: 'pg_1', words: 'Warmer', at: Date.now(), state: 'waiting', ...x });
  it('is not there over the work while nothing has been said', async () => {
    expect(await bar({})).toBe('');
  });
  it('with the work set back says what it asks for, and whose the change would be', async () => {
    expect(await bar({}, { wide: true })).toMatch(/<span>Change it with Claude<\/span>/);
    expect(await bar({}, { wide: true, own: false })).toMatch(/<span>Your spin-off, with Claude<\/span>/);
  });
  it('ends in a microphone where the work is set back and this place can hear, and nowhere else', async () => {
    const onSpeak = (): void => undefined;
    expect(await bar({}, { wide: true, onSpeak })).toMatch(/<\/button><button class="ask-way tap" type="button" aria-label="Speak">/);
    for (const more of [{ wide: true }, { onSpeak }]) expect(await bar({}, more)).not.toMatch(/Speak/);
    expect(await bar({ mine: [ask({ for: 'Claude' })] }, { wide: true, onSpeak })).not.toMatch(/Speak/);
  });
  it('is one line whatever has been said: how it stands and the one thing to do, named in full to who does not see it', async () => {
    const waits = await bar({ mine: [ask({ for: 'Claude' })] });
    expect(waits.match(/class="ask-bar"/g)).toHaveLength(1);
    expect(waits).toMatch(/data-has="unsent"/); expect(waits).toMatch(/Not with Claude yet/); expect(waits).toMatch(/aria-label="Open Claude"[^>]*>Open</);
    // One that no address opens has its words copied for it, said in a word and never by a mark alone.
    expect(await bar({ mine: [ask({ for: 'Aside' })] })).toMatch(/Not with Aside yet.*aria-label="Copy for Aside"[^>]*>Copy</);
    expect(await bar({ mine: [ask({})] }, { ais: [], to: null })).toMatch(/No AI connected yet.*aria-label="Connect your AI">Connect</);
    // Not read yet, or nobody to say it to from here: it does not say that there is none.
    expect(await bar({ mine: [ask({})] }, { ais: null, to: null })).toMatch(/Not with an AI yet/);
  });
  it('is not there where nobody can be spoken to from here and nothing was said', async () => {
    expect(await bar({}, { ais: null })).toBe('');
  });
});
