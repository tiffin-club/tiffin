
/*
 * The Lounge as magazines (owner 2026-12-20, approved plan items 1, 2 and 12): a tiffin is one subject's magazine, and each
 * of its pages is a chapter, in the order they were uploaded. The Lounge flows by newly posted chapters, one work a turn,
 * up and down, a tiffin at a time (owner 12-23: nothing sideways there; a tiffin's chapters are turned inside it). It never ends: once
 * the person's own order has been gone through, it goes on through the public Lounge again, reordered by plain code
 * (their own signals and what each work is about), its categories mixed so it does not lock onto one. No DOM here.
 */

import { sameDay } from './dates.js';

/** What a chapter needs to be placed (api.ts PageInfo has it; kept apart so this stays free of the DOM). */
export type Chapter = { id: string; tiffin: string; tr?: string; made?: number; feat?: { cat?: string; kind?: string }; /** What stands with it in the Lounge (src/page/line.ts). */ pile?: { root?: string } };
/** One tiffin as the Lounge turns it: its chapters, first to latest, and the one it opens on. */
export type Magazine<P extends Chapter = Chapter> = { key: string; tr: string; chapters: P[]; at: number };
/** The chapter a magazine stands on in the Lounge. */
export const workOf = <P extends Chapter>(m: Magazine<P>): P => m.chapters[m.at] ?? m.chapters[0]!;

/** Which tiffin a page is a chapter of: its tiffin's id, or its subject where the feed gave no id. */
export const tiffinOf = (p: Chapter): string => p.tr ?? `s:${p.tiffin}`;

/**
 * The magazines of a Lounge already in the person's order (rank.ts orderLounge): each tiffin where its first chapter stood
 * in that order, its chapters first to latest, opening on the first chapter not yet read, else on the latest.
 */
export function magazinesOf<P extends Chapter>(order: P[], read: Record<string, number> = {}, lead?: string): Magazine<P>[] {
  const by = new Map<string, P[]>();
  for (const p of order) { const k = tiffinOf(p); by.set(k, [...(by.get(k) ?? []), p]); }
  const mags = [...by].map(([tr, ps]) => {
    const chapters = [...ps].sort((a, b) => (a.made ?? 0) - (b.made ?? 0));
    const fresh = chapters.findIndex((c) => !read[c.id]);
    return { key: tr, tr, chapters, at: fresh >= 0 ? fresh : chapters.length - 1 };
  });
  // The work prepared for them (rank.ts arrivalOf) leads: its tiffin first, open on it.
  if (lead) {
    const i = mags.findIndex((m) => m.chapters.some((c) => c.id === lead));
    if (i >= 0) { const [m] = mags.splice(i, 1); m!.at = m!.chapters.findIndex((c) => c.id === lead); mags.unshift(m!); }
  }
  return mags;
}

/**
 * A followed maker's unread works first (CONTEXT.md Follow): a magazine holding an unread work the feed marked followed moves
 * up, behind the one prepared for the person (lead); the rest keep their order.
 */
export function followedFirst<P extends Chapter & { followed?: true }>(mags: Magazine<P>[], read: Record<string, number> = {}, lead?: string): Magazine<P>[] {
  const led = lead ? mags.filter((m) => m.chapters.some((c) => c.id === lead)) : [];
  const rest = mags.filter((m) => !led.includes(m));
  const fresh = (m: Magazine<P>): boolean => m.chapters.some((c) => c.followed && !read[c.id]);
  return [...led, ...rest.filter(fresh), ...rest.filter((m) => !fresh(m))];
}

/**
 * Today's uploads first (owner 12-23): a magazine holding an unread work uploaded today moves up, behind the one prepared
 * for the person (lead), the latest upload first, and opens on that work; the rest keep their order.
 */
export function todayFirst<P extends Chapter>(mags: Magazine<P>[], read: Record<string, number>, now: number, lead?: string): Magazine<P>[] {
  const led = lead ? mags.filter((m) => m.chapters.some((c) => c.id === lead)) : [];
  const rest = mags.filter((m) => !led.includes(m));
  const newest = (m: Magazine<P>): number => m.chapters.reduce((at, c, i) => (c.made && sameDay(c.made, now) && !read[c.id] ? i : at), -1);
  const today = rest.filter((m) => newest(m) >= 0).sort((a, b) => b.chapters[newest(b)]!.made! - a.chapters[newest(a)]!.made!);
  return [...led, ...today.map((m) => ({ ...m, at: newest(m) })), ...rest.filter((m) => !today.includes(m))];
}

/** What a magazine is about, to keep the next one different: its category where its upload said one, else how it looks. */
const kindOf = (m: Magazine): string => { const f = m.chapters[0]?.feat; return f?.cat ?? f?.kind ?? ''; };

/** An order with no two of a kind side by side where another can stand between: the best fit first, else the next that differs. */
export function mixed<P extends Chapter>(mags: Magazine<P>[]): Magazine<P>[] {
  const left = [...mags], out: Magazine<P>[] = [];
  while (left.length) {
    const prev = out.length ? kindOf(out[out.length - 1]!) : null;
    const i = left.findIndex((m) => kindOf(m) !== prev);
    out.push(left.splice(i >= 0 ? i : 0, 1)[0]!);
  }
  return out;
}

/**
 * The first round gives a line one place (docs/SPIN-OFF-LINE.md): where the first of its works came in the person's order, and there
 * stands the work the others were made from, with them under it. `lead`, prepared for the person, stays itself. The rounds after
 * bring every work, so a spin-off has a card of its own there.
 */
export function oneEach<P extends Chapter>(mags: Magazine<P>[], lead?: string): Magazine<P>[] {
  const at = new Map(mags.flatMap((m) => m.chapters.map((c, i) => [c.id, [m, i]] as const))), lines = new Set<string>(), tiffins = new Set<string>(), out: Magazine<P>[] = [];
  for (const m of mags) {
    const w = workOf(m), line = w.pile && (w.pile.root ?? w.id), first = w.id === lead ? undefined : at.get(w.pile?.root ?? '');
    const on = first ? { ...first[0], at: first[1] } : m;
    if ((line && lines.has(line)) || tiffins.has(on.tr)) continue;
    if (line) lines.add(line);
    tiffins.add(on.tr); out.push(on);
  }
  return out;
}

/** How many times the Lounge goes round after the first: enough that no one reaches its end. */
export const ROUNDS = 40;

/**
 * The Lounge without an end: the magazines in the person's order (`first`, where that round is not all of them), then round after round of the same public Lounge, each
 * round starting one further along their order and its kinds mixed, each tiffin opening one chapter further on than the
 * round before, so every chapter comes to stand in the Lounge.
 */
export function endless<P extends Chapter>(mags: Magazine<P>[], rounds = ROUNDS, first = mags): Magazine<P>[] {
  if (!mags.length) return [];
  const out = [...first];
  for (let r = 1; r <= rounds; r++) {
    const turn = mags.map((_, i) => mags[(i + r) % mags.length]!);
    out.push(...mixed(turn).map((m) => ({ ...m, key: `${m.tr}~${r}`, at: (m.at + r) % m.chapters.length })));
  }
  return out;
}

/** The Lounge's line for Focus: each tiffin's chapters in turn, as its first round stands. */
export const lineOfMagazines = <P extends Chapter>(mags: Magazine<P>[]): P[] => mags.flatMap((m) => m.chapters);
