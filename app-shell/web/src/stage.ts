import { HEAD } from './safe.js';
/** How far down the header reaches (CSS .header: the safe top, 4, and its 44), and a gap: where a page's content may start. */
export function headerBottom(): number {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;padding-top:var(--safe-top)';
  document.body.appendChild(probe);
  const safe = parseFloat(getComputedStyle(probe).paddingTop) || 0;
  probe.remove();
  return Math.round(safe + HEAD);
}

/** From here on what the device says of its edges is taken for as long as its screen stays as it is. */
const SURE_MS = 4000;
let read: { as: string; at: number; insets: { top: number; right: number; bottom: number; left: number } } | null = null;
/** What the device itself takes of each edge (the notch or island, the home bar, a rounded side), in pixels: all a page in focus keeps clear of. */
export function deviceInsets(): { top: number; right: number; bottom: number; left: number } {
  // They change only as the screen does. To ask is to put an element in the page, and every rule is held against all of it again.
  const as = `${innerWidth} ${innerHeight} ${matchMedia('(display-mode: standalone)').matches}`;
  // As the app opens a phone may say none, and the real ones a moment later.
  if (read?.as === as && (read.at > SURE_MS || performance.now() - read.at < 300)) return { ...read.insets };
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
  document.body.appendChild(probe);
  const c = getComputedStyle(probe), n = (v: string): number => Math.round(parseFloat(v) || 0);
  const insets = { top: n(c.paddingTop), right: n(c.paddingRight), bottom: n(c.paddingBottom), left: n(c.paddingLeft) };
  probe.remove(); read = { as, at: performance.now(), insets };
  return { ...insets };
}

/** How the work whose frame this is lies (App.tsx data-lie): 0 upright. */
export const lieNow = (el: Element | null | undefined): -1 | 0 | 1 => { const v = el?.closest('.app')?.getAttribute('data-lie'); return v === '1' ? 1 : v === '-1' ? -1 : 0; };
