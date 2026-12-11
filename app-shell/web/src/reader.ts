/*
 * Mine has two floors (owner 12-11). The gallery is the floor: a tiffin's pages as cards. A page opened from a card is a reader
 * laid over it; in the reader a sideways drag, or a drag down from the first page, folds it back into its card (the way a Short
 * folds away), and never reaches the other tab. What a drag means depends on the floor it is on, so it is told here, once.
 */
export type Drag = { dx?: number; dy?: number; v?: number };
/** How far the reader has been drawn from where it lies: sideways either way (x), and down (y, never up). */
export type Pull = { x: number; y: number };
/** Where a card sits in the stage's own pixels: its corner and its width (it has the stage's shape, so its height follows). */
export type Rect = { x: number; y: number; w: number };
export type Size = { w: number; h: number };

/** What a drag does: fold the reader back (pull), go along the line (rail), turn the page (turn), or nothing here. */
export type Route = 'pull' | 'rail' | 'turn' | 'none';

/**
 * On the gallery a sideways drag goes along the line (the next tiffin, then the Lounge) and a vertical one is the gallery's own
 * scroll. In a reader a sideways drag folds it back, and so does one down from the first page, or one already begun as a fold;
 * any other vertical drag turns the page.
 */
export function routeOf(s: { reading: boolean; at: number; pulling: boolean }, m: Drag): Route {
  const sideways = typeof m.dx === 'number', vertical = typeof m.dy === 'number';
  if (!s.reading) return sideways ? 'rail' : 'none';
  if (sideways) return 'pull';
  if (!vertical) return 'none';
  return s.pulling || (m.dy! > 0 && s.at === 0) ? 'pull' : 'turn';
}

/** The fold a drag draws: it never goes up (up turns the page). */
export const pullOf = (m: Drag): Pull => ({ x: m.dx ?? 0, y: Math.max(0, m.dy ?? 0) });

/** Past a fifth of the screen along its way, or a flick faster than .45 px per ms the way it folds, a fold closes; else it springs back. */
export function closes(m: Drag, size: Size): boolean {
  const sideways = typeof m.dx === 'number', v = m.v ?? 0;
  const far = sideways ? Math.abs(m.dx!) > size.w * .2 : Math.max(0, m.dy ?? 0) > size.h * .2;
  const fast = sideways ? Math.abs(v) > .45 : v > .45;
  return far || fast;
}

/** How much the reader shrinks at the full fold, and how round its corners go (in screen pixels). */
const SHRINK = .24, ROUND = 28;
const clamp = (x: number): number => Math.min(1, Math.max(0, x));

/**
 * The reader under a finger: shrunk about its own centre and carried by the finger, corners rounding. p (0 to 1) is how far
 * along it is, taken at half a screen. The reader's transform origin is its top left, so the centre is kept by the translate.
 */
export function pulledStyle(pull: Pull, size: Size): { transform: string; radius: number; p: number } {
  const p = clamp(Math.max(Math.abs(pull.x) / size.w, pull.y / size.h) / .5), k = 1 - SHRINK * p;
  return { transform: `translate(${pull.x + ((1 - k) * size.w) / 2}px, ${pull.y + ((1 - k) * size.h) / 2}px) scale(${k})`, radius: (ROUND * p) / k, p };
}

/** The corner radius of a card, in screen pixels. */
export const CARD_ROUND = 16;

/**
 * The reader folded away: it lies on its card, corner and width, rounded as the card is (in its own pixels, which the scale
 * shrinks). With no card (a page opened by a link) it settles a little smaller, in the middle.
 */
export function foldedStyle(card: Rect | null, size: Size, round = CARD_ROUND): { transform: string; radius: number } {
  if (!card) { const k = 1 - SHRINK * .4; return { transform: `translate(${((1 - k) * size.w) / 2}px, ${((1 - k) * size.h) / 2}px) scale(${k})`, radius: round / k }; }
  const k = card.w / size.w;
  return { transform: `translate(${card.x}px, ${card.y}px) scale(${k})`, radius: round / k };
}
