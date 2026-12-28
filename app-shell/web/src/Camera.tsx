import { useEffect, useRef, useState, type JSX, type PointerEvent as Press } from 'react';
import { Close, Frame, Halt, Minus, Plus, Run } from './icons.js';
import { backCloses } from './opener.js';

/*
 * The camera of a work in Focus (owner 12-23: no zoom, no camera to move, nothing to linger in). Opened from the pause menu, as a
 * game's photo mode: the work stands, what it wrote over its picture goes, and the person looks round it. The work does the
 * looking (src/play/lens.client.js); this holds the hand. A drag turns, two fingers or the wheel come nearer, two fingers
 * together (the right button, Shift) move aside, two taps put it back; the arrows, + −, 0, Space and Escape do the same.
 */

/** What the page says it can be looked at by: round a thing it shows, by turning the head inside its world, or flat, a picture brought near. */
export type Lens = { kind: 'orbit' | 'head' | 'flat'; /** How far up and down it goes from where it stands (radians). */ lo: number; hi: number; /** How near it is let come and how far. */ least: number; most: number; /** The picture, on screen. */ w: number; h: number };
export type Eye = { yaw: number; pitch: number; near: number; x: number; y: number };
export const REST: Eye = { yaw: 0, pitch: 0, near: 1, x: 0, y: 0 };

/** The page's word on its lens, or null: a page may say anything. */
export function lensOf(m: Record<string, unknown>): Lens | null {
  const n = (k: string, or: number): number => (typeof m[k] === 'number' && Number.isFinite(m[k]) ? m[k] : or);
  if (m.kind !== 'orbit' && m.kind !== 'head' && m.kind !== 'flat') return null;
  return { kind: m.kind, lo: n('lo', -1), hi: n('hi', 1), least: n('least', 1), most: n('most', 4), w: n('w', 390), h: n('h', 844) };
}

const within = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
/** Kept where the work can follow, so a hand turning back is felt at once. */
export function kept(e: Eye, l: Lens): Eye {
  const near = within(e.near, l.least, l.most), mx = l.kind === 'flat' ? (near - 1) * l.w / 2 : l.w * near, my = l.kind === 'flat' ? (near - 1) * l.h / 2 : l.h * near;
  return { yaw: e.yaw, pitch: within(e.pitch, l.lo, l.hi), near, x: within(e.x, -mx, mx), y: within(e.y, -my, my) };
}
/** A drag: round the thing, the head's turn, or the picture itself; `aside`, the thing moves with the hand. */
export function dragged(e: Eye, dx: number, dy: number, aside: boolean, l: Lens): Eye {
  if (l.kind === 'flat' || (aside && l.kind === 'orbit')) return kept({ ...e, x: e.x + dx, y: e.y + dy }, l);
  const s = l.kind === 'head' ? -1.2 / e.near : 3.4, by = Math.min(l.w, l.h);
  return kept({ ...e, yaw: e.yaw - dx / by * s, pitch: e.pitch + dy / by * s }, l);
}
/** Nearer by `k` times; a flat picture about the point (from its middle) the fingers are on. */
export function nearer(e: Eye, k: number, l: Lens, px = 0, py = 0): Eye {
  const near = within(e.near * k, l.least, l.most), by = near / e.near;
  return kept(l.kind === 'flat' ? { ...e, near, x: px - by * (px - e.x), y: py - by * (py - e.y) } : { ...e, near }, l);
}
const KEYS: Record<string, [number, number]> = { ArrowLeft: [48, 0], ArrowRight: [-48, 0], ArrowUp: [0, 48], ArrowDown: [0, -48] };

