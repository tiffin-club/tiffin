import { useLayoutEffect, type RefObject } from 'react';
import { letGo } from './sheet.js';

/**
 * A sheet goes down off its foot however it is closed: by a press outside, its ×, Escape, Back or what it was opened for. Its way out is its
 * own likeness, which takes no touch and is told to nobody, so what is under it answers at once. Let go by the hand (drag-close.ts) it is off already.
 */
export function useFalls(panel: RefObject<HTMLElement | null>, ms?: number, on = true): void {
  useLayoutEffect(() => {
    const el = panel.current; if (!el || !on) return;
    return () => {
      const by = getComputedStyle(el).translate.split(' ')[1], dy = parseFloat(by ?? '0') || 0, h = el.offsetHeight + 40, at = el.parentNode;
      if (!at || dy >= el.offsetHeight * .9 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const like = el.cloneNode(true) as HTMLElement; like.inert = true; like.setAttribute('aria-hidden', 'true'); like.dataset.falls = '';
      const veil = el.previousElementSibling; if (veil?.matches('[class*=veil]') && at === veil.parentNode) { const v = veil.cloneNode() as HTMLElement; v.inert = true; v.setAttribute('aria-hidden', 'true'); v.dataset.falls = ''; at.appendChild(v); const f = v.animate({ opacity: [1, 0] }, { duration: 240, easing: 'ease-out' }); f.onfinish = f.oncancel = () => v.remove(); }
      for (const x of ['role', 'aria-label', 'id']) like.removeAttribute(x);
      at.appendChild(like);
      // What it had been read down to, it goes with.
      const was = el.querySelectorAll('*'); like.querySelectorAll('*').forEach((x, i) => { const top = was[i]?.scrollTop; if (top) x.scrollTop = top; });
      const w = letGo(dy, 0, h, true), all = ms ?? w.ms;
      const goes = ms ? like.animate({ translate: [`0 ${dy}px`, `0 ${h}px`] }, { duration: all, easing: 'cubic-bezier(.32, .72, 0, 1)' }) : like.animate({ translate: w.steps.map((y) => `0 ${y}px`) }, { duration: all });
      goes.onfinish = goes.oncancel = () => like.remove();
    };
  }, []);
}
