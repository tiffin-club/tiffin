import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type JSX, type MouseEvent, type PointerEvent } from 'react';
import { Halt, SmallScreen } from './icons.js';
import { onWork, Volume, type Way } from './Sound.js';
import { deviceInsets } from './stage.js';
import { rest, tabAt, type Kept, type Side } from './whole.js';
import type { Rect } from './safe.js';

/*
 * A work over the whole screen of a phone (fullscreen.ts `useWhole`): it has every edge, and the row is gone. One small tab of glass at the side is the way
 * out, always in sight: pressed, it draws out what the row had for a hand that plays, and goes back by itself. Where it stands first is off the work's own
 * words and buttons (whole.ts), and a finger puts it anywhere along an edge, one place for a phone held upright and one for a phone that lies.
 */

/** What the page has on it, told as it changes (Pages.tsx): only the tab asks. */
let words: readonly Rect[] = []; const asks = new Set<() => void>();
export const keepsOff = (to: readonly Rect[]): void => { words = to; for (const f of asks) f(); };

const KEPT = 'tiffin.tab', keyOf = (): string => `${KEPT}.${innerWidth > innerHeight ? 'lies' : 'up'}`, STAYS_MS = 2600, MOVED_PX = 8;
const kept = (): Kept | null => { try { const k = JSON.parse(localStorage.getItem(keyOf()) ?? 'null') as Kept | null; return k && ['left', 'right', 'top'].includes(k.side) && k.at >= 0 && k.at <= 1 ? k : null; } catch { return null; } };
const onSize = (f: () => void): (() => void) => { addEventListener('resize', f); return () => removeEventListener('resize', f); };

/** A press that answers a second finger too: a browser makes a click of the first one alone, and a thumb may be on the work's stick. */
const pressed = (go: () => void): { onPointerDown: (e: PointerEvent<HTMLElement>) => void; onPointerUp: (e: PointerEvent<HTMLElement>) => void; onClick: (e: MouseEvent) => void } => ({
  onPointerDown: (e) => e.currentTarget.setPointerCapture(e.pointerId),
  onPointerUp: (e) => { const r = e.currentTarget.getBoundingClientRect(); if (e.button === 0 && e.clientX >= r.left - 8 && e.clientX <= r.right + 8 && e.clientY >= r.top - 8 && e.clientY <= r.bottom + 8) go(); },
  onClick: (e) => { if (!e.detail) go(); },
});

