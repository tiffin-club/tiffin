import { useEffect, useRef, type RefObject } from 'react';
import { mayDrag, released, SETTLE_MS } from './sheet.js';

/** Drag `panel` down to close it, unless it is `fixed` (a column beside the stage). A touch on `list` drags only where `mayDrag` says; a field keeps its touch. */
export function useDragToClose(panel: RefObject<HTMLElement | null>, list: RefObject<HTMLElement | null>, onClose: () => void, fixed = false): void {
  // The latest onClose, read when the sheet is let go: a parent that draws again mid-drag must not restart the drag.
  const shut = useRef(onClose); shut.current = onClose;
  useEffect(() => {
    const el = panel.current;
    if (!el || fixed) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    let y0 = 0, can = false, on = false, dy = 0, pts: [number, number][] = [], scrolledAt = -Infinity, done = 0;
    const scrolled = (e: Event): void => { scrolledAt = e.timeStamp; };
    const put = (px: number): void => { el.style.translate = px ? `0 ${px}px` : ''; };
    const start = (e: TouchEvent): void => {
      const t = e.target as Element, l = list.current;
      if (e.touches.length !== 1 || t.closest('input, textarea, [contenteditable], .c-menu')) { can = false; return; }
      y0 = e.touches[0]!.clientY; dy = 0; on = false; pts = [[e.timeStamp, y0]];
      can = !l || !l.contains(t) || mayDrag(l.scrollTop, scrolledAt, e.timeStamp);
      delete el.dataset.settle;
    };
    const move = (e: TouchEvent): void => {
      if (!can) return;
      const y = e.touches[0]!.clientY, d = y - y0;
      if (!on) {
        if (d < -6) { can = false; return; }
        if (d <= 6) return;
        on = true; el.dataset.drag = '';
        getSelection()?.removeAllRanges();
      }
      if (e.cancelable) e.preventDefault();
      dy = Math.max(0, d);
      pts.push([e.timeStamp, y]);
      while (pts.length > 2 && e.timeStamp - pts[0]![0] > 100) pts.shift();
      put(dy);
    };
    const end = (e: TouchEvent, cancel = false): void => {
      if (!on) { can = false; return; }
      on = false; can = false; delete el.dataset.drag;
      const a = pts[0]!, b = pts[pts.length - 1]!, v = e.timeStamp - b[0] > 160 ? 0 : (b[1] - a[1]) / Math.max(16, b[0] - a[0]);
      const close = !cancel && released(dy, v, el.offsetHeight) === 'close';
      if (still.matches) { put(0); if (close) shut.current(); return; }
      el.dataset.settle = '';
      put(close ? el.offsetHeight : 0);
      if (close) done = window.setTimeout(() => shut.current(), SETTLE_MS);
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
