import { AGENT_LINKS } from './agents.js';
import { ago } from './living.js';
import { nameOf } from './madeby.js';
import { allOf, handTo, isOpen, nowOf, standOf, TOLD_MS, toHand, type Ask, type AsksOn, type Kept, type Look, type Noticed } from './asking.js';

/*
 * The AIs a person has connected, at the foot of the work that plays (AskLine.tsx): who is there, whom the next words go to, and what is
 * said over them. Each state is one tiffin knows: that what is said reaches an AI by itself, that it was sent what they said, that it took
 * it. DOM-free.
 */
export interface App { name: string; live: boolean; may?: string[]; hears?: 'on' | 'can'; at?: number }
export interface Ai { /** The name it connected with, which an ask is said to. */ name: string; /** What is said to it reaches it by itself. */ hears: boolean; /** Of what they said to this work: it was sent it and has yet to take it, or it is on it. */ has?: 'asked' | 'on'; /** What it noticed in this page, for as long as nothing they said is about that. */ noticed?: Noticed }

const rank = (name: string): number => { const i = AGENT_LINKS.findIndex((l) => l.seen.test(name)); return i < 0 ? AGENT_LINKS.length : i; };
/** Those that may make or change a page, always in the one order: what they do shows on their mark, never by their place. */
export function aisOf(apps: readonly App[], on: AsksOn | null, now = Date.now()): Ai[] {
  const open = on?.mine.filter(isOpen) ?? [];
  const stands = (is: 'on' | 'asked', name: string): boolean => open.some((a) => (a.app ?? a.told?.app ?? a.for) === name && standOf(a, apps.map((x) => ({ name: x.name, hears: x.hears === 'on' })), now) === is);
  const has = (name: string): Ai['has'] => (stands('on', name) ? 'on' : stands('asked', name) ? 'asked' : undefined);
  const noticed = (name: string): Noticed | undefined => on?.noticed?.find((n) => n.app === name && !open.some((a) => a.words === n.words || (a.app ?? a.told?.app ?? a.for) === name));
  return apps.filter((x) => x.live && !/^google$/i.test(x.name.trim()) && (!x.may || x.may.some((s) => s === 'pages:create' || s === 'pages:edit')))
    .map((x): Ai => { const h = has(x.name), n = noticed(x.name); return { name: x.name, hears: x.hears === 'on', ...(h ? { has: h } : {}), ...(n ? { noticed: n } : {}) }; }).sort((a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name));
}

/** One of them in the list they are chosen from (Door.tsx): what it is at, said in words, and its part of this work. */
export interface Mate extends Ai { is: 'on' | 'asked' | 'came' | 'unsent' | 'hears' | 'away'; says: string; /** What was said to it that is not over. */ part?: string }
const MATE_SAYS = { on: 'On it', asked: 'Sent', came: 'Changed it', unsent: 'Open it to start', hears: 'Listening' } as const;
/** Those with a part in this work first, then those that listen, then the one that was here last. */
export function matesOf(ais: readonly Ai[], apps: readonly App[], on: AsksOn | null, now = Date.now()): Mate[] {
  const at = (name: string): number => apps.find((x) => x.name === name)?.at ?? 0;
  return ais.map((a): Mate => {
    const its = on?.mine.find((k) => isOpen(k) && (k.app ?? k.told?.app ?? k.for) === a.name && !(k.state === 'taken' && !a.has));
    const is = a.has ?? (its ? 'unsent' : on?.held?.app === a.name ? 'came' : a.hears ? 'hears' : 'away'), seen = at(a.name), since = ago(seen, now);
    return { ...a, is, says: is !== 'away' ? MATE_SAYS[is] : !seen ? 'Connected' : since === 'now' ? 'Here just now' : `Here ${since} ago`, ...(its ? { part: its.words } : {}) };
  }).sort((a, b) => rankOf(a) - rankOf(b) || Number(b.hears) - Number(a.hears) || at(b.name) - at(a.name));
}
const PARTS = ['came', 'on', 'asked', 'unsent'], rankOf = (m: Mate): number => (PARTS.includes(m.is) ? PARTS.indexOf(m.is) : PARTS.length);

