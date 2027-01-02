import { useLayoutEffect, type RefObject } from 'react';
import { glide, offOf, speedOf, still } from './glide.js';
import { SPRINGS } from './motion.js';

const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
const down = (y: number): number => Math.max(0, y);
const veilOf = (el: Element): HTMLElement | null => { const v = el.previousElementSibling; return v instanceof HTMLElement && v.matches('[class*=veil]') ? v : null; };
/** The veil that goes with a likeness on its way down. */
const veils = new WeakMap<Element, HTMLElement>();

/**
 * A sheet comes up from its foot, and goes down off it however it is closed: by a press outside, its ×, Escape, Back or what it was opened for.
 * Its way out is its own likeness, which takes no touch and is told to nobody, so what is under it answers at once. Opened again before that is
 * gone, it takes its place and goes up from where it was, at the speed it had; closed while it comes, it turns round where it is.
 */
export function useFalls(panel: RefObject<HTMLElement | null>, on = true): void {
  useLayoutEffect(() => {
    const el = panel.current; if (!el || !on) return;
    const was = [...(el.parentElement?.children ?? [])].reverse().find((x) => x instanceof HTMLElement && x.dataset.falls !== undefined && x.classList[0] === el.classList[0]) as HTMLElement | undefined;
    // What it does on its way in is its style's to say where it does not come from its foot (at a desk, in the middle).
    if (!calm() && (was || /-up$/.test(getComputedStyle(el).animationName))) {
      el.style.animation = 'none'; const top = el.getBoundingClientRect().top - offOf(el)[1], from = was ? down(was.getBoundingClientRect().top - top) : innerHeight - top;
      glide(el, 'y', from, 0, SPRINGS.sheet, was ? speedOf(was) : 0, down);
      const veil = veilOf(el), old = was && veils.get(was);
      if (veil && old) { veil.style.animation = 'none'; veil.animate({ opacity: [getComputedStyle(old).opacity, '1'] }, { duration: 240, easing: 'ease-out' }); }
      if (was) { old?.remove(); still(was); was.remove(); }
    }
    return () => {
      const dy = offOf(el)[1], v = speedOf(el), h = Math.max(el.offsetHeight + 40, innerHeight - (el.getBoundingClientRect().top - dy)), at = el.parentNode; still(el);
      if (!at || dy >= el.offsetHeight * .9 || calm()) return;
      const like = el.cloneNode(true) as HTMLElement; like.inert = true; like.setAttribute('aria-hidden', 'true'); like.dataset.falls = '';
      const veil = veilOf(el); if (veil) { const c = veil.cloneNode() as HTMLElement; c.inert = true; c.setAttribute('aria-hidden', 'true'); c.dataset.falls = ''; at.appendChild(c); veils.set(like, c); const f = c.animate({ opacity: [getComputedStyle(veil).opacity, '0'] }, { duration: 240, easing: 'ease-out' }); f.onfinish = f.oncancel = () => c.remove(); }
      for (const x of ['role', 'aria-label', 'id']) like.removeAttribute(x);
      at.appendChild(like);
      // What it had been read down to, it goes with.
      const all = el.querySelectorAll('*'); like.querySelectorAll('*').forEach((x, i) => { const top = all[i]?.scrollTop; if (top) x.scrollTop = top; });
      glide(like, 'y', dy, h, SPRINGS.sheet, v, down).finished.then(() => like.remove(), () => undefined);
    };
  }, []);
}

/**
 * A screen laid over all goes as it came, a little way and into nothing: its likeness does, so what is under it answers at once. Opened again
 * before that is gone, it goes on from where its likeness was, and never by way of nothing.
 */
export function useLeaves(panel: RefObject<HTMLElement | null>, to: { x?: number; y?: number }): void {
  useLayoutEffect(() => {
    const el = panel.current; if (!el) return;
    const was = [...(el.parentElement?.children ?? [])].filter((x): x is HTMLElement => x instanceof HTMLElement && x.dataset.falls !== undefined && x.dataset.leaves === el.classList[0] + (el.classList[1] ?? ''));
    if (was.length) {
      const { opacity, transform } = getComputedStyle(was.at(-1)!); for (const x of was) x.remove();
      el.style.animation = 'none'; el.dataset.again = ''; if (!calm()) el.animate([{ opacity, transform }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' });
    }
    return () => {
      const at = el.parentNode, { opacity, transform } = getComputedStyle(el); if (!at || calm() || opacity === '0') return;
      const like = el.cloneNode(true) as HTMLElement; like.inert = true; like.setAttribute('aria-hidden', 'true'); like.dataset.falls = ''; like.dataset.leaves = el.classList[0] + (el.classList[1] ?? '');
      for (const x of ['role', 'aria-label', 'id']) like.removeAttribute(x);
      like.style.pointerEvents = 'none'; like.style.animation = 'none'; for (const x of like.querySelectorAll<HTMLElement>('*')) x.style.animation = 'none';
      at.appendChild(like);
      const all = el.querySelectorAll('*'); like.querySelectorAll('*').forEach((x, i) => { const top = all[i]?.scrollTop; if (top) x.scrollTop = top; });
      const a = like.animate([{ opacity, transform }, { opacity: 0, transform: `translate(${to.x ?? 0}px, ${to.y ?? 0}px)` }], { duration: 220, easing: 'ease-out', fill: 'forwards' }); a.onfinish = a.oncancel = () => like.remove();
    };
  }, []);
}
