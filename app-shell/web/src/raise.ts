import { useRef, type PointerEvent, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { offOf, still } from './glide.js';
import { SPRINGS, stepsOf, way } from './motion.js';
import { goesUp } from './sheet.js';

/**
 * The handle of a sheet with two places: it goes up with the finger, 1:1, and let go takes the nearer place, or the one it was flicked
 * to. The sheet is laid out as it is high and moved down by transform alone, its foot moved back up as much, so nothing is laid out on the way.
 */
export function useRaise(panel: RefObject<HTMLElement | null>, high: boolean, setHigh: (yes: boolean) => void, onLow: () => void): { onPointerDown: (e: PointerEvent<HTMLElement>) => void; onPointerMove: (e: PointerEvent) => void; onPointerUp: (e: PointerEvent) => void; onPointerCancel: () => void; onClick: () => void } {
  const at = useRef({ y0: 0, held: false, moved: false, all: 0, /** How far under its low place it was taken up, on its way in. */ under: 0, gap: 0, pts: [] as [number, number][], runs: [] as Animation[] }).current;
  const foot = (): HTMLElement | null => panel.current?.querySelector<HTMLElement>('.c-compose') ?? null;
  const put = (gap: number): void => { at.gap = gap; const el = panel.current, f = foot(); if (el) el.style.translate = gap ? `0 ${gap}px` : ''; if (f) f.style.translate = gap ? `0 ${-gap}px` : ''; };
  const halt = (): void => { const el = panel.current, going = at.runs.length > 0 && el; if (going) { const y = parseFloat(getComputedStyle(el).translate.split(' ')[1] ?? '0') || 0; for (const r of at.runs) { r.onfinish = null; r.cancel(); } at.runs = []; put(y); } };
  const lift = (): void => { const el = panel.current; if (!el) return; const low = el.offsetTop; at.under = Math.max(0, offOf(el)[1]); still(el); el.style.animation = 'none'; el.dataset.raises = ''; flushSync(() => setHigh(true)); at.all = Math.max(0, low - el.offsetTop); put(at.all + at.under); };
  const settle = (up: boolean, v = 0): void => {
    const el = panel.current, f = foot(), from = at.gap, to = up ? 0 : at.all, end = (): void => { at.runs = []; delete el?.dataset.raises; if (!up) { onLow(); flushSync(() => setHigh(false)); } put(0); };
    if (!el || from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) return end();
    const { ms } = SPRINGS.sheet, ys = stepsOf(way(from, to, SPRINGS.sheet, v * 1000), to, ms).map((y) => Math.max(0, y));
    el.dataset.raises = ''; put(to); at.runs = [el.animate({ translate: ys.map((y) => `0 ${y}px`) }, ms), ...(f ? [f.animate({ translate: ys.map((y) => `0 ${-y}px`) }, ms)] : [])]; at.runs[0]!.onfinish = end;
  };
  const letGo = (e?: PointerEvent): void => {
    if (!at.held) return; at.held = false; if (!at.moved) return;
    const a = at.pts[0]!, b = at.pts.at(-1)!, v = !e || e.timeStamp - b[0] > 160 ? 0 : (b[1] - a[1]) / Math.max(16, b[0] - a[0]);
    settle(goesUp(at.gap, v, at.all), v);
  };
  return {
    // Down from its high place it is the whole sheet's drag (drag-close.ts).
    onPointerDown: (e) => { at.moved = false; if (high && !at.runs.length) return; halt(); at.held = true; at.y0 = e.clientY - (high ? at.gap - at.all : 0); at.pts = [[e.timeStamp, e.clientY]]; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* a pointer already up */ } },
    onPointerMove: (e) => {
      if (!at.held) return; const d = at.y0 - e.clientY;
      if (!at.moved) { if (d < -6 && !at.gap) { at.held = false; return; } if (Math.abs(d) <= 6) return; at.moved = true; if (!high) lift(); }
      at.pts.push([e.timeStamp, e.clientY]); while (at.pts.length > 2 && e.timeStamp - at.pts[0]![0] > 100) at.pts.shift();
      put(Math.max(0, Math.min(at.all, at.all - d) + at.under));
    },
    onPointerUp: (e) => letGo(e), onPointerCancel: () => letGo(),
    onClick: () => { if (at.moved) { at.moved = false; return; } if (high) { const el = panel.current; if (!at.all && el) { flushSync(() => setHigh(false)); const low = el.offsetTop; flushSync(() => setHigh(true)); at.all = Math.max(0, low - el.offsetTop); } put(at.gap); settle(false); } else { lift(); settle(true); } },
  };
}
