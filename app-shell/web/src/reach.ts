/** Past this share of the screen, a talk has outgrown the lean-in and is Full (by its length, not a button). */
export const FULL_SHARE = 0.51;

/** About how tall the lines will stand once written, in pixels: wrapped at the screen's width, each in its own bubble. */
export function heightOf(lines: readonly string[], width: number): number {
  const perRow = Math.max(12, Math.floor((Math.min(width, 520) - 80) / 8.4));
  return 56 + lines.reduce((sum, l) => sum + Math.max(1, Math.ceil(l.length / perRow)) * 22 + 24, 0);
}

/** Whether the talk would fill more than half the screen: then it is not a peek any more. */
export function outgrown(lines: readonly string[], width: number, height: number): boolean {
  return heightOf(lines, width) > FULL_SHARE * height;
}

/** The tiffins of the rail, one disk each, in the order the pages bring them. */
export const tiffinsOf = (pages: { tiffin: string }[]): string[] => pages.map((p) => p.tiffin).filter((t, i, all) => all.indexOf(t) === i);

/** The tiffin beside the one shown, a step along the rail (1: the next, -1: the one before); none past either end. */
export function tiffinBeside(names: string[], shown: string | null, step: 1 | -1): string | null {
  const i = shown === null ? -1 : names.indexOf(shown);
  return i < 0 ? null : names[i + step] ?? null;
}

/**
 * Where a turn past the end of a tiffin goes (owner 12-13): up from its last page to the next tiffin's first page, down
 * from its first to the tiffin before's last. Nowhere past the very first or the very last (those give a little and come back).
 */
export function crossTo(names: string[], count: (tiffin: string) => number, shown: string | null, step: 1 | -1): { tiffin: string; at: number } | null {
  const to = tiffinBeside(names, shown, step);
  return to ? { tiffin: to, at: step === 1 ? 0 : Math.max(0, count(to) - 1) } : null;
}

/** A page no feed brought (an address naming an older one) joins the list at the end of its own tiffin's pages; once is enough. */
export function withPage<P extends { id: string; tiffin: string }>(pages: P[], page: P): P[] {
  if (pages.some((p) => p.id === page.id)) return pages;
  const last = pages.map((p) => p.tiffin).lastIndexOf(page.tiffin);
  return last < 0 ? [...pages, page] : [...pages.slice(0, last + 1), page, ...pages.slice(last + 1)];
}

/** Which tiffin Mine shows: the one picked, else the first on the rail. A tiffin is its pages, 1, 2, 3 …, never mixed with another's. */
export const shownOf = (names: string[], picked: string | null): string | null => (picked && names.includes(picked) ? picked : names[0] ?? null);

/** Where Mine stands: its gallery, or a page full screen (stow.ts). A tiffin with no gallery (the house page) has no floor: its page is all there is. */
export type Floor = 'gallery' | 'page';

/** Where a sweep along the screen takes the person, along the one line: Mine's gallery, Mine's page full screen, the Lounge. */
export type Move = { tab: 'lounge' | 'mine' } | { floor: Floor } | null;
export function moveOf(tab: string, floor: Floor | null, step: 1 | -1): Move {
  if (tab === 'lounge') return step === -1 ? { tab: 'mine' } : null;
  if (tab !== 'mine') return null;
  if (floor === 'gallery') return step === 1 ? { floor: 'page' } : null;
  if (floor === 'page') return step === 1 ? { tab: 'lounge' } : { floor: 'gallery' };
  return step === 1 ? { tab: 'lounge' } : null;
}

/** The gap between the top of the talk and the top of the reply being read, in pixels. */
export const READ_GAP = 8;

/**
 * Where the talk scrolls to as it grows: to its end while the newest reply is short, but never past the
 * top of that reply, so a long answer is read from its first line, just under the person's own. It only ever moves
 * down: a person who scrolled on to read is not pulled back.
 */
export function followTo(m: { scrollTop: number; scrollHeight: number; clientHeight: number; replyTop: number | null }): number | null {
  const end = Math.max(0, m.scrollHeight - m.clientHeight);
  const to = Math.max(0, m.replyTop === null ? end : Math.min(end, m.replyTop - READ_GAP));
  return to > m.scrollTop + 1 ? to : null;
}

type Look = { /** Nobody's yet: it is kept by a press (src/carried/visit.ts). */ draft?: true; paid?: string; tiffin: string; tr?: string; color: string; title: string; written?: string; tongue?: true; uploaded?: true; subtitle?: string; maker?: { name: string; picture: string } };
/** A page a link names that no feed brought, from what `/api/pages/:id` answers: the opener's own, someone else's to see, or gone (null). */
export function linkedOf(id: string, body: { look?: Look; own?: Look; error?: string; updatedAt?: number; cover?: string | null; key?: string } | null, by?: string | null): { page: { id: string; draft?: true; title: string; written?: string; tongue?: true; tiffin: string; color: string; likes: number; cover?: string; tr?: string; uploaded?: true; subtitle?: string; paid?: string; maker?: { name: string; picture: string }; key?: string; changed?: number }; own: boolean } | null {
  const look = body?.own ?? body?.look, key = body?.key ?? by;
  // The key it was opened by goes with it, so its frame plays (src/page/link.ts; a draft's frame has one of its own), and its picture is there for whoever is not its maker.
  const cover = body?.cover ? new URL(body.cover).pathname + (key && !body.own ? '?k=' + encodeURIComponent(key) : '') : null;
  return look ? { page: { id, title: look.title, tiffin: look.tiffin, color: look.color, likes: 0, ...(look.draft ? { draft: true as const } : {}), ...(cover ? { cover } : {}), ...(body?.updatedAt ? { changed: body.updatedAt } : {}), ...(look.tr ? { tr: look.tr } : {}), ...(look.uploaded ? { uploaded: true as const } : {}), ...(look.subtitle ? { subtitle: look.subtitle } : {}), ...(look.written ? { written: look.written } : {}), ...(look.tongue ? { tongue: look.tongue } : {}), ...(look.maker ? { maker: look.maker } : {}), ...(look.paid ? { paid: look.paid } : {}), ...(key ? { key } : {}) }, own: Boolean(body?.own) } : null;
}
