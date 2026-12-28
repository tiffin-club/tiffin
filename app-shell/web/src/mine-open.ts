
/*
 * Playing from Mine (the Mine redesign, C2; floor defects 1 and 6): a tiffin gone on with plays the page it was left on,
 * before its chapters arrive, and a turn past a tiffin's end goes on to the cover beside it. Its own shapes, not api.ts's:
 * the worker's tsc reads this through its test and has no DOM fetch.
 */
type Face = { color: string; cover?: string };
type Cover = { tr: string; id: string; subject: string; title: string; color: string; cover?: string; line?: { id: string; title: string; color: string; cover?: string; lounge?: true; seen?: true }[] };
type Page = { id: string; title: string; tiffin: string; tr?: string; color: string; likes: number; cover?: string };

/** The page a cover shows, in hand: it plays before its chapters come. */
export const pageOfCover = (c: Cover): Page => ({ id: c.id, title: c.title, tiffin: c.subject, tr: c.tr, color: c.color, likes: 0, ...(c.cover ? { cover: c.cover } : {}) });

/** What the button of a work's versions wears beside it as it plays: the work, on the nearest other of its line, or on itself as it was. None for a tiffin that is no one work. */
export function standsOn(c: (Cover & { lined?: true; pile?: { n: number; of: Face[] } }) | undefined): { n: number; of: Face[] } | undefined {
  if (!c?.lined) return undefined;
  const own: Face = { color: c.color, ...(c.cover ? { cover: c.cover } : {}) };
  return { n: c.pile?.n ?? 0, of: [own, c.pile?.of[0] ?? own] };
}

/** The same of a page of theirs whose line is known: as it is, on the version before, or on the nearest work made from it. */
export function pileIn(page: Pick<Page, 'color' | 'cover'>, line: { nodes: readonly { current: boolean; gone?: true; picture?: string }[] } | null): { n: number; of: Face[] } | undefined {
  const was = line?.nodes.filter((n) => !n.current && !n.gone).at(-1), face = (picture: string | undefined): Face => ({ color: page.color, ...(picture ? { cover: picture } : {}) });
  return was && { n: line!.nodes.length - 1, of: [face(page.cover), face(was.picture)] };
}

/** All the chapters a cover came with, as pages to lay out and play; none where it came without them. */
export const lineOfCover = (c: Cover | undefined): (Page & { lounge?: true; seen?: true })[] | undefined => c?.line?.map((p) => ({ ...p, tiffin: c.subject, tr: c.tr, likes: 0 }));

/** The tiffin's chapters once they come, with the page on stage among them; else the page alone. */
export const lineWith = <P extends { id: string }>(page: P, chapters: P[] | undefined): P[] => (chapters?.some((c) => c.id === page.id) ? chapters : [page]);

/**
 * A person's own work opened by its address (a link, a reload) goes along its tiffin's chapters once they come, as one opened
 * from its cover does. Until then it stands on the uploads the feed holds, which are twelve a tiffin: 05 of 18 led on to 09.
 */
export const alongTiffin = <P extends { id: string }, F extends { line: string | P[]; id: string; mine?: boolean }>(f: F, chapters: P[]): F =>
  (f.line === 'uploads' && chapters.some((c) => c.id === f.id) ? { ...f, line: chapters, mine: true } : f);

/**
 * The covers once a page has been on stage: its tiffin is gone on with from there, in hand before the server is asked again
 * (Continue named the page before it). Only a line that is the whole tiffin says where the page stands. A tiffin that is one
 * work in its versions keeps its latest.
 */
export function leftOn<C extends Cover & { at: number; count: number; lined?: true }>(covers: C[], line: readonly Page[], id: string): C[] {
  const i = line.findIndex((p) => p.id === id), p = line[i], c = p?.tr && covers.find((x) => x.tr === p.tr);
  if (!p || !c || c.lined || c.id === id || line.length !== c.count) return covers;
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

/** The `k` tiffins nearest one where it stands, itself left out, in their order: as many as there is room for around it. */
export function besideOf<C extends { tr: string }>(covers: readonly C[], tr: string, k: number): C[] {
  const at = Math.max(0, covers.findIndex((c) => c.tr === tr)), rest = covers.filter((c) => c.tr !== tr);
  const from = Math.max(0, Math.min(rest.length - k, at - Math.floor(k / 2)));
  return rest.slice(from, from + k);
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
