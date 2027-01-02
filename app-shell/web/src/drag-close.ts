import { useEffect, useRef, type RefObject } from 'react';
import { glide, offOf, speedOf, still as stop } from './glide.js';
import { SPRINGS } from './motion.js';
import { letGo, mayDrag, released } from './sheet.js';

/** Drag `panel` down to close it, unless it is `fixed` (a column beside the stage). A touch on `list` drags only where `mayDrag` says; a field keeps its touch. */
export function useDragToClose(panel: RefObject<HTMLElement | null>, list: RefObject<HTMLElement | null>, onClose: () => void, fixed = false): void {
  // The latest onClose, read when the sheet is let go: a parent that draws again mid-drag must not restart the drag.
  const shut = useRef(onClose); shut.current = onClose;
  useEffect(() => {
    const el = panel.current;
    if (!el || fixed) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    let x0 = 0, y0 = 0, can = false, on = false, dy = 0, pts: [number, number][] = [], scrolledAt = -Infinity, done = 0;
    const scrolled = (e: Event): void => { scrolledAt = e.timeStamp; };
    const put = (px: number): void => { el.style.translate = px ? `0 ${px}px` : ''; };
    /** Caught on its way, it stays where it is caught. */
    const caught = (): number => { const y = speedOf(el) || el.style.translate ? Math.max(0, offOf(el)[1]) : 0; clearTimeout(done); stop(el); put(y); return y; };
    const start = (e: TouchEvent): void => {
      const t = e.target as Element, l = list.current;
      // Its handle has it, on the way between its two places (raise.ts).
      if (el.dataset.raises !== undefined) { can = false; dy = 0; return; }
      if (e.touches.length !== 1 || t.closest('input, textarea, [contenteditable], .c-menu')) { can = false; return; }
      const held = caught(); x0 = e.touches[0]!.clientX; y0 = e.touches[0]!.clientY - held; dy = held; on = false; pts = [[e.timeStamp, y0 + held]];
      can = held > 0 || !l || !l.contains(t) || mayDrag(l.scrollTop, scrolledAt, e.timeStamp);
    };
    const move = (e: TouchEvent): void => {
      if (!can) return;
      const y = e.touches[0]!.clientY, d = y - y0;
      if (!on) {
        if (d < -6 || Math.abs(e.touches[0]!.clientX - x0) > Math.max(6, d)) { can = false; return; } // Up, or along a row of it.
        if (d <= 6) return;
        on = true; el.dataset.drag = ''; el.style.animation = 'none'; // Its way in is over: let go, it does not come up again.
        getSelection()?.removeAllRanges();
      }
      if (e.cancelable) e.preventDefault();
      dy = Math.max(0, d);
      pts.push([e.timeStamp, y]);
      while (pts.length > 2 && e.timeStamp - pts[0]![0] > 100) pts.shift();
      put(dy);
    };
    const end = (e: TouchEvent, cancel = false): void => {
      // Touched on its way and not moved, it goes on to its place.
      const drawn = on; if (!on) { can = false; if (!dy || el.dataset.raises !== undefined) return; }
      on = false; can = false; delete el.dataset.drag;
      const a = pts[0]!, b = pts[pts.length - 1]!, v = e.timeStamp - b[0] > 160 ? 0 : (b[1] - a[1]) / Math.max(16, b[0] - a[0]);
      const close = drawn && !cancel && released(dy, v, el.offsetHeight) === 'close';
      if (still.matches) { put(0); if (close) shut.current(); return; }
      const w = letGo(dy, v, el.offsetHeight, close);
      put(close ? el.offsetHeight : 0); glide(el, 'y', dy, close ? el.offsetHeight : 0, SPRINGS.sheet, v * 1000, (y) => Math.max(0, y));
      if (close) done = window.setTimeout(() => shut.current(), w.gone);
    };
    const up = (e: TouchEvent): void => end(e);
    const lost = (e: Event): void => end(e as TouchEvent, true);
    const l = list.current;
    l?.addEventListener('scroll', scrolled, { passive: true });
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', up);
    el.addEventListener('touchcancel', lost);
    return () => {
      clearTimeout(done);
      l?.removeEventListener('scroll', scrolled);
      el.removeEventListener('touchstart', start);
      el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', up);
      el.removeEventListener('touchcancel', lost);
    };
  }, [panel, list]);
}
