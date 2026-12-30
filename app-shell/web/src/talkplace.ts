import { isOpen, isQuiet, standOf, type Ask, type Given, type Hears } from './asking.js';
import { seatOf, sideOf } from './sidework.js';

/*
 * The talk with an AI over the work it is about (Talk.tsx): where everything of it stands on this screen, how far the work's own colour
 * comes over the work, and what was said, turn by turn. No DOM.
 */

/** `yours`: somebody with no account has said it, and what is left is to have it made (Guest.tsx). */
export type TalkMode = 'type' | 'speak' | 'sure' | 'room' | 'yours';
export interface TalkAt { mode: TalkMode; /** The talk stands behind what is said now. */ room: boolean; /** The work has the whole screen. */ full: boolean; /** How high the keys stand, 0 with none. */ keys: number; /** How much higher than one line the field is. */ grown?: number; /** Somebody with no account (Guest.tsx): how many lines of words stand over the field. */ rows?: number | undefined }
export interface TalkPlace {
  side: boolean; big: boolean; /** From the edge; the round button; what stands at the foot. */ e: number; b: number; h: number;
  /** The field: from the left, how wide, how high with one line in it, and from the foot of the screen; null, where the foot buttons stand. */ x: number; w: number; tall: number; low: number | null;
  /** What was said: from the left, how wide, from the top; null, close under the head, over the keys. */ rx: number; rw: number; top: number | null;
  /** Where the colour begins and where it is whole, in parts of the height; `across`, of the width. */ ground: [number, number]; across?: true;
}
export function talkAt(W: number, H: number, t: TalkAt): TalkPlace {
  const up = t.grown ?? 0, side = sideOf(W, H), small = W < 600, big = side && W >= 1200, type = t.mode === 'type', keys = type ? t.keys : 0;
  if (!side) {
    const e = small ? 16 : 24, tall = keys ? 60 : 64, y = keys ? H - keys - 10 - 60 : H - 24 - 64, at = (y - up) / H, rw = Math.min(600, W - 56), rx = Math.max(28, (W - 600) / 2);
    const said = type && t.rows ? [(y - up - 276 - 56 * t.rows) / H, (y - up - 10 - 56 * t.rows) / H] as [number, number] : null, over = t.mode === 'room' || (type && t.room && !keys), ground: [number, number] = over ? [.33, .53] : said ?? (type && t.room ? [-.3, .1] : type ? [at - .26, at - .06] : t.mode === 'yours' ? [(y - 276 - 56 * (t.rows ?? 1)) / H, (y - 10 - 56 * (t.rows ?? 1)) / H] : [at - .66, at - .26]);
    return { side, big, e, b: 48, h: 56, x: e, w: W - 2 * e, tall, low: keys ? keys + 10 : null, rx, rw, top: type && t.room && keys ? null : Math.round(H * (small ? .505 : .55)), ground };
  }
  // Somebody with no account: a column of their own at the right, and the work has the rest of the window.
  if (t.rows !== undefined && t.full && t.mode !== 'room') {
    const e = Math.max(big ? 48 : 28, seatOf(W, H).e), w = Math.round(Math.max(304, Math.min(440, W * (big ? .27 : .36)))), x = W - w - e, s = seatOf(W, H);
    return { side, big, e: s.e, b: s.b, h: s.h, x, w, tall: 64, low: keys ? keys + 10 : 28, rx: x, rw: w, top: s.head, ground: [(x - (big ? 180 : 120)) / W, (x - (big ? 32 : 16)) / W], across: true };
  }
  const z = seatOf(W, H), ch = H - 2 * (big ? 50 : 40), half = Math.round((H - Math.round(ch * .81)) / 2), talk = t.mode === 'room' || t.room;
  const wide = t.full && !talk, x = wide ? W - z.e - 560 : z.x, w = wide ? 560 : z.w, low = keys ? keys + 10 : talk ? half : wide ? 28 : z.h - 32, at = (H - low - 64 - up) / H;
  return { side, big, e: z.e, b: z.b, h: z.h, x, w, tall: keys ? 60 : 64, low, rx: z.x, rw: z.w, top: half, ...(talk && t.full ? { across: true as const } : {}), ground: talk ? (t.full ? [(z.x - 176) / W, (z.x - 36) / W] : [-.6, .2]) : type ? [at - .26, at - .06] : t.mode === 'yours' ? [at - .37, at - .08] : [at - .66, at - .26] };
}

/** How the talk stands: told and not taken, on it, asking back, not picked up, gone quiet, done, not made, or stopped. */
export type TalkState = 'told' | 'on' | 'ask' | 'none' | 'mute' | 'done' | 'fail' | 'stop';
export function stateOf(a: Ask, ais: readonly Hears[] | null, now = Date.now()): TalkState {
  if (a.state === 'done') return 'done';
  if (a.state === 'failed') return 'fail';
  if (a.state === 'stopped') return 'stop';
  if (a.asking) return 'ask';
  if (isQuiet(a, now)) return 'mute';
  if (a.state === 'taken') return 'on';
  return standOf(a, ais, now) === 'asked' ? 'told' : 'none';
}
/** What they said last over a work, which the talk and the button to it both speak of. */
export const lastOf = <A extends { at: number }>(mine: readonly A[]): A | undefined => [...mine].sort((a, b) => b.at - a.at)[0];
/** How it stands, in the words the talk says it in. */
export const standSays = (s: TalkState, who: string | null): string => ({ told: `Told ${who}`, on: `${who} is on it`, ask: `${who} asks`, done: `${who} changed it`, none: 'Not picked up yet', mute: `${who} went quiet`, fail: who ? `${who} stopped` : 'Not picked up', stop: 'Stopped' })[s];

/** It ended with no AI having come for it: nobody stopped, and nobody said why. */
export const leftOf = (a: Pick<Ask, 'state' | 'app'>): boolean => a.state === 'failed' && !a.app;

export interface Its { key: string; said: string }
/** One thing the person said, and what the AI said to it. */
export interface Turn { key: string; words: string; files: Given[]; its: Its[] }
/** All that was said over a work, in its order: each ask with what came between, the AI's lines under the words they answer. */
export function turnsOf(asks: readonly Ask[]): Turn[] {
  const turns: Turn[] = [];
  for (const a of asks.filter((x) => !x.by).sort((x, y) => x.at - y.at)) {
    turns.push({ key: a.id, words: a.words, files: a.files ?? [], its: [] });
    for (const s of a.says ?? []) if (s.app) turns.at(-1)!.its.push({ key: `${a.id}.${s.id}`, said: s.said }); else turns.push({ key: `${a.id}.${s.id}`, words: s.said, files: s.files ?? [], its: [] });
    const its = turns.at(-1)!.its; if (a.said && !isOpen(a) && !leftOf(a) && its.at(-1)?.said !== a.said) its.push({ key: `${a.id}.end`, said: a.said });
  }
  return turns;
}

/** How long ago it was last heard, in words. */
export const lastHeard = (at: number, now = Date.now()): string => { const m = Math.max(1, Math.round((now - at) / 60_000)), h = Math.round(m / 60); return m < 60 ? `Last heard ${m} ${m === 1 ? 'minute' : 'minutes'} ago` : `Last heard ${h} ${h === 1 ? 'hour' : 'hours'} ago`; };
