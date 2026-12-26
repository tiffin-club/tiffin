import { useLayoutEffect, useState, type CSSProperties, type RefObject } from 'react';

/*
 * The liquid-glass focus lens: one element that glides from tile to tile as the D-pad moves, instead of each tile drawing
 * its ring where it stands. It is placed on the focused element's layout box by a GPU-composited transform only (never by
 * layout), and eased with the app's own curve (cubic-bezier(.22,1,.36,1)), so the ring flows like a drop of glass over the
 * shelf. Measured from offsetLeft/offsetTop (which ignore transforms), so the tile's own 1.04 scale never feeds back in.
 */
export function useFocusLens(track: RefObject<HTMLElement | null>, selector: string, tick: unknown, scale = 1.04): CSSProperties | undefined {
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = track.current;
    if (!el) return;
    const measure = (): void => {
      const at = el.querySelector<HTMLElement>(selector);
      if (!at) { setBox((b) => (b ? null : b)); return; }
      const w = at.offsetWidth, h = at.offsetHeight;
      const x = at.offsetLeft - (w * (scale - 1)) / 2, y = at.offsetTop - (h * (scale - 1)) / 2;
      setBox((b) => (b && b.x === x && b.y === y && b.w === w && b.h === h ? b : { x, y, w, h }));
    };
    measure();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    addEventListener('resize', measure);
    return () => { ro?.disconnect(); removeEventListener('resize', measure); };
  }, [track, selector, tick, scale]);
  if (!box) return undefined;
  return {
    width: box.w * scale, height: box.h * scale,
    transform: `translate3d(${box.x}px, ${box.y}px, 0) scale(1)`,
    opacity: 1,
  };
}
