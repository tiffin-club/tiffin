
/*
 * Playing from Mine (the Mine redesign, C2; floor defects 1 and 6): a tiffin gone on with plays the page it was left on,
 * before its chapters arrive, and a turn past a tiffin's end goes on to the cover beside it. Its own shapes, not api.ts's:
 * the worker's tsc reads this through its test and has no DOM fetch.
 */
type Cover = { tr: string; id: string; subject: string; title: string; color: string; cover?: string; line?: { id: string; title: string; color: string; cover?: string; lounge?: true; seen?: true }[] };
type Page = { id: string; title: string; tiffin: string; tr?: string; color: string; likes: number; cover?: string };

/** The page a cover shows, in hand: it plays before its chapters come. */
export const pageOfCover = (c: Cover): Page => ({ id: c.id, title: c.title, tiffin: c.subject, tr: c.tr, color: c.color, likes: 0, ...(c.cover ? { cover: c.cover } : {}) });

/** All the chapters a cover came with, as pages to lay out and play; none where it came without them. */
export const lineOfCover = (c: Cover | undefined): (Page & { lounge?: true; seen?: true })[] | undefined => c?.line?.map((p) => ({ ...p, tiffin: c.subject, tr: c.tr, likes: 0 }));

/** The tiffin's chapters once they come, with the page on stage among them; else the page alone. */
export const lineWith = <P extends { id: string }>(page: P, chapters: P[] | undefined): P[] => (chapters?.some((c) => c.id === page.id) ? chapters : [page]);

/**
 * A work opened by its address (a link, a reload) goes along its tiffin's chapters once they are in, as one opened from its
 * cover does: the shelf's line is the Mine feed, which keeps 12 chapters a tiffin and gives the linked page no `made`, so
 * chapter 05 of 18 had 04 disabled and jumped to 09 (audit 12-23). Null for a focus opened from a shelf, whose line is its own.
 */
export function lineOfLinked<P extends { id: string }>(f: { line: unknown; id: string; linked?: boolean }, chapters: readonly P[]): P[] | null {
  return f.linked && typeof f.line === 'string' && chapters.length > 1 && chapters.some((c) => c.id === f.id) ? [...chapters] : null;
}

/**
 * The covers once a page has been on stage: its tiffin is gone on with from there, in hand before the server is asked again
 * (Continue named the page before it). Only a line that is the whole tiffin says where the page stands.
 */
export function leftOn<C extends Cover & { at: number; count: number }>(covers: C[], line: readonly Page[], id: string): C[] {
  const i = line.findIndex((p) => p.id === id), p = line[i], c = p?.tr && covers.find((x) => x.tr === p.tr);
  if (!p || !c || c.id === id || line.length !== c.count) return covers;
  const { cover: _, ...rest } = c;
  return covers.map((x) => (x === c ? { ...rest, id, title: p.title, color: p.color, at: i + 1, ...(p.cover ? { cover: p.cover } : {}) } as C : x));
}

/**
 * Where a turn past a tiffin's end lands in the next one, and the line from there: the chapter it was left on, or, once all of
 * it was seen, its first (going on) or last (going back). The line begins there, so the turn straight back leads out again,
 * to the very page the person came from; its other chapters are in the tiffin laid out.
 */
export function entryOf<P extends { id: string }>(chapters: readonly P[], cover: { id: string; seen: number; count: number }, step: 1 | -1): { line: P[]; id: string } {
  const left = cover.seen < cover.count ? chapters.findIndex((p) => p.id === cover.id) : -1;
  const i = left >= 0 ? left : step === 1 ? 0 : chapters.length - 1;
  return { line: step === 1 ? chapters.slice(i) : chapters.slice(0, i + 1), id: chapters[i]!.id };
}

/** The tiffins around one, itself among them: as many as a row under its chapters has a use for. */
export function around<C extends { tr: string }>(covers: C[], tr: string, reach = 12): C[] {
  const i = covers.findIndex((c) => c.tr === tr);
  return i < 0 ? [] : covers.slice(Math.max(0, i - reach), i + reach + 1);
}

/** The cover beside a tiffin along Mine (1: the next, -1: the one before); none past either end. */
export function coverBeside<C extends { tr: string }>(covers: C[], tr: string | undefined, step: 1 | -1): C | null {
  const i = tr === undefined ? -1 : covers.findIndex((c) => c.tr === tr);
  return i < 0 ? null : covers[i + step] ?? null;
}
