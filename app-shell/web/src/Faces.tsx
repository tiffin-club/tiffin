import { useEffect, useMemo, useRef, type CSSProperties, type JSX, type PointerEvent } from 'react';
import { DROP, dropAt, outline, seatsFor } from './draw.js';
import { Ai as Mark } from './Beside.js';
import { nameOf } from './madeby.js';
import { markFor } from './agents.js';

/*
 * The AIs that a talk can go to, in one drop of glass over the field (Talk.tsx), which it comes out of (grows.ts): from the right the one it
 * goes to, the largest, then the others, then those not connected yet. A finger that goes over them makes the one under it large, and the one
 * it is let go on is the one.
 */
export interface Pick { key: string; name: string; says: string; on?: boolean; off?: boolean; noticed?: boolean; pick: () => void }
/** An AI by its mark on its own colour, or by the first letter of its name where it has none here. */
export const Face = ({ app }: { app: string }): JSX.Element | null => (markFor(app) ? <Mark app={app} /> : <i className="by-ai" data-ai="" aria-hidden="true">{app.trim().charAt(0).toUpperCase()}</i>);
/** The one it goes to first, the others as they stood. */
export const first = <T extends { name: string }>(l: readonly T[], name: string | null): T[] => [...l].sort((a, b) => Number(b.name === name) - Number(a.name === name));

export function Faces({ faces, wide, called, onKeep }: { faces: Pick[]; wide: number; /** Called by its name in the field: which of these it is by now. */ called: number | null; /** The field keeps the keys. */ onKeep: (e: { preventDefault: () => void }) => void }): JSX.Element | null {
  const root = useRef<HTMLDivElement>(null), seats = useMemo(() => seatsFor(faces.length, wide), [faces.length, wide]), at = useRef<number | null>(null), run = useRef(0), sizes = useRef<number[]>([]);
  const w = faces.length ? seats.at(-1)![0] + 1 + DROP.r[1] : 0, line = useMemo(() => (w ? outline([dropAt(2 * DROP.ms, [0, 2 * DROP.r[0] + DROP.gap, w, 0], seats)]) : ''), [seats, w]);
  useEffect(() => () => cancelAnimationFrame(run.current), []);
  if (!faces.length) return null;
  /** The face under a finger, by how far it is from the middle of each. */
  const under = (x: number): number | null => { const r = root.current!.getBoundingClientRect(), d = seats.map(([s]) => Math.abs(r.right - s - x)), n = d.indexOf(Math.min(...d)); return d[n]! < DROP.near ? n : null; };
  const grow = (): void => {
    cancelAnimationFrame(run.current); if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; const b = [...root.current!.querySelectorAll<HTMLElement>(':scope > button')], mids = seats.map(([s]) => root.current!.getBoundingClientRect().right - s); let was = performance.now();
    const step = (now: number): void => { const k = 1 - Math.exp(-(now - was) / DROP.follow); was = now; let still = true; seats.forEach(([, d], i) => { const near = at.current === null ? 0 : Math.max(0, 1 - Math.abs(mids[i]! - at.current) / DROP.near), to = d + (DROP.big - d) * near, from = sizes.current[i] ?? d, v = Math.abs(to - from) < .2 ? to : from + (to - from) * k; sizes.current[i] = v; if (v !== to) still = false; b[i]?.style.setProperty('--grows', String(v / d)); }); if (!still) run.current = requestAnimationFrame(step); };
    run.current = requestAnimationFrame(step);
  };
  const move = (e: PointerEvent): void => { if (e.pointerType === 'touch' && !e.currentTarget.hasPointerCapture(e.pointerId)) return; at.current = e.clientX; grow(); }, off = (): void => { at.current = null; grow(); };
  return <div ref={root} className="tk-picks" role="group" aria-label="Your AIs" data-seats={JSON.stringify(seats)} data-called={called === null ? undefined : ''} style={{ width: w, '--line': `path("${line}")` } as CSSProperties}
    onMouseDown={onKeep} onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); at.current = e.clientX; grow(); }} onPointerMove={move} onPointerCancel={off} onPointerLeave={off}
    onPointerUp={(e) => { if (!e.currentTarget.hasPointerCapture(e.pointerId)) return; const n = under(e.clientX); off(); if (n !== null) faces[n]!.pick(); }}>
    <svg aria-hidden="true"><path d={line} /></svg><i aria-hidden="true" /><svg aria-hidden="true"><path d={line} /></svg>
    {faces.map((f, i) => <button key={f.key} type="button" className={f.off ? 'tk-off' : undefined} aria-pressed={f.off ? undefined : Boolean(f.on)} data-to={called === i ? '' : undefined} data-noticed={f.noticed ? '' : undefined} aria-label={f.says} title={f.off ? f.says : nameOf(f.name)}
      style={{ '--seat': `${24 - seats[i]![0]}px`, '--d': seats[i]![1] / 48 } as CSSProperties} /* A key, or a reader's press: a finger's is told above. */ onClick={(e) => { if (!e.detail) f.pick(); }}><Face app={f.name} /></button>)}
  </div>;
}
