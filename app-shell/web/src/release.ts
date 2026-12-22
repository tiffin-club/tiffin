/*
 * P2-24 (audit 2, 12-21): after a deploy, a tab left open kept the old bundle. index.html is served no-cache (src/worker.ts),
 * so a load always gets the new one; what kept the old was a tab never loaded again. The app reads the release it opened on
 * (/api/health), and when the person comes back to it and the release has changed, it loads itself again, but only where
 * nothing of theirs is open. DOM-free.
 */
export function staleOf(opened: string | null, now: string | null): boolean {
  return Boolean(opened && now && opened !== now);
}

/** A reload only where it loses nothing: no page in Focus, no curtain or profile, no sheet. */
export const quietFor = (s: { focus: boolean; curtain: string; profile: boolean; sheet: boolean }): boolean => !s.focus && s.curtain === 'closed' && !s.profile && !s.sheet;
