/*
 * Where a tap on the mark goes (owner 12-13: on Mine it did nothing). A tap always shows a change: first what the person
 * has not seen yet, a page made for them or what the agent has to say; else home, Mine's first page; and from home,
 * the Lounge.
 */
export type LogoGo = { open: string } | 'talk' | 'home' | 'lounge';

export function logoGoes(w: { unseen: string | null; waiting: boolean; home: boolean }): LogoGo {
  if (w.unseen) return { open: w.unseen };
  if (w.waiting) return 'talk';
  return w.home ? 'lounge' : 'home';
}

/** Home: Mine, its first tiffin, that tiffin's first page, playing (not its gallery). */
export const atHome = (s: { tab: string; shown: string | null; first: string | null; at: number; gallery: boolean }): boolean =>
  s.tab === 'mine' && s.shown === s.first && s.at === 0 && !s.gallery;
