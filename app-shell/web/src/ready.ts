/*
 * What stands on the stage until a page has drawn (#513: a page just made stood as a black stage for about 48 s until a
 * tap). The bridge says 'ready' once the page has drawn its first frame, and again when the app says it is 'shown'.
 */
import { inkOn } from './badge.js';

/** How long the page on stage has to say it drew before the app nudges its frame to paint. */
export const NUDGE_MS = 700;

/** A page that never says it stands (the bridge says so within 10 s of it running) has its picture taken off this long after it loaded. */
export const STAND_MAX_MS = 11_000;


/** Whether a page has drawn in the frame now holding it (its element): the same page in a frame made again has not. */
export function drawn(said: ReadonlyMap<string, unknown>, id: string, win: unknown): boolean {
  return win != null && said.get(id) === win;
}

/** The umbrella's two colours (styles.css .brolly) on a ground of `color`. */
export const inked = (color: string): Record<string, string> => ({ '--say': color, '--say-ink': inkOn(color) });

/** The page's own colour and its picture, where it has one, else the ink tiffin's umbrella turns in on it: no black box and no words. */
export function waitStyle(p: { color?: string; cover?: string }): { backgroundColor?: string; backgroundImage?: string } {
  return { ...(p.color ? { backgroundColor: p.color } : {}), ...(p.cover ? { backgroundImage: `url(${JSON.stringify(p.cover)})` } : p.color ? inked(p.color) : {}) };
}
