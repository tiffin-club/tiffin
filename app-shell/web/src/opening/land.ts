import { archAt, between, cardAt, inside } from './arch.js';
import { swish } from './cuts.js';

/*
 * The app's opening goes over into the Lounge: the picture of its first work stands in the place of the last objet, in its outline,
 * and opens out into its own card, wherever that is on this screen; the floor under it gives way to the Lounge meanwhile. A
 * press goes through to the Lounge all the while, and ends it.
 */
/** Where the objet stands: the middle of its foot, and how many points of the screen one of its own size is. */
export interface Spot { x: number; y: number; u: number }
/** It stands in the outline for a beat, then opens (s). */
const BEAT = .12, OPEN = .52, /** The floor has given way (s). */ CLEAR = .30, /** The card itself comes through (ms). */ OVER_MS = 140;

/** The card, where it is what is seen there: nothing over it, and whole enough on the screen. */
function seen(card: HTMLElement | null): HTMLElement | null {
  const r = card?.getBoundingClientRect(); if (!card || !r?.width || !r.height) return null;
  const x = r.left + r.width / 2, y = Math.min(innerHeight - 8, r.top + r.height / 3);
  return y > r.top && document.elementsFromPoint(x, y).find((e) => !e.closest('#opening'))?.closest('[data-lead]') === card ? card : null;
}

/** It has come already: opened out of nothing, the outline would be an empty one. */
function come(url: string | undefined): boolean { if (!url) return false; const i = new Image(); i.src = url; return i.complete && i.naturalWidth > 0; }

/** Goes over from `from` into the first card (App.tsx says which), then `done`; where either is not to be seen, the opening only fades. */
export function land(box: HTMLElement, from: Spot | null, lead: HTMLElement | null, done: () => void): void {
  box.style.pointerEvents = 'none';
  const card = from && seen(lead), face = card?.querySelector<HTMLElement>('.card'), look = face && getComputedStyle(face);
  const fade = (ms: number): void => { box.animate({ opacity: [1, 0] }, { duration: ms, easing: 'ease-out', fill: 'forwards' }).finished.then(done, done); };
  if (!card || !look || !from || !come(/url\("(.*?)"\)/.exec(look.backgroundImage)?.[1])) { fade(240); return; }
  const pic = document.createElement('div'), root = document.documentElement;
  Object.assign(pic.style, { position: 'absolute', left: '0', top: '0', transformOrigin: '0 0', background: look.backgroundColor, backgroundImage: look.backgroundImage, backgroundRepeat: 'no-repeat', backgroundSize: look.backgroundSize === '0px 0px' ? 'cover' : look.backgroundSize, backgroundPosition: look.backgroundPosition });
  // The floor gives way; the picture does not, nor the name: the header's own is under it.
  const floor = document.createElement('div'); floor.style.cssText = `position:absolute;inset:0;background:${getComputedStyle(box).backgroundColor}`;
  box.replaceChildren(floor, ...box.querySelectorAll('.name'), pic); box.style.background = 'none'; root.dataset.lands = '';
  const radius = parseFloat(getComputedStyle(card).borderTopLeftRadius) || 0, ways = ['pointerdown', 'keydown', 'wheel'] as const, t0 = performance.now();
  let raf = 0, over = false;
  const end = (): void => { if (over) return; over = true; cancelAnimationFrame(raf); for (const w of ways) removeEventListener(w, end, true); delete root.dataset.lands; done(); };
  for (const w of ways) addEventListener(w, end, { capture: true, passive: true });
  const step = (): void => {
    const t = (performance.now() - t0) / 1000, u = (t - BEAT) / OPEN, r = card.getBoundingClientRect(), A = archAt(from.x - r.left, from.y - r.top, from.u * 1.07), e = swish(u);
    if (!card.isConnected || !r.width) { end(); return; }
    floor.style.opacity = String((1 - Math.min(1, Math.max(0, (t - BEAT) / CLEAR))) ** 2);
    const P = u <= 0 ? A : between(A, cardAt(r.width, r.height, radius), e), at = inside(P, r.width, r.height);
    Object.assign(pic.style, { width: r.width + 'px', height: r.height + 'px', transform: `translate(${(r.left + at.x).toFixed(2)}px,${(r.top + at.y).toFixed(2)}px) scale(${at.s.toFixed(4)})`, clipPath: u >= 1 ? `inset(0 round ${radius}px)` : at.clip });
    if (u < 1) { raf = requestAnimationFrame(step); return; }
    // The card is under it, the same to the point: what stands on it, and what plays in it, comes through.
    delete root.dataset.lands; pic.animate({ opacity: [1, 0] }, { duration: OVER_MS, easing: 'ease-out', fill: 'forwards' }).finished.then(end, end);
  };
  step();
}