/** Whom what they say next goes to, before they choose: the AI the page is in the hands of; where it has none that is here, the one that called last. */
export function aiFor(ais: readonly Ai[], apps: readonly App[], on: AsksOn | null): string | null {
  const last = on?.hands?.at(-1)?.app, at = (a: Ai): number => apps.find((x) => x.name === a.name)?.at ?? 0;
  return ais.find((a) => a.name === last)?.name ?? [...ais].sort((a, b) => at(b) - at(a))[0]?.name ?? null;
}

/**
 * One of them called by name as the words are written: "@" and how the name begins. Whom it may be, the one called just that first, and the
 * words without it. `sure`: no other can be meant, for what follows the name is no part of one. Null where none of theirs is called so, and
 * it is only what they wrote.
 */
export function calledIn(text: string, ais: readonly Ai[]): { ais: Ai[]; rest: string; sure: boolean } | null {
  const m = /(^|\s)@(\S[^@]*)?$/.exec(text); if (!m) return null;
  const flat = (s: string): string => s.toLowerCase().replace(/\s+/g, ''), name = (a: Ai): string => flat(nameOf(a.name)), said = m[2] ?? '', before = text.slice(0, m.index) + m[1]!;
  const may = ais.filter((a) => name(a).startsWith(flat(said))).sort((a, b) => Number(name(b) === flat(said)) - Number(name(a) === flat(said)));
  if (may.length) return { ais: may, rest: before, sure: may.length === 1 && /\s$/.test(said) };
  // A whole name, and the words go on: "@Claude warmer".
  for (const gap of [...said.matchAll(/\s+/g)].reverse()) { const one = ais.find((a) => name(a) === flat(said.slice(0, gap.index))); if (one) return { ais: [one], rest: before + said.slice(gap.index + gap[0].length), sure: true }; }
  return null;
}

/** The room a pin keeps to an edge and to another, in px of the page: a finger's, on a work set back a little; and how near in size a stage is to the screen a point was seen on. */
const PIN = 56, NEAR = .15;
/**
 * Where what they noticed stands on the work, in px of a stage this wide and this high. A point is of the screen it was seen on: on one that
 * is not near that size the page is laid out otherwise, and there no pin is drawn. The mark on that AI's face and its words on the line are
 * always there.
 */
export function pinsOf(ais: readonly Ai[], stage: { w: number; h: number }): { app: string; words: string; x: number; y: number }[] {
  const pins: { app: string; words: string; x: number; y: number }[] = [], near = (a: number, b: number): boolean => Math.abs(a / b - 1) <= NEAR, inside = (v: number, most: number): number => Math.min(Math.max(v, PIN / 2), most - PIN / 2);
  for (const { noticed: n } of ais) {
    if (!n?.at || !near(stage.w, n.at.w) || !near(stage.h, n.at.h)) continue;
    let x = inside((n.at.x / n.at.w) * stage.w, stage.w); const y = inside((n.at.y / n.at.h) * stage.h, stage.h);
    // Two at one point stand side by side, towards the middle.
    const step = x > stage.w / 2 ? -PIN : PIN;
    for (let by; (by = pins.find((p) => Math.abs(p.x - x) < PIN && Math.abs(p.y - y) < PIN)); ) x = by.x + step;
    pins.push({ app: n.app, words: n.words, x: Math.round(x), y: Math.round(y) });
  }
  return pins;
}

/** What a look found of a page, as a person would say it to be mended (src/page/checks.ts, src/make/devices.ts), the worst first. */
const FIXES: [string, ...string[]][] = [
  ['Fix what its check found', 'LOOK', 'THROWS', 'CANVAS_BLANK', 'CANVAS_FLAT', 'CANVAS_SCALE'], ['Make it play on an iPhone', 'ELSEWHERE'], ['Make it fit every screen', 'H_OVERFLOW', 'V_OVERFLOW', 'OFF_SCREEN'], ['Mend the missing picture', 'IMG_BROKEN'], ['Fill the empty part', 'VOID', 'EMPTY_SCREEN'], ['Make it answer a touch', 'DEAD_TOUCH'],
  ['Part the words that overlap', 'TEXT_OVERLAP'], ['Show the words that are cut off', 'TEXT_CLIPPED'], ['Mend the words cut in two', 'WORD_BROKEN'], ['Make the words easier to read', 'LOW_CONTRAST'],
  ['Fill the empty strip on the right', 'LEANS_LEFT'], ['Fewer words, more to see', 'TEXT_WALL'], ['Give it a picture, and motion', 'POSTER'], ['Show the pictures whole', 'IMG_CROPPED'], ['Fill the width on a computer', 'WIDE_COLUMN'], ['Take out its own copy of tiffin’s buttons', 'CHROME', 'GLASS'],
];
/** Three of them at most, said in one press; what is asked for already is not offered again. */
export const fixesOf = (on: AsksOn | null): string[] => FIXES.filter(([w, ...codes]) => codes.some((c) => on?.fixes?.includes(c)) && !on!.mine.some((a) => isOpen(a) && a.words === w)).map(([w]) => w).slice(0, 3);

