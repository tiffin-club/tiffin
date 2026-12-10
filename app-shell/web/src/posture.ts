/*
 * Where the talk lives follows the window's width, never the device (owner 12-10): an iPad has no name Safari will
 * tell, and a split view, a Stage Manager window or an unfolded phone is just a width. A page is phone-shaped, so a
 * wide window has room beside the stage: where a panel fits there without taking the stage below a phone's width,
 * the talk docks at the side; otherwise it stays the curtain from the top.
 */

/** The narrowest the stage gets while a panel is docked: a phone's width. */
export const STAGE = 390;
/** The docked panel's width, by posture. */
export const PANEL = { medium: 340, expanded: 400 } as const;
/** From this window width, the wider panel (an iPad mini on its side, a browser). */
export const EXPANDED_FROM = 1024;

export type Posture = 'compact' | 'medium' | 'expanded';

/** The posture of a window `width` px wide, and the width of the panel docked in it (0 when the talk is the curtain). */
export function postureOf(width: number): { posture: Posture; panel: number } {
  if (width >= EXPANDED_FROM) return { posture: 'expanded', panel: PANEL.expanded };
  if (width >= STAGE + PANEL.medium) return { posture: 'medium', panel: PANEL.medium };
  return { posture: 'compact', panel: 0 };
}

/**
 * What an open talk does to the stage: the curtain pushes it down and covers it; a docked panel leaves it beside the
 * panel, still alive. Folded or leaning in, it is left alone.
 */
export function stageOf(curtain: 'closed' | 'peek' | 'open', panel: number): 'pushed' | 'beside' | 'free' {
  return curtain !== 'open' ? 'free' : panel > 0 ? 'beside' : 'pushed';
}

/**
 * What a key does beside the stage. Escape folds the talk wherever it is. Left and right step to the neighbouring tiffin
 * in Mine (up and down are the page's own), as the rail stands at the stage's edge. With a mouse, a slash opens the talk
 * and typing while it is open goes to its line. A key meant for a field or a shortcut is left alone.
 */
export function keyDoes(k: { key: string; mod: boolean; editing: boolean; mine: boolean }, curtain: 'closed' | 'peek' | 'open', panel: number, fine: boolean): 'fold' | 'open' | 'type' | 'previous' | 'next' | null {
  if (k.key === 'Escape') return curtain !== 'closed' ? 'fold' : null;
  if (panel === 0 || k.mod || k.editing) return null;
  if (k.mine && k.key === 'ArrowLeft') return 'previous';
  if (k.mine && k.key === 'ArrowRight') return 'next';
  if (!fine) return null;
  if (curtain === 'closed' && k.key === '/') return 'open';
  if (curtain === 'open' && k.key.length === 1 && k.key !== ' ') return 'type';
  return null;
}

/** The tiffin one step along the rail (all of them first), or undefined at either end, where the key stays. */
export function neighbor(names: string[], on: string | null, step: -1 | 1): string | null | undefined {
  const rail = [null, ...names], at = on === null ? 0 : names.indexOf(on) + 1, to = at + step;
  return to < 0 || to >= rail.length ? undefined : rail[to];
}
