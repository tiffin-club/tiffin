/*
 * What a press does to anything: it goes in by four pixels, whatever its size, and is back as soon as it is let go, never past where it
 * was. The size is measured as it is pressed (--gx, --gy); the way in and out is the style's own (styles.css :active), so nothing is
 * laid out anew and nothing here runs while it moves. Over a work that is played it is a spring's (PLAYED).
 */
import { way, type Spring } from './motion.js';

export const PRESS = { stiffness: 1600, px: 4, ms: 190 } as const;
/** How much of itself something of this size keeps under a press. */
export const givesAt = (w: number, h: number): [number, number] => [1 - PRESS.px / Math.max(48, w), 1 - PRESS.px / Math.max(48, h)];
/** The spring, damped just enough never to go past (0 to 1). */
export const goesIn = (ms: number): number => { const q = Math.sqrt(PRESS.stiffness) * ms / 1000; return 1 - (1 + q) * Math.exp(-q); };
/** The same as the style reads it. */
export const pressEase = (n = 12): string => `linear(${Array.from({ length: n + 1 }, (_, i) => (i === n ? 1 : +goesIn(PRESS.ms * i / n).toFixed(3))).join(', ')})`;

/** Over a work that is played (owner 2027-01-02): in further and at once, and let go it comes back past its size once, by three hundredths, and rests. */
export const PLAYED: Spring & { ms: number; in: number } = { stiffness: 520, damping: 19, ms: 480, in: .88 };
export const springsBack = (ms: number): number => way(0, 1, PLAYED).at(ms);
export const springEase = (n = 24): string => `linear(${Array.from({ length: n + 1 }, (_, i) => (i === n ? 1 : +springsBack(PLAYED.ms * i / n).toFixed(3))).join(', ')})`;

/** Every button and link of the app is measured as it is pressed: the glass it is drawn as, where it is drawn on a part of itself or shares one with others. */
export function presses(root: Document): void {
  if (globalThis.CSS?.supports('transition-timing-function', 'linear(0, 1)')) { root.documentElement.style.setProperty('--press', pressEase()); root.documentElement.style.setProperty('--give', springEase()); }
  root.addEventListener('pointerdown', (e) => {
    const b = (e.target as Element | null)?.closest?.<HTMLElement>('button, a, [role="button"], .tap'); if (!b) return;
    const on = b.closest<HTMLElement>('.tabs') ?? b.querySelector<HTMLElement>(':scope > i') ?? b, [x, y] = givesAt(on.offsetWidth || b.offsetWidth, on.offsetHeight || b.offsetHeight);
    const to = on.matches('.tabs') ? on : b; to.style.setProperty('--gx', x.toFixed(4)); to.style.setProperty('--gy', y.toFixed(4));
  }, { capture: true, passive: true });
}
