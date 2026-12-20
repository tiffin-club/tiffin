/*
 * Today and the Lounge (owner 2026-12-20): Today is the first screen, one page at a time, full screen, what has not been read
 * first; the Lounge is everything there is, in big cards, with what Today read kept in its archive and the person's own
 * uploads after it. A page counts as read once it has played in Today as long as a view (App.tsx VIEWED_AFTER).
 */

/** When each page was read in Today, on this device. */
export type Read = Record<string, number>;
export const READ = 'tiffin.today.read';

export function readOf(kept: string | null): Read {
  try { const r = JSON.parse(kept ?? 'null') as Read | null; if (r && typeof r === 'object') return r; } catch { /* kept badly: begin again */ }
  return {};
}

/**
 * Today's line: the person's own pages and the Lounge's taken in turn (one of theirs, then one from the Lounge), unread first,
 * each list newest first; the read ones after, so Today is never empty. A person with nothing of their own gets the Lounge.
 * Each page once: one they keep stands as theirs.
 */
export function todayOf<P extends { id: string }>(mine: P[], lounge: P[], read: Read): P[] {
  const kept = new Set(mine.map((p) => p.id)), others = lounge.filter((p) => !kept.has(p.id));
  const weave = (a: P[], b: P[]): P[] => { const out: P[] = []; for (let i = 0; i < Math.max(a.length, b.length); i++) { if (a[i]) out.push(a[i]!); if (b[i]) out.push(b[i]!); } return out; };
  const fresh = (p: P): boolean => !read[p.id];
  return [...weave(mine.filter(fresh), others.filter(fresh)), ...weave(mine.filter((p) => !fresh(p)), others.filter((p) => !fresh(p)))];
}

/** The Lounge's archive: what Today read, the latest first, of the pages still there. */
export function archiveOf<P extends { id: string }>(pages: P[], read: Read): P[] {
  return pages.filter((p) => read[p.id]).sort((a, b) => read[b.id]! - read[a.id]!);
}