export function Camera({ lens, look, running, onRun, onBack }: { lens: Lens; look: (eye: Eye | null) => void; /** The work goes on while it is looked at. */ running: boolean; onRun: (on: boolean) => void; onBack: () => void }): JSX.Element {
  const goal = useRef<Eye>(REST), eye = useRef<Eye>(REST), frame = useRef(0), hands = useRef(new Map<number, { x: number; y: number }>()), last = useRef({ at: 0, x: 0, y: 0 });
  const [held, setHeld] = useState(false), [away, setAway] = useState(false);
  const now = useRef({ lens, look, running, onRun, onBack }); now.current = { lens, look, running, onRun, onBack };
  const calm = useRef(false);
  const step = (): void => {
    const g = goal.current, e = eye.current, k = calm.current ? 1 : 0.22, to = (n: keyof Eye): number => e[n] + (g[n] - e[n]) * k;
    const next = { yaw: to('yaw'), pitch: to('pitch'), near: to('near'), x: to('x'), y: to('y') };
    const there = Math.abs(g.yaw - next.yaw) + Math.abs(g.pitch - next.pitch) + Math.abs(g.near - next.near) < 0.002 && Math.abs(g.x - next.x) + Math.abs(g.y - next.y) < 0.5;
    eye.current = there ? g : next;
    now.current.look(eye.current);
    frame.current = there ? 0 : requestAnimationFrame(step);
  };
  const to = (e: Eye): void => { goal.current = e; setAway(e !== REST && JSON.stringify(e) !== JSON.stringify(REST)); if (!frame.current) frame.current = requestAnimationFrame(step); };
  const back = (): void => { const turns = Math.round(eye.current.yaw / (2 * Math.PI)) * 2 * Math.PI; eye.current = { ...eye.current, yaw: eye.current.yaw - turns }; to(REST); };
  // As it opens the eye moves a little and comes back: that it can be moved is seen, not told.
  useEffect(() => {
    calm.current = matchMedia('(prefers-reduced-motion: reduce)').matches;
    now.current.look(REST);
    if (calm.current) return () => { cancelAnimationFrame(frame.current); now.current.look(null); };
    const a = setTimeout(() => to(kept(lens.kind === 'flat' ? { ...REST, near: 1.18 } : { ...REST, yaw: lens.kind === 'head' ? 0.12 : -0.22 }, lens)), 180), b = setTimeout(() => { if (!touched.current) back(); }, 620);
    return () => { clearTimeout(a); clearTimeout(b); cancelAnimationFrame(frame.current); now.current.look(null); };
  }, []);
  const touched = useRef(false);
  useEffect(() => backCloses(() => now.current.onBack()), []);
  useEffect(() => {
    const on = (e: KeyboardEvent): void => {
      const l = now.current.lens, d = KEYS[e.key], z = e.key === '+' || e.key === '=' ? 1.25 : e.key === '-' || e.key === '_' ? 0.8 : 0;
      if (e.key === 'Tab' || (e.key === 'Enter' && (e.target as Element | null)?.closest?.('.camera'))) return;
      e.stopImmediatePropagation();
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (e.key === 'Escape') { if (!e.repeat) now.current.onBack(); return; }
      touched.current = true;
      if (d) to(dragged(goal.current, d[0], d[1], e.shiftKey, l));
      else if (z) to(nearer(goal.current, z, l));
      else if (e.key === '0') back();
      else if (e.key === ' ' && !e.repeat) now.current.onRun(!now.current.running);
    };
    addEventListener('keydown', on, true);
    return () => removeEventListener('keydown', on, true);
  }, []);
  const ground = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ground.current!;
    const wheel = (e: WheelEvent): void => { e.preventDefault(); touched.current = true; to(nearer(goal.current, Math.exp(-e.deltaY * (e.deltaMode === 1 ? 16 : 1) * (e.ctrlKey ? 0.01 : 0.0016)), now.current.lens, e.clientX - innerWidth / 2, e.clientY - innerHeight / 2)); };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, []);
  const middle = (): { x: number; y: number; d: number } => { const [a, b] = [...hands.current.values()]; return { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2, d: Math.max(1, Math.hypot(a!.x - b!.x, a!.y - b!.y)) }; };
  const down = (e: Press): void => {
    touched.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    hands.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const t = last.current;
    if (hands.current.size === 1 && e.timeStamp - t.at < 320 && Math.hypot(e.clientX - t.x, e.clientY - t.y) < 24) { back(); last.current = { at: 0, x: 0, y: 0 }; } else last.current = { at: e.timeStamp, x: e.clientX, y: e.clientY };
  };
  const move = (e: Press): void => {
    const was = hands.current.get(e.pointerId);
    if (!was || hands.current.size > 2) return;
    const l = now.current.lens;
    if (hands.current.size === 1) {
      const dx = e.clientX - was.x, dy = e.clientY - was.y;
      if (!held && Math.hypot(e.clientX - last.current.x, e.clientY - last.current.y) < 4) return;
      setHeld(true);
      to(dragged(goal.current, dx, dy, e.shiftKey || (e.buttons & 6) !== 0, l));
      hands.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      return;
    }
    setHeld(true);
    const a = middle(); hands.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); const b = middle();
    to(dragged(nearer(goal.current, b.d / a.d, l, a.x - innerWidth / 2, a.y - innerHeight / 2), b.x - a.x, b.y - a.y, true, l));
  };
  const up = (e: Press): void => { hands.current.delete(e.pointerId); if (!hands.current.size) setHeld(false); };
  const zoom = (k: number): void => { touched.current = true; to(nearer(goal.current, k, now.current.lens)); };
  return <div className="camera" role="dialog" aria-modal="true" aria-label="Camera" data-held={held ? '' : undefined}>
    <div className="camera-ground" ref={ground} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onContextMenu={(e) => e.preventDefault()} />
    <button className="camera-back tap" type="button" aria-label="Back to the menu" onClick={onBack}><i><Close /></i></button>
    <div className="camera-keys" role="toolbar" aria-label="Camera">
      <button className="tap" type="button" aria-label={running ? 'Hold the work' : 'Let the work run'} aria-pressed={running} onClick={() => onRun(!running)}>{running ? <Halt /> : <Run />}</button>
      <button className="tap" type="button" aria-label="Zoom out" onClick={() => zoom(0.7)}><Minus /></button>
      <button className="tap" type="button" aria-label="Zoom in" onClick={() => zoom(1.4)}><Plus /></button>
      <button className="tap" type="button" aria-label="Back to its own view" disabled={!away} onClick={() => { touched.current = true; back(); }}><Frame /></button>
    </div>
  </div>;
}
