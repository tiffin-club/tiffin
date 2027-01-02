import { useRef, type JSX, type PointerEvent } from 'react';
import { turnsOn } from './sheet.js';

/** How far its glass goes, in px, and how far a finger moves before it is a drag and no press. */
const GOES = 20, SLOP = 4;

/**
 * The app's one switch: a groove with a piece of glass in it. It stands in a button that is the switch (role, state, name) and turns with
 * it; a finger on the glass also takes it across, and let go it stays on the side it is on.
 */
export function Switch(): JSX.Element {
  const held = useRef<{ x: number; from: number; at: number; moved: boolean; pts: [number, number][] } | null>(null), dragged = useRef(false);
  const say = (el: HTMLElement): HTMLElement | null => el.closest<HTMLElement>('[role="switch"]');
  const down = (e: PointerEvent<HTMLSpanElement>): void => {
    dragged.current = false; if (!e.isPrimary || e.button) return;
    const on = say(e.currentTarget)?.getAttribute('aria-checked') === 'true' ? 1 : 0;
    held.current = { x: e.clientX, from: on, at: on, moved: false, pts: [[e.timeStamp, e.clientX]] };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* a pointer already up */ }
  };
  const move = (e: PointerEvent<HTMLSpanElement>): void => {
    const h = held.current; if (!h) return; const d = e.clientX - h.x;
    if (!h.moved && Math.abs(d) <= SLOP) return;
    h.moved = true; h.pts.push([e.timeStamp, e.clientX]); while (h.pts.length > 2 && e.timeStamp - h.pts[0]![0] > 100) h.pts.shift();
    h.at = Math.min(1, Math.max(0, h.from + d / GOES)); e.currentTarget.dataset.drag = ''; e.currentTarget.style.setProperty('--at', String(h.at));
  };
  const up = (e: PointerEvent<HTMLSpanElement>, lost = false): void => {
    const h = held.current, el = e.currentTarget; held.current = null; if (!h?.moved) return;
    const a = h.pts[0]!, b = h.pts.at(-1)!, v = e.timeStamp - b[0] > 100 ? 0 : (b[1] - a[1]) / Math.max(16, b[0] - a[0]) / GOES;
    delete el.dataset.drag; el.style.removeProperty('--at'); dragged.current = true;
    if (!lost && turnsOn(h.at, v) !== (h.from === 1)) say(el)?.click();
  };
  // The press that ends a drag has been answered already.
  return <span className="switch" aria-hidden="true" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={(e) => up(e, true)}
    onClick={(e) => { if (dragged.current) { dragged.current = false; e.stopPropagation(); } }}><i /></span>;
}
