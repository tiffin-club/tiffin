import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type JSX, type KeyboardEvent as Key, type PointerEvent as Press, type ReactNode, type WheelEvent } from 'react';
import { clipOf, mirrorOf, rampOf, REACH, settleMs } from './fold.js';
import { leafPose } from './leaf.js';
import { SLOP } from './shield.js';
import { playedTurning, wheeler, type Turning, type Way } from './turning.js';
import { beyondOf } from './beyond.js';
import { stagedOf } from './inplace.js';

/** How far the work inside is from the screen (inplace.ts): 0 on it. A card reads it to play in place (Strip.tsx). */
export const Staged = createContext(0);

/*
 * The Lounge's works, one full screen at a time, turned as the person chose (owner 2026-12-20: paper by default, push or fade
 * in the settings; across by default, or up and down; "지금 페이지넘김은 좀 싸구려틱함"). The turn follows the finger and
 * nothing else, then settles at the paper's own pace, slow where its way is long: never a flat slide snapped into place.
 *
 * Paper: the leaf's far corner is taken and drawn over (fold.ts); the leaf's own print shows through its back as it folds,
 * mirrored and dimmed; the fold casts a shadow on the work beneath, which lies in shade until it is uncovered; the folded
 * part lifts off the leaf with its own soft shadow. A card is a picture, never a playing page, so it may be drawn twice.
 */

/** One work: its id, how its card looks (its picture or colour, for the paper's back), and the card itself. */
export type Leaf = { id: string; look: CSSProperties; node: ReactNode };

/** How much of a drag the first or last work gives: the end is felt, not told. */
const GIVE = .16;
/** A push or a fade, its whole way: slower than a tap, so it carries weight. */
const PLAIN_MS = 520;
/** Past this much of its way, or this fast (px per ms), a let-go turn goes on. */
const ON = .22, FLICK = .35;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
/** The paper settles, gathering and losing speed (as fold.ts asks); a push or fade glides out and comes to rest. */
const easeOf = (kind: Turning) => (t: number): number => (kind === 'paper' ? t * t * (3 - 2 * t) : 1 - (1 - t) ** 4);

