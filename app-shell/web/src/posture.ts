/*
 * Where the talk lives follows the window's width, never the device: an iPad has no name Safari will
 * tell, and a split view, a Stage Manager window or an unfolded phone is just a width. A page is phone-shaped, so a
 * wide window has room beside the stage: where a panel fits there without taking the stage below a phone's width,
 * the talk docks at the side; otherwise it stays the curtain from the top. A tablet held upright is a tall phone, read
 * with one hand, and keeps the curtain too; on its side the talk docks beside the page.
 */

/** The narrowest the stage gets while a panel is docked: a phone's width. */
export const STAGE = 390;
/** The docked panel's width, by posture. */
export const PANEL = { medium: 340, expanded: 400 } as const;
/** From this window width, the wider panel (an iPad mini on its side, a browser). */
export const EXPANDED_FROM = 1024;

export type Posture = 'compact' | 'medium' | 'expanded';

/** The posture of a window `width` by `height` px, and the width of the panel docked in it (0 when the talk is the curtain). */
export function postureOf(width: number, height: number): { posture: Posture; panel: number } {
  if (width >= EXPANDED_FROM) return { posture: 'expanded', panel: PANEL.expanded };
  if (width >= STAGE + PANEL.medium && width > height) return { posture: 'medium', panel: PANEL.medium };
  return { posture: 'compact', panel: 0 };
}

/**
 * What an open talk does to the stage: the curtain pushes it down and covers it; a docked panel leaves it beside the
 * panel, still alive. Folded or leaning in, it is left alone.
 */
export function stageOf(curtain: 'closed' | 'peek' | 'open', panel: number): 'pushed' | 'beside' | 'free' {
  return curtain !== 'open' ? 'free' : panel > 0 ? 'beside' : 'pushed';
}

/** Whether a key goes into something being written: a field, a text area, a list or an editable block. */
export function writing(t: unknown): boolean {
  const a = t as { tagName?: string; isContentEditable?: boolean } | null;
  return Boolean(a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName ?? '')));
}

/** Whether a key landed in the talk (its panel or curtain): a click there gives it the arrows, and it scrolls; the stage stays. */
export function inTalk(t: unknown): boolean {
  const a = t as { closest?: (q: string) => unknown } | null;
  return Boolean(a?.closest?.('.curtain'));
}

/** Whether a key may turn the page on stage: not while writing, not in the talk, not held with a modifier (Alt and the left arrow goes back). */
export function turnsPage(e: { target: unknown; ctrlKey: boolean; metaKey: boolean; altKey: boolean }): boolean {
  return !writing(e.target) && !inTalk(e.target) && !(e.ctrlKey || e.metaKey || e.altKey);
}

/**
 * Whether a key is held with the one modifier that steps the line on a computer (owner 12-15): Ctrl, or Cmd on a Mac,
 * where Ctrl and an arrow belongs to the system's spaces. Alt with an arrow is the browser's back and forward, and stays its own.
 */
export const across = (e: { ctrlKey: boolean; metaKey: boolean; altKey: boolean; shiftKey?: boolean }): boolean =>
  (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey;

/**
 * What a key does on the stage. Escape folds the talk wherever it is. Plain left and right stay inside the tiffin
 * (owner 12-15): on a page they turn its pages (swipe.ts keyStep, and on past its last page to the tiffin beside), so they
 * are not this one's; on Mine's gallery, where no page is open, right opens the page. Ctrl (Cmd on a Mac) with left and right
 * steps the line (reach.ts moveOf: Mine's gallery, its page, the Lounge) at any width, as the finger turns the cube, unless
 * an open curtain covers the stage. Where the panel docks, with a mouse, a slash opens the talk and typing while it is open
 * goes to its line. A key meant for a field or another shortcut is left alone.
 */
export function keyDoes(k: { key: string; mod: boolean; editing: boolean; line: boolean; talk?: boolean; across?: boolean; ground?: boolean }, curtain: 'closed' | 'peek' | 'open', panel: number, fine: boolean): 'fold' | 'open' | 'type' | 'previous' | 'next' | null {
  if (k.key === 'Escape') return curtain !== 'closed' ? 'fold' : null;
  if (k.editing) return null;
  const shows = stageOf(curtain, panel) !== 'pushed' && !k.talk;
  const step = k.key === 'ArrowLeft' ? 'previous' : k.key === 'ArrowRight' ? 'next' : null;
  if (step && k.line && shows && (k.across || (!k.mod && k.ground && step === 'next'))) return step;
  if (k.mod) return null;
  if (panel === 0 || !fine) return null;
  if (curtain !== 'open' && k.key === '/') return 'open';
  if (curtain === 'open' && k.key.length === 1 && k.key !== ' ') return 'type';
  return null;
}
