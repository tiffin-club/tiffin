/*
 * Throwaway UI spikes (2026-12-17, docs/qa/2026-12-17-ui-spikes): off unless this device's `tiffin.spike` names them, comma
 * separated. Never merged as is: each spike's report says what would keep it and what throws it out.
 *   cards  the Lounge opens on cards (Gallery) and a tap opens the page, as Mine does
 *   x      pages turn sideways, as a cube about the vertical axis, on the Lounge and on Mine's opened page
 *   pill   the chrome awake is a thinner, see-through floating pill
 *   calm   a first touch on the page sends the chrome back at once (against INTERACTION_SPEC §5, on purpose)
 */
export type Spike = 'cards' | 'x' | 'pill' | 'calm';

// Read through globalThis: swipe.ts, which asks, is also built into the worker, which has no DOM.
const g = globalThis as unknown as { localStorage?: { getItem(k: string): string | null }; document?: { documentElement: { dataset: Record<string, string> } } };
const named: string[] = (() => { try { return (g.localStorage?.getItem('tiffin.spike') ?? '').split(',').map((s) => s.trim()).filter(Boolean); } catch { return []; } })();

export const spike = (k: Spike): boolean => named.includes(k);

if (named.length && g.document) g.document.documentElement.dataset.spike = named.join(' ');

/** A page at place x (0 on stage, 1 the next to the right) as a face of a cube turning about the vertical axis, w px wide. Flat at rest (cube.ts: WebKit paints no page in a frame turned in 3D). */
export function poseX(x: number, w: number, rest: boolean): { transform: string; opacity: number; dim: number } {
  if (rest && x === 0) return { transform: 'none', opacity: 1, dim: 0 };
  const deg = Math.min(90, Math.max(-90, 90 * x)), far = Math.abs(x) >= 1;
  return { transform: `perspective(${Math.round(w * 2.4)}px) translate3d(0, 0, ${-Math.round(w / 2)}px) rotateY(${Math.round(deg * 100) / 100}deg) translate3d(0, 0, ${Math.round(w / 2)}px)`, opacity: far ? 0 : 1, dim: Math.round(50 * Math.min(1, Math.abs(x))) / 100 };
}
