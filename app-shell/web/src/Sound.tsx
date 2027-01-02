import { useEffect, useRef, useState, type CSSProperties, type JSX, type KeyboardEvent, type PointerEvent } from 'react';
import { feel } from './feel.js';
import { Heard } from './icons.js';
import { loud, mute, useHeard, useLevel, useSettable } from './sound/heard.js';

/** The app's one switch for what works sound like, wherever a work that has something to be heard is on the screen: off here is off everywhere, and stays so. */
export function Sound({ className, on: shown, stays = false }: { className: string; on?: boolean; /** Its place is kept while the work has nothing to be heard, and says so. */ stays?: boolean }): JSX.Element | null {
  const is = useHeard(), was = useRef(is);
  if (!is) return stays ? <button className={`${className} sound`} type="button" aria-label="No sound" title="No sound" disabled data-none="" data-on={shown ? '' : undefined}><i><Heard on={null} /></i></button> : null;
  // As it stood when the press began: the press is itself the touch that lets works sound, and must not turn that off again.
  const hold = (): void => { was.current = is; };
  return <button className={`${className} sound tap`} type="button" aria-label="Sound" aria-pressed={is === 'on'} data-on={shown ? '' : undefined} onPointerDown={hold} onKeyDown={hold}
    onClick={(e) => { e.stopPropagation(); mute((e.detail ? was.current : is) === 'on'); }}><i><Heard on={is === 'on'} /></i></button>;
}

/** Where louder is on the glass: along the row, or up the end of a phone that lies; down, on a strip at the side of a work that lies. */
export type Way = 'right' | 'left' | 'up' | 'down';
/** A finger that comes down on a work is the work's own: the app hears that it did (src/play/bridge.client.js 'touch', and 'hand' for each one on a game). */
export const onWork = (f: () => void): (() => void) => { const told = (e: MessageEvent): void => { if (e.data?.tiffin === 'touch' || (e.data?.tiffin === 'hand' && e.data.on === true)) f(); }; addEventListener('message', told); return () => removeEventListener('message', told); };
/** It stays open this long once it is let go, and a finger that came less far than this pressed it. */
const STAYS_MS = 2600, MOVED_PX = 5;
/** Past either end the glass gives a little, less and less, and springs back as it is let go. */
export const pulled = (over: number): number => Math.sign(over) * .05 * (1 - 1 / (1 + 5 * Math.abs(over)));
/** Whose a finger is that came down on Sound, from the first of its way on: along the glass it sets how loud it is, across it it sweeps the row as it does from any other button there. Null while it has not moved. */
export const takes = (way: Way, dx: number, dy: number): boolean | null => { const x = Math.abs(dx), y = Math.abs(dy); return Math.max(x, y) < MOVED_PX ? null : way === 'up' || way === 'down' ? y >= x : x >= y; };
/** The same, asked by what sweeps (Pages.tsx, useTwain.ts) of whatever the finger came down on. */
export const levels = (on: Element, dx: number, dy: number): boolean | null => { const way = on.closest('.focus-sound[data-way]')?.getAttribute('data-way'); return way ? takes(way as Way, dx, dy) : false; };
/** How loud a finger that came `by` of the length has it, from where it stood: one to one with the finger. */
export const levelAt = (from: number, by: number): { at: number; pull: number } => { const v = from + by, at = Math.min(1, Math.max(0, v)); return { at, pull: pulled(v - at) }; };

/**
 * The same switch over a work that is played: a press opens how loud it is along the glass it stands in, and a finger that stays down and moves
 * sets it at once. Nothing moves from under the finger: the speaker is where it was, and a second press on it is off, and on again as loud as before.
 */