export function Leaves({ leaves, turn, way, onMove, start = 0, play = 0, axisOnly = false, covered = false, named }: {
  /** Something lies over it (Focus, a sheet, the curtain): no key, wheel or finger still down from before turns it. */
  covered?: boolean;
  /** What one leaf is called ("work", "chapter"): with a mouse, the turn has a button each way, by that name. */
  named?: string;
  leaves: Leaf[]; turn: Turning; way: Way;
  /** One axis of two (the Lounge's magazines, magazine.ts): it takes only its own way's keys and wheel; the other's keys go
   * on to the turn standing in its work (its chapters across, inside a tiffin that turns up and down). */
  axisOnly?: boolean;
  /** Changed, it plays one turn by itself, on or back: the settings' sample shows a pick this way. */
  play?: number;
  /** A turn has begun under the finger, or the wheel or a key turned: what stands over a card goes (App.tsx, the card's rail). */
  onMove?: () => void;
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
  const ids = leaves.map((l) => l.id), onId = useRef<string | undefined>(ids[at]);
  useLayoutEffect(() => {
    const i = onId.current ? ids.indexOf(onId.current) : -1;
    if (i >= 0 && i !== atRef.current) setAt(i); else if (atRef.current > n - 1) setAt(Math.max(0, n - 1));
  }, [ids.join(' ')]);
  onId.current = ids[at];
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
  /** Carries the turn from where it stands to `to`, then lays the work reached on stage. */
  const settle = (to: number, v?: number): void => {
    cancelAnimationFrame(frame.current);
    const from = sRef.current, ext = way === 'across' ? size.w : size.h, dist = Math.abs(to - from);
    const done = (): void => { setS(0); if (to) setAt((a) => clamp(a + to, 0, n - 1)); };
    if (still.current || dist < 1e-3) { done(); return; }
    const ms = played === 'paper' ? settleMs(dist, v, ext) : Math.max(220, PLAIN_MS * dist), ease = easeOf(played), t0 = performance.now();
    const step = (now: number): void => {
      const t = Math.min(1, (now - t0) / ms);
      setS(from + (to - from) * ease(t));
      if (t < 1) frame.current = requestAnimationFrame(step); else done();
    };
    frame.current = requestAnimationFrame(step);
  };
  /** One work on (1) or back (-1); at the first or last, the little a finger gets there, and back. */
  const go = (d: 1 | -1, v?: number): void => {
    onMove?.();
    const can = d === 1 ? atRef.current < n - 1 : atRef.current > 0;
    if (can) { settle(d, v); return; }
    if (still.current) return;
    setS(d * GIVE * .5); window.setTimeout(() => settle(0), 140);
  };
  // The hand: a drag along the way turns; across it, or a short one, leaves the card's own press alone (shield.ts).
  const hand = useRef<{ x: number; y: number; s0: number; lock: boolean | null; last: number; t: number; v: number; id: number } | null>(null);
  const down = (e: Press<HTMLDivElement>): void => {
    if (!e.isPrimary || e.button !== 0) return;
    cancelAnimationFrame(frame.current);
    hand.current = { x: e.clientX, y: e.clientY, s0: sRef.current, lock: null, last: way === 'across' ? e.clientX : e.clientY, t: e.timeStamp, v: 0, id: e.pointerId };
  };
  const move = (e: Press<HTMLDivElement>): void => {
    const q = hand.current; if (!q || e.pointerId !== q.id) return;
    const dx = e.clientX - q.x, dy = e.clientY - q.y, along = way === 'across' ? dx : dy, cross = way === 'across' ? dy : dx;
    if (q.lock === null) {
      // At the slop exactly it is still the card's press (shield.ts pressOf): taken here, the press would never hear it moved, and break through mid-drag.
      if (Math.hypot(dx, dy) <= SLOP) return;
      q.lock = Math.abs(along) > Math.abs(cross);
      if (!q.lock) return;
      try { box.current?.setPointerCapture(e.pointerId); } catch { /* the pointer is gone */ }
      onMove?.();
    }
    if (!q.lock) return;
    const pos = way === 'across' ? e.clientX : e.clientY, dt = Math.max(1, e.timeStamp - q.t);
    q.v = q.v * .3 + ((pos - q.last) / dt) * .7; q.last = pos; q.t = e.timeStamp;
    const ext = way === 'across' ? size.w : size.h, reach = played === 'paper' ? ext * REACH : ext;
    let p = clamp(q.s0 - along / reach, -1, 1);
    if ((p > 0 && atRef.current >= n - 1) || (p < 0 && atRef.current <= 0)) p *= GIVE;
    setS(p);
  };
  const up = (e: Press<HTMLDivElement>): void => {
    const q = hand.current; if (!q || e.pointerId !== q.id) return;
    hand.current = null;
    if (!q.lock) { if (sRef.current) settle(0); return; }
    const p = sRef.current, v = q.v;
    const d = p > ON || v < -FLICK ? 1 : p < -ON || v > FLICK ? -1 : 0;
    const can = (d === 1 && atRef.current < n - 1) || (d === -1 && atRef.current > 0);
    settle(can ? d : 0, v);
  };
  /** The finger taken away by the system is not one let go (#570): the turn goes back where it began, however far or fast. */
  const cancel = (e: Press<HTMLDivElement>): void => { if (hand.current?.id !== e.pointerId) return; hand.current = null; settle(0); };
  // The finger that broke through into Focus is still down on the card: what it does next turns nothing under it.
  useLayoutEffect(() => { if (covered && hand.current) { hand.current = null; settle(0); } }, [covered]);
  const played0 = useRef(play);
  useEffect(() => { if (play === played0.current) return; played0.current = play; go(atRef.current < n - 1 ? 1 : -1); }, [play]);
  const wheel = useRef(wheeler());
  const onWheel = (e: WheelEvent<HTMLDivElement>): void => {
    if (covered) return;
    if (axisOnly && (way === 'across') !== (Math.abs(e.deltaX) > Math.abs(e.deltaY))) return;
    const d = way === 'across' && Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    const st = wheel.current(d, e.timeStamp);
    if (st) go(st);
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
      if (native.tiffinBeyond) { e.preventDefault(); go(native.tiffinBeyond); return; }
      // The other way's key: the turn inside the work on stage takes it, once (it marks it taken, so it does not come back here).
      if (e.nativeEvent.defaultPrevented) return;
      const inner = box.current?.querySelector<HTMLElement>(':scope > .leaf[data-rel="0"] .leaves');
      if (inner && inner !== e.target) inner.dispatchEvent(new KeyboardEvent('keydown', { key: e.key, bubbles: true, cancelable: true }));
      return;
    }
    e.preventDefault(); go(d);
  };
  const { w, h } = size;
  const shown: JSX.Element[] = [];
  for (const rel of [-1, 0, 1]) {
    const leaf = leaves[at + rel]; if (!leaf) continue;
    const pose = leafPose(played, rel, s, way, w, h);
    // A neighbour not in the turn is kept, unseen, so its picture is there the moment the turn begins.
    const staged = stagedOf(parent, rel, way === 'across' ? 'across' : 'down');
    if (!pose) { shown.push(<div key={leaf.id} className="leaf" data-rel={rel} aria-hidden="true" inert style={{ zIndex: 0, visibility: 'hidden' }}><Staged.Provider value={staged}>{leaf.node}</Staged.Provider></div>); continue; }
    const f = pose.fold, open = f && f.visible.length ? f : null;
    const lit = open ? { cast: rampOf(w, h, open.m, open.n), flap: rampOf(w, h, open.m, [-open.n[0], -open.n[1]]) } : null;
    // How far the leaf over it has gone: the work beneath is in shade until it is uncovered.
    const depth = played === 'paper' ? (s > 0 ? 1 - s : 1 + s) : 0;
    shown.push(<div key={leaf.id} className="leaf" data-rel={rel} aria-hidden={rel !== 0 || undefined} inert={rel !== 0 || undefined}
      style={{ ...pose.style, clipPath: f ? clipOf(f.visible) : undefined }}>
      <Staged.Provider value={staged}>{leaf.node}</Staged.Provider>
      {pose.under && depth > 0 && <i className="leaf-shade" aria-hidden="true" style={{ opacity: Math.round(.55 * depth * 100) / 100 }} />}
    </div>);
    if (open && lit) {
      const k = Math.sin(Math.PI * clamp(rel === -1 ? 1 + s : s, 0, 1));
      shown.push(<i key={`${leaf.id}-cast`} className="leaf-cast" aria-hidden="true" style={{ zIndex: 2, clipPath: clipOf(open.revealed), opacity: Math.round(k ** .6 * 100) / 100, background: `linear-gradient(${lit.cast.deg}deg, rgba(0,0,0,.6) ${lit.cast.from}px, rgba(0,0,0,.22) ${lit.cast.from + 60}px, rgba(0,0,0,0) ${lit.cast.from + 220}px)` }} />);
      shown.push(<div key={`${leaf.id}-flap`} className="leaf-lift" aria-hidden="true" style={{ zIndex: 4, opacity: open.flap.length ? 1 : 0 }}>
        <i className="leaf-back" style={{ ...leaf.look, transform: mirrorOf(open), clipPath: clipOf(open.revealed) }} />
        <i className="leaf-veil" style={{ clipPath: clipOf(open.flap), background: `linear-gradient(${lit.flap.deg}deg, rgba(255,250,240,.2) ${lit.flap.from}px, rgba(14,12,10,.5) ${lit.flap.from + 3}px, rgba(14,12,10,.74) ${lit.flap.from + 140}px, rgba(14,12,10,.6) ${lit.flap.from + 420}px)` }} />
      </div>);
    }
  }
  // tabIndex 0 (P1-4): the Lounge is reached by Tab, and shows where the keys go.
  return <div className="leaves" ref={box} data-turn={played} data-way={way} data-at={at} tabIndex={0}
    onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onWheel={onWheel} onKeyDown={key}>
    {shown}
    {/* A mouse has no swipe (INTERACTION_SPEC: every gesture has a button). A press on one is not the start of a drag. */}
    {named && n > 1 && parent === 0 && <span className="turns" data-way={way} onPointerDown={(e) => e.stopPropagation()}>
      {([[-1, 'Previous', at === 0], [1, 'Next', at === n - 1]] as const).map(([d, word, end]) => <button key={word} className="tap" type="button" aria-label={`${word} ${named}`} title={`${word} ${named}`} disabled={end} onClick={() => { if (!sRef.current) go(d); }}><Arrow /></button>)}
    </span>}
  </div>;
}

const Arrow = (): JSX.Element => <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M9 5l7 7-7 7" /></svg>;