/** What can be said to this AI in one press: what it noticed itself, then what the look found, three in all. `typed` is on the line already. */
export const offers = (on: AsksOn | null, ai: Ai | undefined, typed: string): string[] => { const n = ai?.noticed?.words; return [...(n && n !== typed ? [n] : []), ...fixesOf(on).filter((w) => w !== n)].slice(0, 3); };

/** The kinds of screen a page is looked at on, in the order they are drawn. */
export const SCREENS = ['phone', 'tablet', 'web'] as const;
export const SCREEN_PATHS = {
  phone: 'M8.5 3.5h7a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 7 19V5a1.5 1.5 0 0 1 1.5-1.5z',
  tablet: 'M6.5 4h11A1.5 1.5 0 0 1 19 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18.5v-13A1.5 1.5 0 0 1 6.5 4z',
  web: 'M4.5 5h15A1.5 1.5 0 0 1 21 6.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 15.5v-9A1.5 1.5 0 0 1 4.5 5zM9 20h6',
} as const;
const CALLED = { phone: 'a phone', tablet: 'a tablet', web: 'a computer' } as const, HOW = [['ok', 'Plays on'], ['fix', 'Something to mend on'], ['unchecked', 'Not looked at yet on']] as const;
/** The same, for whoever hears it and does not see it. */
export const lookSays = (l: Look): string => HOW.map(([m, says]) => [says, SCREENS.filter((s) => l.on[s] === m).map((s) => CALLED[s])] as const).filter(([, s]) => s.length).map(([says, s]) => `${says} ${s.length > 1 ? s.slice(0, -1).join(', ') + ' and ' + s.at(-1) : s[0]}`).join('. ');

/** What they said that no AI is on, to be given to this one instead. */
export const passTo = (on: AsksOn | null, to: string | null, now = Date.now()): Ask | null => (to ? toHand(on?.mine ?? [], now).find((a) => (a.app ?? a.told?.app ?? a.for) !== to) ?? null : null);

/** The way to the AI an ask waits for, in one press, where nothing brings it there by itself. */
export function wayOf(a: Ask | null, ais: readonly Ai[], now = Date.now()): { name: string; open: string | null; copy: string | null } | null {
  const name = a && toHand([a], now).length ? a.app ?? a.told?.app ?? a.for ?? (ais.length === 1 ? ais[0]!.name : undefined) : undefined;
  if (!a || !name || (ais.some((x) => x.name === name && x.hears) && now - a.at < TOLD_MS)) return null;
  const link = AGENT_LINKS.find((l) => l.seen.test(name));
  return { name, ...handTo({ name, ...(link ? { link } : {}) }, [a]) };
}

export interface Turn { is: Ask['state'] | 'held' | 'beside' | 'idle'; ask: Ask | null; held: Kept | null; /** What was can be turned to. */ turns: boolean; /** What came can be shown to the maker of the work it was made from. */ shows: boolean }
/** The one thing said over the foot: the ask that moved last; a change that waits for their word before what is over; else who is beside them. */
export function turnOf(on: AsksOn, news: ReadonlySet<string>, flip: { of: string; was: boolean } | null): Turn {
  const held = on.held ?? null, now = nowOf(allOf(on), news), ask = held && now?.state === 'done' && now.made?.change !== held.change ? null : now;
  const turns = Boolean(flip && (held ? flip.of === held.change : ask?.state === 'done' && flip.of === ask.id));
  return { is: ask?.state ?? (held ? 'held' : on.beside.length ? 'beside' : 'idle'), ask, held, turns, shows: Boolean(!held && turns && !flip!.was && ask?.to && !ask.to.shown) };
}
/** Whose page it was before: the AI that had put up the version it is seen against. */
export const handAt = (on: AsksOn | null, version: number | string | undefined): string | null => (typeof version === 'number' ? on?.hands?.filter((h) => h.v <= version).at(-1)?.app ?? null : null);
