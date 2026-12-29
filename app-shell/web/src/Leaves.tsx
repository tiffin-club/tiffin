import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type JSX, type KeyboardEvent as Key, type PointerEvent as Press, type ReactNode, type RefObject, type WheelEvent } from 'react';
import { clipOf, mirrorOf, rampOf, REACH, settleMs } from './fold.js';
import { leafPose, letGo, restOf, stayOn } from './leaf.js';
import { SLOP } from './shield.js';
import { seen, type Lie } from './gestures.js';
import { playedTurning, wheeler, type Turning, type Way } from './turning.js';
import { beyondOf } from './beyond.js';
import { stagedOf } from './inplace.js';

/** How far the work inside is from the screen (inplace.ts): 0 on it. A card reads it to play in place (InPlace.tsx). */
export const Staged = createContext(0);

/*
 * The Lounge's works, one full screen at a time, turned as the person chose (owner 2026-12-20: paper by default, push or fade
 * in the settings; across by default, or up and down; "지금 페이지넘김은 좀 싸구려틱함"). The turn follows the finger and
 * nothing else, then settles: paper at its own pace, slow where its way is long, a push or a fade from the finger's own speed.
 * The work reached is on stage the moment the finger lets go, and the turn settles onto it: the next flick, key or wheel turns
 * on from there, so a person going fast loses none (owner 2026-12-23: three quick flicks turned two works).
 *
 * Paper: the leaf's far corner is taken and drawn over (fold.ts); the leaf's own print shows through its back as it folds,
 * mirrored and dimmed; the fold casts a shadow on the work beneath, which lies in shade until it is uncovered; the folded
 * part lifts off the leaf with its own soft shadow. A card is a picture, never a playing page, so it may be drawn twice.
 */

/** One work: its id, how its card looks (its picture or colour, for the paper's back), and the card itself; made for the few near the screen, of the hundreds the Lounge goes round. */
export type Leaf = { id: string; look: () => CSSProperties; node: () => ReactNode };
/** A turn asked for from outside: one work on (1) or back (-1), by a button; or straight to a work, with no turn. */
export type Hand = { go: (d: 1 | -1) => void; to: (id: string) => void };

/** How much of a drag the first or last work gives: the end is felt, not told. */
const GIVE = .16;
/** A push turned on again before it came to rest may stand this far from the work it goes to; the others are drawn for one turn. */
const FAR = 1.6;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
/** The paper settles, gathering and losing speed (as fold.ts asks). */
const ease = (t: number): number => t * t * (3 - 2 * t);

