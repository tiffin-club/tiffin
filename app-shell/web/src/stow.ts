/*
 * Mine has two floors (spatial grammar), and it opens on the page, full screen, playing: that is what tiffin is.
 * The other floor is the gallery of a tiffin's pages, one card each, to the left of the page; a card opens its page over it,
 * and the page folds back into its card the way a YouTube video minimises: it follows the finger, grows small and round, and
 * lands where the card is. It is one line (reach.ts): the gallery, the page, the Lounge. On the page a finger to the right
 * folds it into the gallery, a finger to the left goes on to the Lounge, up turns to the next page and down to the one
 * before, across the ends of tiffins (owner 12-13, reach.ts crossTo).
 */

/** A page the person keeps (pg_) or a store tiffin of theirs (t-): its tiffin has a gallery. The house page alone is the floor itself and plays at once. */
export const hasGallery = (pages: { id: string }[]): boolean => pages.some((p) => /^(pg_|t-)/.test(p.id));

/** A drag as the page's bridge tells it: how far along its axis, and on release how fast (px per ms). */
export type Hand = { dx?: number; dy?: number; v?: number };
/** What a finger on an opened page is doing: taking it back to its card, turning on to the next page, or going on across to the Lounge. */
export type Grip = 'stow' | 'turn' | 'across';

/** A finger's first move decides its grip, and it keeps it to the end: right folds back, left goes across, up and down turn. A still finger is none yet. */
export function gripOf(m: Hand): Grip | null {
  if (typeof m.dx === 'number') return m.dx > 0 ? 'stow' : m.dx < 0 ? 'across' : null;
  if (typeof m.dy === 'number') return m.dy !== 0 ? 'turn' : null;
  return null;
}

/** What an input does on a page. A finger to the right and Escape fold it into the gallery; left goes across to the Lounge; up and down turn the pages. The arrow keys all turn the pages (Pages, swipe.ts keyStep); Ctrl or Cmd with left folds it (posture.ts keyDoes). */
export function inPage(i: { drag: Hand } | { key: string }): Grip | null {
  return 'drag' in i ? gripOf(i.drag) : keyIn(i.key);
}
export const keyIn = (key: string): 'stow' | null => (key === 'Escape' ? 'stow' : null);

/** Where a page stands on the stage: its top left corner, how much of its size, and how round its corners are (drawn before the scale). */
export type Pose = { x: number; y: number; s: number; r: number };
export const IDENTITY: Pose = { x: 0, y: 0, s: 1, r: 0 };
export type Size = { w: number; h: number };
/** A card's place on the stage, in the stage's own pixels. */
export type Box = { x: number; y: number; w: number; h: number };

/** How small the page gets under a finger, and how round (px on the screen) at the furthest. */
const SHRINK = .18, ROUND = 28;
/** The radius of a card on the screen. */
export const CARD_RADIUS = 20;
const clamp = (x: number): number => Math.min(1, Math.max(0, x));

/** How far along the fold a drag is, 0 to 1: sideways over about half the width, down over about a third of the height. */
export function progressOf(m: Hand, size: Size): number {
  return typeof m.dx === 'number' ? clamp(Math.abs(m.dx) / (size.w * .6)) : clamp(Math.max(0, m.dy ?? 0) / (size.h * .4));
}

/** The page while a finger has it: it shrinks about its own middle and goes where the finger goes (sideways either way, down, never up). */
export function holdOf(m: Hand, size: Size): Pose {
  const p = progressOf(m, size), s = 1 - SHRINK * p;
  const fx = typeof m.dx === 'number' ? m.dx : 0, fy = Math.max(0, m.dy ?? 0);
  return { x: fx + (size.w * (1 - s)) / 2, y: fy + (size.h * (1 - s)) / 2, s, r: (ROUND * p) / s };
}

/** On release: far enough, or quick enough in the way it was going, folds the page back; a short slow drag falls back. */
export function lets(m: Hand, size: Size): 'stow' | 'stay' {
  const along = (m.v ?? 0) * (typeof m.dx === 'number' ? Math.sign(m.dx) || 1 : 1);
  return progressOf(m, size) > .3 || along > .45 ? 'stow' : 'stay';
}

/** Where the page lands when it is folded into a card: that card's corner, width and round corners (the stage and the card share their proportions). */
export function landOn(card: Box, stage: Size): Pose {
  const s = card.w / stage.w;
  return { x: card.x, y: card.y, s, r: CARD_RADIUS / s };
}

export const poseCss = (p: Pose): { transform: string; borderRadius: string } => ({ transform: `translate(${p.x}px, ${p.y}px) scale(${p.s})`, borderRadius: `${p.r}px` });
