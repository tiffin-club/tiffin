import { AGENT_LINKS } from './agents.js';
import { allOf, handTo, isOpen, isQuiet, nowOf, TOLD_MS, toHand, type Ask, type AsksOn, type Kept } from './asking.js';

/*
 * The AIs a person has connected, at the foot of the work that plays (AskLine.tsx): who is there, whom the next words go to, and what is
 * said over them. Each state is one tiffin knows: that what is said reaches an AI by itself, that it was sent what they said, that it took
 * it. DOM-free.
 */
export interface App { name: string; live: boolean; may?: string[]; hears?: 'on' | 'can'; at?: number }
export interface Ai { /** The name it connected with, which an ask is said to. */ name: string; /** What is said to it reaches it by itself. */ hears: boolean; /** Of what they said to this work: it has yet to take it, or it is on it. */ has?: 'asked' | 'on' }

const rank = (name: string): number => { const i = AGENT_LINKS.findIndex((l) => l.seen.test(name)); return i < 0 ? AGENT_LINKS.length : i; };
/** Those that may make or change a page, always in the one order: what they do shows on their mark, never by their place. */
export function aisOf(apps: readonly App[], on: AsksOn | null, now = Date.now()): Ai[] {
  const open = on?.mine.filter(isOpen) ?? [];
  const has = (name: string): Ai['has'] => (open.some((a) => a.state === 'taken' && a.app === name && !isQuiet(a, now)) ? 'on' : open.some((a) => a.state === 'waiting' && (a.told?.app ?? a.for) === name) ? 'asked' : undefined);
  return apps.filter((x) => x.live && !/^google$/i.test(x.name.trim()) && (!x.may || x.may.some((s) => s === 'pages:create' || s === 'pages:edit')))
    .map((x): Ai => { const h = has(x.name); return { name: x.name, hears: x.hears === 'on', ...(h ? { has: h } : {}) }; }).sort((a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name));
}

/** Whom what they say next goes to, before they choose: the AI the page is in the hands of; where it has none that is here, the one that called last. */
export function aiFor(ais: readonly Ai[], apps: readonly App[], on: AsksOn | null): string | null {
  const last = on?.hands?.at(-1)?.app, at = (a: Ai): number => apps.find((x) => x.name === a.name)?.at ?? 0;
  return ais.find((a) => a.name === last)?.name ?? [...ais].sort((a, b) => at(b) - at(a))[0]?.name ?? null;
}

/** The ones there is room for: `first`, those with something of this work, then the rest, in their own order; and how many more there are. */
export function rowOf(ais: readonly Ai[], room: number, first: string | null): { row: Ai[]; more: number } {
  if (ais.length <= room) return { row: [...ais], more: 0 };
  const w = (a: Ai): number => (a.name === first ? 0 : a.has ? 1 : 2), in_ = [...ais].sort((a, b) => w(a) - w(b)).slice(0, room - 1);
  return { row: ais.filter((a) => in_.includes(a)), more: ais.length - in_.length };
}

/** What a look found of a page, as a person would say it to be mended (src/page/checks.ts). */
const FIXES: Record<string, string> = { LOOK: 'Fix what its check found', LEANS_LEFT: 'Fill the empty strip on the right', WORD_BROKEN: 'Mend the words cut in two', TEXT_WALL: 'Fewer words, more to see', POSTER: 'Give it a picture, and motion' };
/** Three of them at most, said in one press; what is asked for already is not offered again. */
export const fixesOf = (on: AsksOn | null): string[] => Object.keys(FIXES).filter((c) => on?.fixes?.includes(c)).map((c) => FIXES[c]!).filter((w) => !on!.mine.some((a) => isOpen(a) && a.words === w)).slice(0, 3);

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
