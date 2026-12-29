import { feel } from './feel.js';
import { ENOUGH, isPull, LIFT_MS, pulled, turnsOf, VEIL_MS } from './pulling.js';

/*
 * Pulled down from its top, the list is asked for again. The list goes down under the finger, heavier the further it goes, and
 * holds for a moment where it is enough; in the room over it tiffin's umbrella opens, half as fast, for it stands further off.
 * Let go, the list goes back at once, and no room is held open: the pictures themselves lie under frosted glass until the works
 * are in, and a light goes down over them, one after another, and takes the glass along.
 */

const PICTURES = '.slot, .pile-front, .mtile', still = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms: number): Promise<void> => new Promise((r) => { setTimeout(r, ms); });

/** What a face scrolls, the first of these that is there: with no works in it yet, what stands in their place. */
export const listOn = (face: ParentNode, of: readonly string[]): HTMLElement | null => { for (const s of of) { const e = face.querySelector<HTMLElement>(s); if (e) return e; } return null; };

/** On the face that holds the list (`list` finds its scroller) and `mark`, what opens over it. `renew` is the same without a finger; true where it began. */
export function pulls(face: HTMLElement, mark: HTMLElement, list: () => HTMLElement | null, /** Asks for them again. */ again: () => Promise<unknown>): { renew: () => boolean; off: () => void } {
  let y = 0, v = 0, to = 0, frame = 0, last = 0, held = false, ready = false, busy = false, from: { x: number; y: number; d: number } | null = null, el: HTMLElement | null = null;
  const lay = (): void => {
    if (el) el.style.transform = y > .1 ? `translate3d(0, ${y.toFixed(2)}px, 0)` : '';
    const p = Math.min(1, y / ENOUGH);
    mark.style.setProperty('--p', String(ready ? 1 : p * .82)); mark.style.transform = `translate3d(-50%, ${(y * .5).toFixed(2)}px, 0) scale(${(.72 + p * .28).toFixed(3)})`; mark.style.opacity = String(Math.max(0, Math.min(1, (y - 14) / 34)));
  };
  /** Under the finger it is there within a frame or two; let go, it flows back and stops, without a bounce. */
  const step = (t: number): void => {
    let dt = Math.min(.2, (t - last) / 1000); last = t; const w = held ? 60 : 13;
    while (dt > 0) { const s = Math.min(.004, dt); v += (-w * w * (y - to) - 2 * w * v) * s; y += v * s; dt -= s; }
    if (Math.abs(y - to) < .2 && Math.abs(v) < 4) { y = to; v = 0; lay(); frame = 0; return; }
    lay(); frame = requestAnimationFrame(step);
  };
  const go = (n: number): void => { to = n; if (still() && !held) { y = n; v = 0; lay(); return; } if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); } };

  const seen = (box: HTMLElement): HTMLElement[] => { const f = box.getBoundingClientRect(); return [...box.querySelectorAll<HTMLElement>(PICTURES)].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 40 && r.bottom > f.top && r.top < Math.min(f.bottom, innerHeight); }); };
  const veil = (e: HTMLElement, at: boolean): HTMLElement => { const i = document.createElement('i'); i.className = 'renew'; i.ariaHidden = 'true'; if (at) i.dataset.on = ''; i.append(document.createElement('b'), document.createElement('u')); e.append(i); return i; };
  const renew = (): boolean => {
    const box = list(); if (busy || !box) return false;
    busy = true; box.ariaBusy = 'true';
    for (const e of seen(box)) veil(e, false);
    // One that comes in, or is drawn anew in another place, is under the glass from its first frame.
    const comes = new MutationObserver(() => { for (const e of seen(box)) if (!e.querySelector(':scope > .renew')) veil(e, true); }); comes.observe(box, { childList: true, subtree: true });
    void Promise.all([again().catch(() => undefined), wait(VEIL_MS)]).then(async () => {
      await new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); });
      comes.disconnect(); const now = seen(box), turns = turnsOf(now.map((e) => e.getBoundingClientRect().top));
      now.forEach((e, n) => { const i = e.querySelector<HTMLElement>(':scope > .renew') ?? veil(e, true); i.style.setProperty('--at', `${turns[n]!}ms`); i.dataset.lifts = ''; });
      await wait(LIFT_MS + Math.max(0, ...turns));
      box.querySelectorAll('.renew').forEach((i) => i.remove()); box.ariaBusy = null; busy = false;
    });
    return true;
  };

  const down = (e: TouchEvent): void => {
    from = null; if (busy || e.touches.length !== 1) return;
    const box = list(), at = e.target as Element;
    if (!box || box.closest('[inert]') || !box.contains(at) || box.scrollTop > 0) return;
    if (el !== box) el = box;
    from = { x: e.touches[0]!.clientX, y: e.touches[0]!.clientY, d: 0 };
  };
  const move = (e: TouchEvent): void => {
    if (!from) return;
    if (e.touches.length !== 1) { up(); return; }
    const t = e.touches[0]!, dx = t.clientX - from.x, dy = t.clientY - from.y;
    // A slow finger's first steps are kept from the browser as well: once it scrolls, none of the rest can be had.
    if (!held) { const is = isPull(dx, dy); if (is === null) { if (dy > 0 && dy > Math.abs(dx) && e.cancelable) e.preventDefault(); return; } if (!is || el!.scrollTop > 0 || !e.cancelable) { from = null; return; } held = true; from.y = t.clientY; face.dataset.pull = ''; }
    e.preventDefault();
    from.d = Math.max(0, t.clientY - from.y); const n = pulled(from.d);
    if ((n >= ENOUGH) !== ready) { ready = n >= ENOUGH; if (ready) feel('give'); }
    go(n);
  };
  const up = (e?: Event): void => {
    if (!from) return; const was = held, yes = ready && e?.type === 'touchend'; from = null; held = false;
    if (!was) return;
    ready = false; delete face.dataset.pull; go(0); if (yes) renew();
  };
  face.addEventListener('touchstart', down, { passive: true }); face.addEventListener('touchmove', move, { passive: false });
  face.addEventListener('touchend', up); face.addEventListener('touchcancel', up);
  return { renew, off: () => {
    cancelAnimationFrame(frame); if (el) el.style.transform = '';
    face.removeEventListener('touchstart', down); face.removeEventListener('touchmove', move); face.removeEventListener('touchend', up); face.removeEventListener('touchcancel', up);
  } };
}
