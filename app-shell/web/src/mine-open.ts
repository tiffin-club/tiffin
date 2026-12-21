import type { Cover, PageInfo } from './api.js';

/*
 * A cover in Mine plays at once (the Mine redesign, C2; floor defects 1 and 6): a tap opens the page the cover shows, before
 * its tiffin's chapters arrive, and a turn past a tiffin's end goes on to the cover beside it.
 */

/** The page a cover shows, in hand: it plays before its chapters come. */
export const pageOfCover = (c: Cover): PageInfo => ({ id: c.id, title: c.title, tiffin: c.subject, tr: c.tr, color: c.color, likes: 0, ...(c.cover ? { cover: c.cover } : {}) });

/** The tiffin's chapters once they come, with the page on stage among them; else the page alone. */
export const lineWith = (page: PageInfo, chapters: PageInfo[] | undefined): PageInfo[] => (chapters?.some((c) => c.id === page.id) ? chapters : [page]);

/** The cover beside a tiffin along Mine (1: the next, -1: the one before); none past either end. */
export function coverBeside(covers: Cover[], tr: string | undefined, step: 1 | -1): Cover | null {
  const i = tr === undefined ? -1 : covers.findIndex((c) => c.tr === tr);
  return i < 0 ? null : covers[i + step] ?? null;
}
