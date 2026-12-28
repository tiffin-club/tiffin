import { useEffect, useState, type JSX, type RefObject } from 'react';
import { shotFor } from './badge.js';
import { clockOf, STEP, TALL, WAVES, wavesOf } from './row.js';
import { groundOf, vividOf } from './vivid.js';

/* What stands in the field while it hears (AskLine.tsx), and the colour that comes up under what is said. */
export const Waves = ({ path }: { path: RefObject<SVGPathElement | null> }): JSX.Element =>
  <svg className="saying-waves" viewBox={`0 0 ${WAVES * STEP} ${TALL}`} preserveAspectRatio="xMaxYMid slice" width={WAVES * STEP} height={TALL} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path ref={path} d={wavesOf([])} /></svg>;

export function Clock(): JSX.Element {
  const [from] = useState(() => performance.now()), [now, setNow] = useState(from);
  useEffect(() => { const t = setInterval(() => setNow(performance.now()), 250); return () => clearInterval(t); }, []);
  return <time className="saying-clock" aria-hidden="true">{clockOf(now - from)}</time>;
}

/** The picture as it is read: so many pixels a side. */
const SIDE = 32;
const read = new Map<string, string>();
/** The colour of a work, from its picture once that is in; the one its page stands on where it has none. */
export function useVivid(cover: string | null | undefined, color: string): string {
  const src = cover ? shotFor(cover) : '', [, seen] = useState('');
  useEffect(() => {
    if (!src || read.has(src)) return;
    let gone = false; const img = new Image(); img.src = src;
    img.decode().then(() => {
      const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); if (!c) return;
      c.canvas.width = c.canvas.height = SIDE; c.drawImage(img, 0, 0, SIDE, SIDE); read.set(src, vividOf(c.getImageData(0, 0, SIDE, SIDE).data) ?? '');
      if (!gone) seen(src);
    }).catch(() => undefined);
    return () => { gone = true; };
  }, [src]);
  return groundOf(read.get(src) || color);
}
