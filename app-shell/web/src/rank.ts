import { sameDay } from './dates.js';
import type { Sig, Sigs } from './signals.js';

/*
 * The Lounge's order for one person, by plain code on their own device (owner 2026-12-20, Phase 3 item 13: no agent, no
 * model at serve time). Their own signals only: a work finished, lingered over, saved or liked adds; a quick skip takes
 * away; every signal fades with time. What a work is like (src/page/feat.ts) carries a signal to works like it, and the
 * hour it was given carries it to that time of day. One slot in four stays newest-first, so nothing new is buried. Only
 * the public Lounge is reordered; Mine keeps its own order.
 */
export interface Feat { kind: 'scene' | 'canvas' | 'svg' | 'text'; hue: number; dark: boolean; motion: 0 | 1 | 2;
  /** What it is about, as its upload said (src/page/tags.ts): its one shown category, its own tags and who it serves. */
  cat?: string; tags?: string[]; aud?: string[] }
type Ranked = { id: string; feat?: Feat };

const DAY = 864e5;
/** A signal fades to about a third in a month (the concierge note's 30-day fade, a starting value to test). */
export const FADE = 30 * DAY;
export const faded = (s: Pick<Sig, 'w' | 'w_at'>, now: number): number => (s.w_at === null ? 0 : s.w * Math.exp(-Math.max(0, now - s.w_at) / FADE));

/** What a stay in Focus says, by how long it was: under 2 s a skip, 8 s or more a linger, 30 s or more a finish. */
export const QUICK = 2000, LINGER = 8000, FINISH = 30000;
export function stayOf(ms: number): number {
  if (ms < QUICK) return -1.5;
  if (ms < LINGER) return 0;
  return Math.min(3, 1 + Math.log2(ms / LINGER)) + (ms >= FINISH ? 2 : 0);
}
export const SAVE = 3, LIKE = 2;

/** The parts of the day a work is liked in: night, morning, day, evening. */
export const bandOf = (h: number): number => (h >= 5 && h < 11 ? 1 : h >= 11 && h < 17 ? 2 : h >= 17 && h < 22 ? 3 : 0);

/** A work's features as the words a taste is kept in; two hues next to each other count a little alike. */
export function words(f: Feat): [string, number][] {
  const out: [string, number][] = [['k:' + f.kind, 1], ['m:' + f.motion, 0.7], ['d:' + (f.dark ? 1 : 0), 0.4]];
  // What it is about weighs more than how it looks: its category, its tags, who it serves (owner 12-20: tags at upload).
  if (f.cat) out.push(['c:' + f.cat, 1.4]);
  for (const t of f.tags ?? []) out.push(['t:' + t, 0.8]);
  for (const a of f.aud ?? []) out.push(['a:' + a, 0.8]);
  if (f.hue < 0) out.push(['h:grey', 0.6]);
  else out.push(['h:' + f.hue, 0.6], ['h:' + ((f.hue + 1) % 12), 0.25], ['h:' + ((f.hue + 11) % 12), 0.25]);
  return out;
}

export interface Taste { all: Record<string, number>; band: Record<number, Record<string, number>> }
/** What the person's signals say they like, by feature, overall and by the part of the day each was given in. */
export function tasteOf(sigs: Sigs, feats: Record<string, Feat | undefined>, now: number): Taste {
  const t: Taste = { all: {}, band: { 0: {}, 1: {}, 2: {}, 3: {} } };
  for (const s of Object.values(sigs)) {
    const f = feats[s.page], w = faded(s, now);
    if (!f || !w) continue;
    for (const [k, x] of words(f)) {
      t.all[k] = (t.all[k] ?? 0) + w * x;
      if (s.h !== null) { const b = t.band[bandOf(s.h)]!; b[k] = (b[k] ?? 0) + w * x; }
    }
  }
  return t;
}

