import { useEffect, useRef, type CSSProperties, type JSX, type PointerEvent as Press } from 'react';
import { GitHub, Out } from './icons.js';

/** An open source project, and how many works of the Lounge stand on it; not said, it is only a way to GitHub. */
export interface Source { name: string; url: string; works?: number }
const HELD_MS = 460, DRIFT = 10;

/**
 * An open source project by its name, and how many works stand on it here: a press opens them, and one held as long as GitHub takes to be
 * meant opens its page there, as the finger lifts (a browser lets no page be opened by a clock). A work's own code has no page here, and a press goes there.
 */
export function SourceName({ b, n, onSource }: { b: Source; n: number; onSource?: (b: Source) => void }): JSX.Element {
  const stop = useRef<(() => void) | null>(null), was = useRef(false), here = b.works !== undefined && Boolean(onSource);
  useEffect(() => () => stop.current?.(), []);
  const down = (e: Press<HTMLAnchorElement>): void => {
    was.current = false; if (!here || e.button) return;
    const { clientX: x, clientY: y, pointerId: id, timeStamp } = e, off = (): void => { removeEventListener('pointermove', moved); removeEventListener('pointerup', up); removeEventListener('pointercancel', off); stop.current = null; };
    const moved = (m: PointerEvent): void => { if (m.pointerId === id && Math.hypot(m.clientX - x, m.clientY - y) > DRIFT) off(); };
    const up = (m: PointerEvent): void => { if (m.pointerId !== id) return; off(); if (m.timeStamp - timeStamp < HELD_MS) return; was.current = true; open(b.url, '_blank', 'noopener,noreferrer'); };
    stop.current?.(); stop.current = off; addEventListener('pointermove', moved); addEventListener('pointerup', up); addEventListener('pointercancel', off);
  };
  return <a href={b.url} target="_blank" rel="noopener noreferrer nofollow ugc" draggable={false} aria-label={here ? `${b.name}, ${b.works} work${b.works === 1 ? '' : 's'}` : `${b.name} on GitHub`} style={{ '--n': n } as CSSProperties} onPointerDown={down}
    // A finger that is held asks the phone for its menu too; the other button of a mouse keeps the browser's own.
    onContextMenu={(e) => { if ((e.nativeEvent as globalThis.PointerEvent).pointerType !== 'mouse') e.preventDefault(); }}
    onClick={(e) => { if (was.current) { was.current = false; e.preventDefault(); return; } if (here && !(e.metaKey || e.ctrlKey || e.shiftKey)) { e.preventDefault(); onSource!(b); } }}>
    <GitHub /><b>{b.name}</b>{here ? <i>{b.works}</i> : <Out />}</a>;
}
