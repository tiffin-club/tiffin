import { useLayoutEffect, useRef, useState, type CSSProperties, type JSX, type ReactNode } from 'react';
import { foldedStyle, pulledStyle, type Pull, type Rect } from './reader.js';

/**
 * A page opened from a card on Mine's gallery (owner 12-11): laid over the gallery, full screen. Open it lies flat; under a
 * finger it shrinks, rounds and follows it (reader.ts); closed it lies folded on the card it came from, and holds still
 * there. `snap` puts it on a card without the trip, before it opens from there.
 */
export function Reader({ open, pull, from, snap, children }: { open: boolean; pull: Pull | null; from: Rect | null; snap: boolean; children: ReactNode }): JSX.Element {
  const el = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: innerWidth, h: innerHeight });
  useLayoutEffect(() => {
    const e = el.current;
    if (!e) return;
    const read = (): void => setSize((o) => (o.w === e.clientWidth && o.h === e.clientHeight ? o : { w: e.clientWidth, h: e.clientHeight }));
    read();
    const ro = new ResizeObserver(read); ro.observe(e);
    return () => ro.disconnect();
  }, []);
  const s = open ? (pull ? pulledStyle(pull, size) : { transform: 'translate(0px, 0px) scale(1)', radius: 0, p: 0 }) : { ...foldedStyle(from, size), p: 1 };
  return <div className="reader" ref={el} data-open={open ? '' : undefined} data-pulling={open && pull ? '' : undefined} data-snap={snap ? '' : undefined} inert={!open}
    style={{ transform: s.transform, borderRadius: s.radius, '--p': s.p } as CSSProperties}>{children}</div>;
}