/** How well a work fits the taste now: its own signal, then works like it, then works like it at this time of day. */
export function scoreOf(p: Ranked, sig: Sig | undefined, taste: Taste, hour: number, now: number): number {
  const own = sig ? faded(sig, now) : 0;
  if (!p.feat) return own;
  const b = taste.band[bandOf(hour)]!;
  // Before the person has said anything for this part of the day, the night leans to a dark ground, which is easy on eyes in the dark.
  const night = bandOf(hour) === 0 && !Object.keys(b).length ? (p.feat.dark ? 0.4 : -0.4) : 0;
  let like = 0;
  for (const [k, x] of words(p.feat)) like += x * ((taste.all[k] ?? 0) + 0.6 * (b[k] ?? 0));
  return own + 0.25 * like + night;
}

/**
 * The Lounge in this person's order. Pages come newest first; unread ones go before read ones; within each, the best fit
 * first, except that every fourth slot takes the newest page not yet placed. With no signals it is the newest-first order.
 */
export function orderLounge<P extends Ranked>(pages: P[], sigs: Sigs, read: Record<string, number>, hour: number, now: number): P[] {
  const feats = Object.fromEntries(pages.map((p) => [p.id, p.feat]));
  const taste = tasteOf(sigs, feats, now);
  if (!Object.keys(taste.all).length && !pages.some((p) => sigs[p.id] && faded(sigs[p.id]!, now)) && bandOf(hour) !== 0) return [...pages.filter((p) => !read[p.id]), ...pages.filter((p) => read[p.id])];
  const score = new Map(pages.map((p) => [p.id, scoreOf(p, sigs[p.id], taste, hour, now)]));
  const fit = (xs: P[]): P[] => xs.map((p, i) => [p, i] as const).sort((a, b) => score.get(b[0].id)! - score.get(a[0].id)! || a[1] - b[1]).map(([p]) => p);
  const newest = [...pages.filter((p) => !read[p.id]), ...pages.filter((p) => read[p.id])];
  const best = [...fit(pages.filter((p) => !read[p.id])), ...fit(pages.filter((p) => read[p.id]))];
  const out: P[] = [], placed = new Set<string>();
  while (out.length < pages.length) {
    const from = out.length % 4 === 3 ? newest : best;
    const next = from.find((p) => !placed.has(p.id))!;
    out.push(next); placed.add(next.id);
  }
  return out;
}

/** What Mine shows as remembered: the works whose signal still counts, the strongest first. */
export function rememberedOf<P extends { id: string }>(pages: P[], sigs: Sigs, now: number): P[] {
  const w = (p: P): number => (sigs[p.id] ? Math.abs(faded(sigs[p.id]!, now)) : 0);
  return pages.filter((p) => w(p) >= 0.3).sort((a, b) => w(b) - w(a));
}

/** A signal after a stay, a save or a like: the old weight faded to now, plus what was just said. */
export function signalAfter(s: Sig | undefined, page: string, add: number, now: number, hour: number, left?: { done: boolean }): Sig {
  const base: Sig = s ?? { page, read_at: null, used: null, w: 0, w_at: null, h: null, left_at: null, done: false };
  return { ...base, w: Math.round((faded(base, now) + add) * 1000) / 1000, w_at: now, h: hour, ...(left ? { left_at: now, done: left.done } : {}) };
}

/** Where the person left off counts for this long: back within it, the work they left unfinished is waiting for them. */
export const RESUME = 45 * 60_000;
export type Arrival<P> = { page: P; why: 'resume' | 'fit' } | null;
/**
 * The first work the Lounge shows (Phase 3 item 12, the concierge note's prepared arrival): the one they left unfinished
 * less than 45 minutes ago, else the latest upload of today they have not read (owner 12-23), else the best fit for them at
 * this hour that they have not read (the order above), else the first.
 */
export function arrivalOf<P extends { id: string; made?: number }>(ordered: P[], sigs: Sigs, read: Record<string, number>, now: number): Arrival<P> {
  const left = Object.values(sigs).filter((s) => s.left_at !== null && now - s.left_at <= RESUME && now >= s.left_at && !s.done).sort((a, b) => b.left_at! - a.left_at!);
  for (const s of left) { const p = ordered.find((x) => x.id === s.page); if (p) return { page: p, why: 'resume' }; }
  const today = ordered.filter((x) => x.made && sameDay(x.made, now) && !read[x.id]).sort((a, b) => b.made! - a.made!)[0];
  const p = today ?? ordered.find((x) => !read[x.id]) ?? ordered[0];
  return p ? { page: p, why: 'fit' } : null;
}
