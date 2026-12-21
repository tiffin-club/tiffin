
/*
 * A cover in Mine plays at once (the Mine redesign, C2; floor defects 1 and 6): a tap opens the page the cover shows, before
 * its tiffin's chapters arrive, and a turn past a tiffin's end goes on to the cover beside it. Its own shapes, not api.ts's:
 * the worker's tsc reads this through its test and has no DOM fetch.
 */
type Cover = { tr: string; id: string; subject: string; title: string; color: string; cover?: string };
type Page = { id: string; title: string; tiffin: string; tr?: string; color: string; likes: number; cover?: string };

/** The page a cover shows, in hand: it plays before its chapters come. */
export const pageOfCover = (c: Cover): Page => ({ id: c.id, title: c.title, tiffin: c.subject, tr: c.tr, color: c.color, likes: 0, ...(c.cover ? { cover: c.cover } : {}) });

/** The tiffin's chapters once they come, with the page on stage among them; else the page alone. */
export const lineWith = <P extends { id: string }>(page: P, chapters: P[] | undefined): P[] => (chapters?.some((c) => c.id === page.id) ? chapters : [page]);

/** The cover beside a tiffin along Mine (1: the next, -1: the one before); none past either end. */
export function coverBeside<C extends { tr: string }>(covers: C[], tr: string | undefined, step: 1 | -1): C | null {
  const i = tr === undefined ? -1 : covers.findIndex((c) => c.tr === tr);
  return i < 0 ? null : covers[i + step] ?? null;
}