export function Leaves({ leaves, turn, way, onMove, onAt, hand: asks, start = 0, play = 0, axisOnly = false, covered = false, lie = 0 }: {
  /** The work lies on its side (gestures.ts): it turns as whoever holds it so sees up and down. */ lie?: Lie;
  /** Something lies over it (Focus, a sheet, the curtain): no key, wheel or finger still down from before turns it. */
  covered?: boolean;
  leaves: Leaf[]; turn: Turning; way: Way;
  /** One axis of two (the Lounge's magazines, magazine.ts): it takes only its own way's keys and wheel; the other's keys go
   * on to the turn standing in its work (its chapters across, inside a tiffin that turns up and down). */
  axisOnly?: boolean;
  /** Changed, it plays one turn by itself, on or back: the settings' sample shows a pick this way. */
  play?: number;
  /** A turn has begun under the finger, or the wheel or a key turned: what stands over a card goes (App.tsx, the card's rail). */
  onMove?: () => void;
  /** The work on stage, as it comes on. */
  onAt?: (id: string) => void;
  hand?: RefObject<Hand | null>;
  start?: number;
}): JSX.Element {
  const box = useRef<HTMLDivElement>(null);
  const parent = useContext(Staged);
  const [size, setSize] = useState({ w: 390, h: 844 });
  const [at, setAt] = useState(start);
  const [s, setS] = useState(0);
  const sRef = useRef(s); sRef.current = s;
  const atRef = useRef(at); atRef.current = at;
  const still = useRef(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const played = playedTurning(turn, still.current);
  const n = leaves.length;
  // The work on stage stays the same work when the list changes under it (a refill, a read moved on).
  // Set as it renders, so no other work is ever drawn or loaded in between (owner 12-23: another work came up by itself).
  const ids = useMemo(() => leaves.map((l) => l.id), [leaves]), [was, setWas] = useState(ids), made = useMemo(() => new Map<string, ReactNode>(), [leaves]);
  /** The card itself, one and the same for as long as the list is: a turn draws the leaves at every step, and nothing on them. */
  const nodeOf = (l: Leaf): ReactNode => { if (!made.has(l.id)) made.set(l.id, l.node()); return made.get(l.id); };
  if (was !== ids && (was.length !== ids.length || was.some((x, i) => x !== ids[i]))) { setWas(ids); const to = stayOn(was, ids, at); if (to !== at) setAt(to); }
  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    const take = (): void => setSize({ w: el.clientWidth || 390, h: el.clientHeight || 844 });
    take();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(take) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, []);
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  // While a turn moves: the works that stood on stage since the last rest go on standing as they are (inplace.ts), and a work
  // new beside the stage is loaded only at rest, so nothing heavy starts under the finger.
  const beside = useRef(new Set<string>()), left = useRef(new Set<string>());
  if (s === 0) { beside.current = new Set([-1, 0, 1, 2].map((r) => ids[at + r]).filter((x): x is string => x !== undefined)); left.current = new Set(); }
  const put = (v: number): void => { sRef.current = v; setS(v); }, tall = (): number => ((way === 'across') !== (lie !== 0) ? size.w : size.h);
  /** Lays the work `to` away on stage at once, and carries the turn from where it stands onto it. */
  const settle = (to: number, v = 0): void => {
    cancelAnimationFrame(frame.current);
    const ext = tall(), far = played === 'push' ? FAR : 1;
    if (to) {
      const was = ids[atRef.current]; if (was) left.current.add(was);
      const next = clamp(atRef.current + to, 0, n - 1); atRef.current = next; setAt(next);
    }
    const from = clamp(sRef.current - to, -far, far), dist = Math.abs(from);
    if (still.current || dist < 1e-3) { put(0); return; }
    put(from);
    const ms = settleMs(Math.min(1, dist), v, ext), t0 = performance.now();
    const step = (now: number): void => {
      const t = Math.max(0, now - t0), at = played === 'paper' ? from * (1 - ease(Math.min(1, t / ms))) : restOf(from, -v / ext, t);
      if (played === 'paper' ? t >= ms : Math.abs(at) * ext < .5) { put(0); return; }
      put(at); frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  };
  /** One work on (1) or back (-1); at the first or last, the little a finger gets there, and back. */
  const go = (d: 1 | -1): void => {
    const can = d === 1 ? atRef.current < n - 1 : atRef.current > 0;
    if (can) { settle(d); return; }
    if (still.current) return;
    put(d * GIVE * .5); window.setTimeout(() => settle(0), 140);
  };
  const turnOn = (d: 1 | -1): void => { onMove?.(); go(d); };
  if (asks) asks.current = { go, to: (id) => { const i = ids.indexOf(id); if (i < 0) return; cancelAnimationFrame(frame.current); atRef.current = i; setAt(i); put(0); } };
  const on = ids[at];
  useEffect(() => { if (on !== undefined) onAt?.(on); }, [on]);
  // The hand: a drag along the way turns; across it, or a short one, leaves the card's own press alone (shield.ts).
  const hand = useRef<{ x: number; y: number; s0: number; lock: boolean | null; last: number; t: number; v: number; id: number } | null>(null);
  const down = (e: Press<HTMLDivElement>): void => {
    if (!e.isPrimary || e.button !== 0) return;
    cancelAnimationFrame(frame.current);
    const [x, y] = seen([e.clientX, e.clientY], lie);
    hand.current = { x, y, s0: sRef.current, lock: null, last: way === 'across' ? x : y, t: e.timeStamp, v: 0, id: e.pointerId };
  };
  const move = (e: Press<HTMLDivElement>): void => {
    const q = hand.current; if (!q || e.pointerId !== q.id) return;
    const [x, y] = seen([e.clientX, e.clientY], lie), dx = x - q.x, dy = y - q.y, along = way === 'across' ? dx : dy, cross = way === 'across' ? dy : dx;
    if (q.lock === null) {
      // At the slop exactly it is still the card's press (shield.ts pressOf): taken here, the press would never hear it moved, and break through mid-drag.
      if (Math.hypot(dx, dy) <= SLOP) return;
      q.lock = Math.abs(along) > Math.abs(cross);
      if (!q.lock) return;
      try { box.current?.setPointerCapture(e.pointerId); } catch { /* the pointer is gone */ }
      onMove?.();
    }
    if (!q.lock) return;
    const pos = way === 'across' ? x : y, dt = Math.max(1, e.timeStamp - q.t);
    q.v = q.v * .3 + ((pos - q.last) / dt) * .7; q.last = pos; q.t = e.timeStamp;
    const ext = tall(), reach = played === 'paper' ? ext * REACH : ext;
    let p = clamp(q.s0 - along / reach, -1, 1);
    if ((p > 0 && atRef.current >= n - 1) || (p < 0 && atRef.current <= 0)) p *= GIVE;
    put(p);
  };
  const up = (e: Press<HTMLDivElement>): void => {
    const q = hand.current; if (!q || e.pointerId !== q.id) return;
    hand.current = null;
    if (!q.lock) { if (sRef.current) settle(0); return; }
    const v = q.v, d = letGo(sRef.current - q.s0, v);
    const can = (d === 1 && atRef.current < n - 1) || (d === -1 && atRef.current > 0);
    settle(can ? d : 0, v);
  };
  /** The finger taken away by the system is not one let go (#570): the turn goes back where it began, however far or fast. */
  const cancel = (e: Press<HTMLDivElement>): void => { if (hand.current?.id !== e.pointerId) return; hand.current = null; settle(0); };
  // The finger that broke through into Focus is still down on the card: what it does next turns nothing under it.
  useLayoutEffect(() => { if (covered && hand.current) { hand.current = null; settle(0); } }, [covered]);
  const played0 = useRef(play);
  useEffect(() => { if (play === played0.current) return; played0.current = play; turnOn(atRef.current < n - 1 ? 1 : -1); }, [play]);
  const wheel = useRef(wheeler());
  const onWheel = (e: WheelEvent<HTMLDivElement>): void => {
    if (covered) return;
    if (axisOnly && (way === 'across') !== (Math.abs(e.deltaX) > Math.abs(e.deltaY))) return;
    const d = way === 'across' && Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    const st = wheel.current(d, e.timeStamp);
    if (st) turnOn(st);
  };
  const key = (e: Key<HTMLDivElement>): void => {
    if (covered || e.ctrlKey || e.metaKey || e.altKey) return;
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp' ? -1 : 0;
    if (!d) return;
    const native = e.nativeEvent as KeyboardEvent & { tiffinBeyond?: 1 | -1 };
    // P1-4 (audit 12-21): → on a one-chapter tiffin gave a nudge and came back. A turn inside a work that has no chapter that
    // way hands the key to the turn around it: past the last chapter, → goes on to the next tiffin.
    if (axisOnly && way === 'across' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && beyondOf(d, atRef.current, n)) { native.tiffinBeyond = d; return; }
    if (axisOnly && (way === 'across') !== (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      if (native.tiffinBeyond) { e.preventDefault(); turnOn(native.tiffinBeyond); return; }
      // The other way's key: the turn inside the work on stage takes it, once (it marks it taken, so it does not come back here).
      if (e.nativeEvent.defaultPrevented) return;
      const inner = box.current?.querySelector<HTMLElement>(':scope > .leaf[data-rel="0"] .leaves');
      if (inner && inner !== e.target) inner.dispatchEvent(new KeyboardEvent('keydown', { key: e.key, bubbles: true, cancelable: true }));
      return;
    }
    e.preventDefault(); turnOn(d);
  };
  const { w, h } = size;
  const shown: JSX.Element[] = [];
  // Turned on again before it came to rest, a push still shows the work it left first.
  // The work two on stands unseen with its neighbours, its page loading ahead; only a push turned on again draws it.
  for (const rel of s < -1 ? [-2, -1, 0, 1, 2] : [-1, 0, 1, 2]) {
    const leaf = leaves[at + rel]; if (!leaf) continue;
    const pose = rel === 2 && !(played === 'push' && s > 1) ? null : lie ? leafPose(played, rel * -lie, s * -lie, 'across', w, h) : leafPose(played, rel, s, way, w, h);
    // A neighbour not in the turn is kept, unseen, so its picture is there the moment the turn begins.
    const staged = rel === 0 || beside.current.has(leaf.id) && !left.current.has(leaf.id) ? stagedOf(parent, rel, way) : parent + (left.current.has(leaf.id) ? 1 : 2);
    if (!pose) { shown.push(<div key={leaf.id} className="leaf" data-rel={rel} aria-hidden="true" inert style={{ zIndex: 0, visibility: 'hidden' }}><Staged.Provider value={staged}>{nodeOf(leaf)}</Staged.Provider></div>); continue; }
    const f = pose.fold, open = f && f.visible.length ? f : null;
    const lit = open ? { cast: rampOf(w, h, open.m, open.n), flap: rampOf(w, h, open.m, [-open.n[0], -open.n[1]]) } : null;
    // How far the leaf over it has gone: the work beneath is in shade until it is uncovered.
    const depth = played === 'paper' ? (s > 0 ? 1 - s : 1 + s) : 0;
    shown.push(<div key={leaf.id} className="leaf" data-rel={rel} aria-hidden={rel !== 0 || undefined} inert={rel !== 0 || undefined}
      style={{ ...pose.style, clipPath: f ? clipOf(f.visible) : undefined }}>
      <Staged.Provider value={staged}>{nodeOf(leaf)}</Staged.Provider>
      {pose.under && depth > 0 && <i className="leaf-shade" aria-hidden="true" style={{ opacity: Math.round(.55 * depth * 100) / 100 }} />}
    </div>);
    if (open && lit) {
      const k = Math.sin(Math.PI * clamp(rel === -1 ? 1 + s : s, 0, 1));
      shown.push(<i key={`${leaf.id}-cast`} className="leaf-cast" aria-hidden="true" style={{ zIndex: 2, clipPath: clipOf(open.revealed), opacity: Math.round(k ** .6 * 100) / 100, background: `linear-gradient(${lit.cast.deg}deg, rgba(0,0,0,.6) ${lit.cast.from}px, rgba(0,0,0,.22) ${lit.cast.from + 60}px, rgba(0,0,0,0) ${lit.cast.from + 220}px)` }} />);
      shown.push(<div key={`${leaf.id}-flap`} className="leaf-lift" aria-hidden="true" style={{ zIndex: 4, opacity: open.flap.length ? 1 : 0 }}>
        <i className="leaf-back" style={{ ...leaf.look(), transform: mirrorOf(open), clipPath: clipOf(open.revealed) }} />
        <i className="leaf-veil" style={{ clipPath: clipOf(open.flap), background: `linear-gradient(${lit.flap.deg}deg, rgba(255,250,240,.2) ${lit.flap.from}px, rgba(14,12,10,.5) ${lit.flap.from + 3}px, rgba(14,12,10,.74) ${lit.flap.from + 140}px, rgba(14,12,10,.6) ${lit.flap.from + 420}px)` }} />
      </div>);
    }
  }
  // tabIndex 0 (P1-4): the Lounge is reached by Tab, and shows where the keys go.
  return <div className="leaves" ref={box} data-turn={played} data-way={way} data-turning={s ? '' : undefined} data-at={at} tabIndex={0}
    onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onWheel={onWheel} onKeyDown={key}>
    {shown}
    {/* A mouse has no swipe (INTERACTION_SPEC: every gesture has a button). A press on one is not the start of a drag. */}
  </div>;
}

const Arrow = (): JSX.Element => <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M9 5l7 7-7 7" /></svg>;
