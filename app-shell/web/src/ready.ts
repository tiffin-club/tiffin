/*
 * What stands on the stage until a page has drawn (#513: a page just made stood as a black stage for about 48 s until a
 * tap). The bridge says 'ready' once the page has drawn its first frame, and again when the app says it is 'shown'.
 */

/** How long the page on stage has to say it drew before the app nudges its frame to paint. */
export const NUDGE_MS = 700;

/**
 * The longest the page's colour stands over a page on stage, said or not: WebKit can draw a page and not yet have said it
 * (the staging iPhone check's first capture, 12-15, showed only the colour), and a page is never hidden behind it longer.
 */
export const WAIT_MAX_MS = 1200;

/** Whether a page has drawn in the frame now holding it (its element): the same page in a frame made again has not. */
export function drawn(said: ReadonlyMap<string, unknown>, id: string, win: unknown): boolean {
  return win != null && said.get(id) === win;
}

/** The page's own colour and its picture, where it has one: no black box and no words. */
export function waitStyle(p: { color?: string; cover?: string }): { backgroundColor?: string; backgroundImage?: string } {
  return { ...(p.color ? { backgroundColor: p.color } : {}), ...(p.cover ? { backgroundImage: `url(${JSON.stringify(p.cover)})` } : {}) };
}
