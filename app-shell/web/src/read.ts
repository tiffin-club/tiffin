/*
 * What the person has read (owner 2026-12-20, final structure): a page in Focus as long as a view is read. The Lounge's
 * featured page, full screen at its top, is the first it has that has not been read; what was read is kept in the Profile.
 */

/** When each page was read, on this device. */
export type Read = Record<string, number>;
export const READ = 'tiffin.today.read';
/** When each work was last played in full, in the Lounge too: for Played (begins.ts) alone. What the Lounge opens on follows what was read. */
export const PLAYED = 'tiffin.played';

export function readOf(kept: string | null): Read {
  try { const r = JSON.parse(kept ?? 'null') as Read | null; if (r && typeof r === 'object') return r; } catch { /* kept badly: begin again */ }
  return {};
}

/** The Lounge's featured page: its newest not yet read, else its newest. */
export const featuredOf = <P extends { id: string }>(lounge: P[], read: Read): P | undefined => lounge.find((p) => !read[p.id]) ?? lounge[0];

/** The Profile's archive: what was read, the latest first, of the pages still there. */
export function archiveOf<P extends { id: string }>(pages: P[], read: Read): P[] {
  return pages.filter((p) => read[p.id]).sort((a, b) => read[b.id]! - read[a.id]!);
}