export function Volume({ className, way, away }: { className: string; /** None: only on and off. */ way: Way | null; /** The work is in the hands, or paused: it closes. */ away: boolean }): JSX.Element {
  const is = useHeard(), level = useLevel(), settable = useSettable(), [open, setOpen] = useState(false), [held, setHeld] = useState(false), [pull, setPull] = useState(0);
  const track = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null), timer = useRef(0), hand = useRef<{ id: number; x: number; y: number; from: number; back: number; moved: boolean; open: boolean; end: boolean } | null>(null);
  const may = Boolean(is && way && settable), at = is === 'on' ? level : 0;
  const close = (): void => { clearTimeout(timer.current); setOpen(false); }, rest = (): void => { clearTimeout(timer.current); timer.current = window.setTimeout(close, STAYS_MS); };
  useEffect(() => { if (!hand.current && (away || !may)) close(); }, [away, may]);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!open) return;
    const out = (e: Event): void => { const t = e.target as Node; if (!button.current?.contains(t) && !track.current?.contains(t)) close(); };
    addEventListener('pointerdown', out, true); const un = onWork(close); return () => { removeEventListener('pointerdown', out, true); un(); };
  }, [open]);
  if (!may) return <Sound className={className} on stays />;
  const along = (x: number, y: number): number => (way === 'up' ? -y : way === 'down' ? y : way === 'left' ? -x : x), tall = way === 'up' || way === 'down';
  const down = (e: PointerEvent<HTMLElement>): void => {
    if (!e.isPrimary || e.button !== 0 || hand.current) return;
    e.currentTarget.setPointerCapture(e.pointerId); clearTimeout(timer.current);
    hand.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: at, back: level, moved: false, open, end: false }; setOpen(true); setHeld(true);
  };
  const move = (e: PointerEvent<HTMLElement>): void => {
    const h = hand.current, r = track.current?.getBoundingClientRect(); if (!h || h.id !== e.pointerId || !r) return;
    const d = along(e.clientX - h.x, e.clientY - h.y);
    if (!h.moved) {
      const mine = e.currentTarget === track.current ? Math.abs(d) >= MOVED_PX || null : takes(way!, e.clientX - h.x, e.clientY - h.y); if (mine === null) return;
      if (!mine) { hand.current = null; setHeld(false); if (h.open) rest(); else close(); return; }
      h.moved = true; h.x = e.clientX; h.y = e.clientY; return;
    }
    const to = levelAt(h.from, d / (tall ? r.height : r.width)), end = to.pull !== 0;
    if (end && !h.end) feel('tick'); h.end = end; setPull(to.pull); loud(to.at, h.back);
  };
  const up = (e: PointerEvent<HTMLElement>): void => {
    const h = hand.current, r = track.current?.getBoundingClientRect(); if (!h || h.id !== e.pointerId) return;
    hand.current = null; setHeld(false); setPull(0);
    if (e.type === 'pointerup' && r) {
      // A browser takes a finger's word for sound only as it lifts.
      if (h.moved) { if (is === 'on') mute(false); }
      else if (e.currentTarget !== track.current) { if (h.open || is === 'off') mute(is === 'on'); }
      else loud(way === 'up' ? (r.bottom - e.clientY) / r.height : way === 'down' ? (e.clientY - r.top) / r.height : way === 'left' ? (r.right - e.clientX) / r.width : (e.clientX - r.left) / r.width);
    }
    if (away) close(); else rest();
  };
  const key = (e: KeyboardEvent): void => {
    const by = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? .1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -.1 : 0;
    if (by) { loud(Math.min(1, at + by)); setOpen(true); rest(); } else if (e.key === 'Escape' && open) close(); else return;
    e.preventDefault(); e.stopPropagation();
  };
  const on = { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up, onKeyDown: key };
  return <>
    <div ref={track} className="focus-level" role="slider" aria-label="Volume" aria-orientation={tall ? 'vertical' : 'horizontal'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(at * 100)} tabIndex={open ? 0 : -1} aria-hidden={!open}
      data-way={way ?? undefined} data-open={open ? '' : undefined} data-held={held ? '' : undefined} style={{ '--at': at, '--pull': pull } as CSSProperties} {...on}><i /></div>
    <button ref={button} className={`${className} sound tap`} type="button" aria-label="Sound" aria-pressed={is === 'on'} aria-expanded={open} data-way={way ?? undefined} data-on="" data-open={open ? '' : undefined} {...on}
      onClick={(e) => { e.stopPropagation(); if (!e.detail) mute(is === 'on'); }}><i><Heard on={is === 'on'} at={at} /></i></button>
  </>;
}
