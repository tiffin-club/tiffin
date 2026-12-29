import type { Line, PageInfo } from './api.js';
import { archiveOf, type Read } from './read.js';

/* Mine with nothing of the person's own in it yet (Begins.tsx): a work of the Lounge to make theirs from, and what they played. */

/** How many of a row stand there: three across, three down. The drawer has as many. */
export const ROW = 9;
/** The one it begins with: of the works of the Lounge anyone may make a spin-off of, the one whose line is the longest, and of a line the first (`root` names it on the others). */
const most = (p: PageInfo): number => (p.pile?.n ?? 0) * 2 + (p.pile?.root ? 0 : 1);
export const leadOf = (lounge: readonly PageInfo[]): PageInfo | null => lounge.filter((p) => p.spins && p.cover && !p.paid).reduce<PageInfo | null>((a, p) => (a && most(a) >= most(p) ? a : p), null);
/** It, and the others of its line that may be begun from as well, each as it plays now. */
export function besideIt(lead: PageInfo, line: Line | null, lounge: readonly PageInfo[]): PageInfo[] {
  const ids = new Set((line?.nodes ?? []).filter((n) => n.current && n.page_id !== lead.id).map((n) => n.page_id));
  return [lead, ...[...ids].flatMap((id) => lounge.find((p) => p.id === id && p.spins && p.cover) ?? [])];
}
/** The works of others they played, the latest first. */
export const playedOf = (lounge: readonly PageInfo[], read: Read, own: ReadonlySet<string>): PageInfo[] => archiveOf(lounge.filter((p) => !own.has(p.id)), read);
