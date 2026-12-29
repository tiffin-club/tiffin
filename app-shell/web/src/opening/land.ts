import { archAt, between, cardAt, inside } from './arch.js';
import { swish } from './cuts.js';
import type { Spot } from './view.js';

/*
 * The app's opening goes over into the Lounge: the picture of its first work stands in the place of the last objet, in its outline,
 * and opens out into its own card, wherever that is on this screen; the floor under it gives way to the Lounge meanwhile. A
 * press goes through to the Lounge all the while, and ends it.
 */
/** It stands in the outline for a beat, then opens (s). */
const BEAT = .12, OPEN = .52, /** The floor has given way (s). */ CLEAR = .30, /** The card itself comes through (ms). */ OVER_MS = 140;

/** The card, where it is what is seen there: nothing over it, and whole enough on the screen. */
export function seen(card: HTMLElement | null): HTMLElement | null {
  const r = card?.getBoundingClientRect(); if (!card || !r?.width || !r.height) return null;
  const x = r.left + r.width / 2, y = Math.min(innerHeight - 8, r.top + r.height / 3);
  return y > r.top && document.elementsFromPoint(x, y).find((e) => !e.closest('#opening'))?.closest('[data-lead]') === card ? card : null;
}

/** The picture a card shows, where it shows one. */
export const pictureIn = (background: string): string | undefined => /url\("(.*?)"\)/.exec(background)?.[1];
/** It has come already: opened out of nothing, the outline would be an empty one. */
export function come(url: string | undefined): boolean { if (!url) return false; const i = new Image(); i.src = url; return i.complete && i.naturalWidth > 0; }

/** The same picture as a card shows, lying in it the same way, to be opened out into it. */
export function likeOf(look: CSSStyleDeclaration): HTMLElement {
  const pic = document.createElement('div');
  Object.assign(pic.style, { position: 'absolute', left: '0', top: '0', transformOrigin: '0 0', background: look.backgroundColor, backgroundImage: look.backgroundImage, backgroundRepeat: 'no-repeat', backgroundSize: look.backgroundSize === '0px 0px' ? 'cover' : look.backgroundSize, backgroundPosition: look.backgroundPosition });
  return pic;
}
/** That picture so far on its way (0 to 1, eased here) from the outline of the objet that stood at `from` to the card at x, y, w by h with corners of r. */
export function lay(pic: HTMLElement, from: Spot, u: number, { x, y, w, h, r }: { x: number; y: number; w: number; h: number; r: number }): void {
  const A = archAt(from.x - x, from.y - y, from.u * 1.07), at = inside(u <= 0 ? A : between(A, cardAt(w, h, r), swish(u)), w, h);
  Object.assign(pic.style, { width: w + 'px', height: h + 'px', transform: `translate(${(x + at.x).toFixed(2)}px,${(y + at.y).toFixed(2)}px) scale(${at.s.toFixed(4)})`, clipPath: u >= 1 ? `inset(0 round ${r}px)` : at.clip });
}

/** The floor under the opening, made to give way to the Lounge: so long after it began to (s). What stands on it does not go with it, nor the name: the header's own is under that. */
export function floorOf(box: HTMLElement): (t: number) => void {
  const floor = document.createElement('div'); floor.style.cssText = `position:absolute;inset:0;background:${getComputedStyle(box).backgroundColor}`;
  box.prepend(floor); box.style.background = 'none';
  return (t) => { floor.style.opacity = String((1 - Math.min(1, Math.max(0, t / CLEAR))) ** 2); };
}
/** Goes over from `from` into the first card (App.tsx says which), then `done`; where either is not to be seen, the opening only fades. */
export function land(box: HTMLElement, from: Spot | null, lead: HTMLElement | null, done: () => void): void {
  box.style.pointerEvents = 'none';
  const card = from && seen(lead), face = card?.querySelector<HTMLElement>('.card'), look = face && getComputedStyle(face);
  const fade = (ms: number): void => { box.animate({ opacity: [1, 0] }, { duration: ms, easing: 'ease-out', fill: 'forwards' }).finished.then(done, done); };
  if (!card || !look || !from || !come(pictureIn(look.backgroundImage))) { fade(240); return; }
  const pic = likeOf(look), root = document.documentElement;
  const clear = floorOf(box); box.append(pic); box.querySelector('canvas')?.remove(); root.dataset.lands = '';
  const radius = parseFloat(getComputedStyle(card).borderTopLeftRadius) || 0, ways = ['pointerdown', 'keydown', 'wheel'] as const, t0 = performance.now();
  let raf = 0, over = false;
  const end = (): void => { if (over) return; over = true; cancelAnimationFrame(raf); for (const w of ways) removeEventListener(w, end, true); delete root.dataset.lands; done(); };
  for (const w of ways) addEventListener(w, end, { capture: true, passive: true });
  const step = (): void => {
    const t = (performance.now() - t0) / 1000, u = (t - BEAT) / OPEN, r = card.getBoundingClientRect();
    if (!card.isConnected || !r.width) { end(); return; }
    clear(t - BEAT);
    lay(pic, from, u, { x: r.left, y: r.top, w: r.width, h: r.height, r: radius });
    if (u < 1) { raf = requestAnimationFrame(step); return; }
    // The card is under it, the same to the point: what stands on it, and what plays in it, comes through.
    delete root.dataset.lands; pic.animate({ opacity: [1, 0] }, { duration: OVER_MS, easing: 'ease-out', fill: 'forwards' }).finished.then(end, end);
  };
  step();
}
