import type { Cover } from './api.js';
import { foremost } from './bundle.js';

/* A work in Mine as a hand of cards: itself in front, its versions fanned behind it. */
/** How far each card behind is turned, by how many are in the hand. */
export const lean = (n: number): number => [0, 0, 9, 7, 5.6][n] ?? 4.6;
/** Cards in one hand: the work and the latest four behind it. */
const HAND = 5;
/** The pictures behind a work, the nearest first. Behind a picture, one that was kept with none is left out: it would be a blank card. */
export const behind = (c: Cover): { cover?: string; color: string }[] => (c.lined ? [...(c.pile?.of ?? []), ...(c.was ?? [])] : c.faces.filter((f) => f.id !== c.id)).filter((f) => f.cover || !c.cover).slice(0, HAND - 1);

/**
 * A tiffin of several as its card shows it: the work that stands in front once it is laid out (Bundle.tsx), an arena's the one liked most
 * and a daily's the latest. A series keeps the part it was left at. Where it was left is still what it is laid out at.
 */
export function frontOf(c: Cover): Cover {
  const line = c.line ?? [], at = c.kind === 'arena' ? foremost(line) : c.kind === 'daily' ? line.length - 1 : -1, w = line[at];
  if (c.lined || c.count < 2 || c.waits || !w || w.id === c.id) return c;
  const { cover: _, words: __, ...rest } = c;
  return { ...rest, id: w.id, title: w.title, color: w.color, at: at + 1, ...(w.cover ? { cover: w.cover } : {}) };
}

/**
 * Mine with each family of theirs in one place: a work of theirs and whatever they made of it since, in the same line, stand as one hand,
 * the one that changed last in front. `top` is the work it all came of, for its numbers and for what a press lays out. What was made of
 * someone else's work stands by itself: what it came of is not in their Mine.
 */
export function families(covers: readonly Cover[]): { one: Cover[]; /** By the one in front. */ top: Map<string, Cover>; /** Which hand a work stands in. */ in: Map<string, string> } {
  const own = covers.filter((c) => c.own && c.lined), page = new Map(own.flatMap((c) => [[c.id, c] as const, ...(c.line ?? []).map((p) => [p.id, c] as const)])), of = new Map<Cover, Cover[]>();
  for (const c of own) { const first = page.get(c.pile?.root ?? c.id); if (first) of.set(first, [...(of.get(first) ?? []), c]); }
  const top = new Map<string, Cover>(), at = new Map<string, string>();
  for (const [first, all] of of) { if (all.length < 2) continue; const front = all.reduce((a, b) => (b.latest > a.latest ? b : a)); top.set(front.tr, first); for (const c of all) at.set(c.tr, front.tr); }
  return { one: covers.filter((c) => (at.get(c.tr) ?? c.tr) === c.tr), top, in: at };
}