export function Whole({ lie, onOut, onPause }: { lie: -1 | 0 | 1; onOut: () => void; onPause: () => void }): JSX.Element {
  const [open, setOpen] = useState(false), [by, setBy] = useState(kept), [held, setHeld] = useState(false), off = useSyncExternalStore((f) => { asks.add(f); return () => { asks.delete(f); }; }, () => words);
  const size = useSyncExternalStore(onSize, () => `${innerWidth} ${innerHeight}`).split(' ').map(Number) as [number, number], [w, h] = size;
  const at = useRef<Kept | null>(null), timer = useRef(0), hand = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  const d = deviceInsets(), put = tabAt({ w, h, insets: d, turned: turnedTo(), lie, by, words: off, was: at.current }); at.current = put;
  const top = put.side === 'top', long = top ? w : h, mid = put.at * long, { from, back } = rest(mid, long);
  const close = (): void => { clearTimeout(timer.current); setOpen(false); }, stays = (): void => { clearTimeout(timer.current); timer.current = window.setTimeout(close, STAYS_MS); };
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(close, [w, h]);
  useEffect(() => (open ? onWork(close) : undefined), [open]);
  useEffect(() => { at.current = null; setBy(kept()); }, [w > h, lie]);
  const down = (e: PointerEvent<HTMLElement>): void => { if (e.button !== 0 || hand.current) return; e.currentTarget.setPointerCapture(e.pointerId); hand.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false }; };
  const move = (e: PointerEvent<HTMLElement>): void => {
    const g = hand.current; if (!g || g.id !== e.pointerId) return;
    if (!g.moved && Math.hypot(e.clientX - g.x, e.clientY - g.y) < MOVED_PX) return;
    g.moved = true; setHeld(true); const side = nearest(e.clientX, e.clientY, w, h); setBy({ side, at: Math.min(1, Math.max(0, side === 'top' ? e.clientX / w : e.clientY / h)) });
  };
  const upTab = (e: PointerEvent<HTMLElement>): void => {
    const g = hand.current; if (!g || g.id !== e.pointerId) return; hand.current = null; setHeld(false);
    if (g.moved) { try { localStorage.setItem(keyOf(), JSON.stringify({ side: at.current!.side, at: at.current!.at })); } catch { /* for this visit only */ } } else if (e.type === 'pointerup') { setOpen(true); stays(); }
  };
  /** What a press did is done as the finger lifts: the click a browser makes of it after would land on what has come there since (the menu, the work). On the whole of it, and not React's: it is heard after it has gone too. */
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = root.current!, none = (e: TouchEvent): void => { if (e.cancelable) e.preventDefault(); }; el.addEventListener('touchend', none, { passive: false }); return () => { window.setTimeout(() => el.removeEventListener('touchend', none), 400); }; }, []);
  const way: Way = top ? 'right' : lie === 1 ? 'down' : 'up', cells = [
    <button key="in" className="tap" type="button" aria-label="Put away" {...pressed(close)}><i><Tuck side={put.side} /></i></button>,
    <button key="out" className="whole-out tap" type="button" aria-label="Leave full screen" {...pressed(onOut)}><i><SmallScreen /></i></button>,
    <button key="pause" className="tap" type="button" aria-label="Pause" {...pressed(onPause)}><i><Halt /></i></button>,
  ];
  return <div ref={root} className="whole" data-side={put.side} data-open={open ? '' : undefined} data-held={held ? '' : undefined} style={{ '--tab': `${Math.round(mid)}px`, '--from': `${Math.round(from)}px`, '--edge': `${put.edge}px` } as CSSProperties}>
    <button className="whole-tab" type="button" aria-label="Controls" aria-expanded={open} tabIndex={open ? -1 : 0} onPointerDown={down} onPointerMove={move} onPointerUp={upTab} onPointerCancel={upTab} onClick={(e) => { if (!e.detail) { setOpen(true); stays(); } }}><i><Tuck side={put.side} out /></i></button>
    <div className="whole-strip" role="toolbar" aria-label="Controls" aria-orientation={top ? 'horizontal' : 'vertical'} aria-hidden={!open} data-back={back ? '' : undefined} onPointerDown={() => clearTimeout(timer.current)} onPointerUp={stays} onPointerCancel={stays} onFocus={stays}>
      {cells}
      <Volume className="whole-sound" way={way} away={!open} />
    </div>
  </div>;
}

/** To which side a phone that lies was turned: its island is on the left, or on the right. */
const turnedTo = (): 'left' | 'right' | null => { const a = (window as { orientation?: number }).orientation ?? screen.orientation?.angle; return innerWidth <= innerHeight ? null : a === -90 || a === 270 ? 'right' : 'left'; };

/** The edge a finger has it at: on a phone that lies the top one too, held upright only the sides (the island is at the top). */
const nearest = (x: number, y: number, w: number, h: number): Side => (w > h && y < Math.min(x, w - x) ? 'top' : x < w / 2 ? 'left' : 'right');

const Tuck = ({ side, out = false }: { side: Side; out?: boolean }): JSX.Element => <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d={side === 'top' ? (out ? 'M6.5 9.5L12 15l5.5-5.5' : 'M6.5 14.5L12 9l5.5 5.5') : (side === 'right') === out ? 'M14.5 6.5L9 12l5.5 5.5' : 'M9.5 6.5L15 12l-5.5 5.5'} /></svg>;
