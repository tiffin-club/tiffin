import { useRef, useState, type CSSProperties } from 'react';
import { stepOf } from './swipe.js';

/** Where a sweep along the screen takes the person: whether there is a place to go (can), whether it is across to the other tab (cube, which follows the finger: cube.ts), and the move itself. */
export type Rail = { /** A take of the page on stage lies that way (takes.ts): the sweep steps it, never the cube. */ take?: (step: 1 | -1) => boolean; can: (step: 1 | -1) => boolean; cube?: (step: 1 | -1) => boolean; lean?: (step: 1 | -1, p: number | null) => void; go: (step: 1 | -1, v?: number) => void };

/**
 * A floor that is swept along the screen to the next tiffin or across to the other tab: the Lounge's page and
 * Mine's gallery. The stage goes with the finger (a little at the end of the line), the cube turns where the sweep leads to the
 * other tab, and on release it goes on at the hand's speed or falls back. `style` is the floor's own transform; a floor given no
 * rail stays put. On Mine's page full screen only the sweep to the left goes on, to the Lounge (stow.ts).
 */
export function useAcross(rail: Rail | undefined): { drag: (dx: number) => void; release: (m: { dx: number; v?: number }) => void; step: (st: 1 | -1) => void; style: CSSProperties } {
  /** How far a sweep has carried the stage, and which way the tiffin that came in is from (n alternates so each one plays). */
  const [side, setSide] = useState(0);
  const [settle, setSettle] = useState(false);
  const [enter, setEnter] = useState<{ dir: 1 | -1; n: number } | null>(null);
  const railRef = useRef(rail); railRef.current = rail;
  const drag = (dx: number): void => {
    const st = dx < 0 ? 1 : -1, none = !railRef.current?.can(st);
    if (railRef.current?.cube?.(st)) { setSide(0); railRef.current.lean?.(st, Math.min(1, Math.abs(dx) / innerWidth)); return; }
    setSettle(false); setSide(none ? dx * .24 : dx);
  };
  const release = (m: { dx: number; v?: number }): void => {
    const st = stepOf('x', m, innerWidth), cube = railRef.current?.cube;
    setSettle(true); setSide(0);
    // The cube goes on from where the finger left it, at the speed it left; a short, slow drag lets it fall back.
    if (st && cube?.(st)) { railRef.current?.go(st, m.v); return; }
    if (m.dx !== 0 && cube?.(m.dx < 0 ? 1 : -1)) railRef.current?.lean?.(m.dx < 0 ? 1 : -1, null);
    if (st && railRef.current?.can(st)) { railRef.current.go(st); setEnter((e) => ({ dir: st, n: (e?.n ?? 0) + 1 })); }
  };
  /** A key or a mark steps along as a sweep would, the new floor coming in from that side. */
  const step = (st: 1 | -1): void => { if (!railRef.current?.can(st)) return; railRef.current.go(st); setEnter((e) => ({ dir: st, n: (e?.n ?? 0) + 1 })); };
  const style = { translate: `${side}px`, transition: settle ? 'translate 360ms var(--ease)' : 'none', ...(enter ? { '--from': `${enter.dir * 30}%`, animation: `rail-in-${enter.n % 2 ? 'a' : 'b'} 420ms var(--ease)` } : {}) } as CSSProperties;
  return { drag, release, step, style };
}
