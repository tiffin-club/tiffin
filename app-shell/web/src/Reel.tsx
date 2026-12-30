import { useEffect, useLayoutEffect, useRef, useSyncExternalStore, type CSSProperties, type JSX, type PointerEvent as Press, type RefObject } from 'react';
import type { PageInfo } from './api.js';
import { cardLook } from './badge.js';
import { Passing } from './Passing.js';
import { groundUnder, isShot } from './ready.js';
import { feel } from './feel.js';
import type { Tap } from './wave.js';
import { HOLD_MS, liftUnheard, pressOf } from './shield.js';
import { Leaves, type Hand } from './Leaves.js';
import { Hole, InPlace, useNear } from './InPlace.js';
import { drifts, lentNow, onLent } from './lent.js';
import { pressedOn } from './inplace.js';
import { Wings } from './Light.js';
import { workOf, type Magazine } from './magazine.js';
import type { Turning } from './turning.js';
import type { Lie } from './gestures.js';
import { WAYS, dresses, goes, boundsOf, type Bounds } from './sidework.js';

/**
 * The Lounge's reel: the work chosen in the grid (Strip.tsx) with the whole screen, the next a swipe up and the one before a
 * swipe down (Leaves.tsx), each playing as it comes. A quick tap brings the work's rail and its place (App.tsx); a finger that rests
 * on it, let go, goes into its hands as the hand's button does (shield.ts), and the work itself never moves for it. The way out leads to the grid.
 */
export function Reel({ magazines, start, from, turn, quiet, playing, onAt, onOpen, onMenu, onMove, onStage, onTone, news, hand, box, lie = 0, onFace }: { onFace?: (id: string, back: boolean) => void; /** The works lie on their side. */ lie?: Lie;
  /** The Lounge's works, in the grid's order and without an end. */ magazines: Magazine<PageInfo>[];
  /** The key of the work it opens on. */ start: string;
  /** Where the card it was chosen by stands: it comes out of it, to its own screen or the whole one. */ from?: Bounds | null;
  /** How a work turns to the next, as the person chose (turning.ts). */ turn: Turning;
  /** Something covers it (Focus, the curtain, a sheet): what plays is held. */ quiet: boolean;
  /** The page in Focus: when it is left, the reel stands on it. */ playing?: string;
  /** The work on stage, by its key. */ onAt: (key: string) => void;
  /** A finger rested on it and was let go: the work is touched. */ onOpen: (id: string) => void;
  /** A quick tap, Enter or Space: the work's rail; a tap says where, so the rail rises in its wave's order. */ onMenu: (id: string, tap?: Tap) => void;
  /** A turn began under the finger, the wheel or a key. */ onMove: () => void;
  onStage: (id: string) => void;
  /** The colour at the top of the page that plays, as it says it. */ onTone: (c: string) => void;
  news: (p: PageInfo) => boolean; /** A turn or a work asked for from outside: its place's buttons (App.tsx). */ hand: RefObject<Hand | null>; box: RefObject<HTMLDivElement | null>;
}): JSX.Element {
  const lent = useSyncExternalStore(onLent, lentNow)?.key;
  const still = useRef(matchMedia('(prefers-reduced-motion: reduce)').matches), [upTo, said] = useNear(), at = useRef(start);
  // Out of its card, and the keys are its own from the first.
  useLayoutEffect(() => {
    if (from && !still.current && box.current) { const at = boundsOf(box.current), way = at.r ? 'open' : 'whole'; drifts(goes(box.current, from, at, at, way), WAYS[way].on); dresses(way, way === 'open' ? '.view-more, .view-hand, .view-play, .view-sound, .view-acts, .view-say' : '.focus-more, .focus-pause, .focus-hand, .focus-say, .focus-sound, .reel-name'); }
    box.current?.querySelector<HTMLElement>('.leaves')?.focus({ preventScroll: true });
  }, []);
  // A key nobody has is the reel's: the work that had the keyboard may have turned away with it.
  useEffect(() => {
    if (quiet) return;
    const on = (e: KeyboardEvent): void => {
      const leaves = box.current?.querySelector<HTMLElement>('.leaves');
      if (!leaves || !(e.target === document.body || (e.target instanceof Element && e.target.closest('.held'))) || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !/^(Arrow|Page)/.test(e.key)) return;
      e.preventDefault(); leaves.focus({ preventScroll: true }); leaves.dispatchEvent(new KeyboardEvent('keydown', { key: e.key, bubbles: true, cancelable: true }));
    };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, [quiet]);
  // Out of Focus it stands on the work just left: Focus may have gone on to another tiffin's.
  const was = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    if (playing) { was.current = playing; return; }
    const id = was.current, i = magazines.findIndex((m) => m.key === at.current); was.current = undefined;
    if (!id || !magazines[i] || workOf(magazines[i]).id === id) return;
    const off = (has: (m: Magazine<PageInfo>) => boolean): number => magazines.reduce((best, m, k) => (has(m) && (best < 0 || Math.abs(k - i) < Math.abs(best - i)) ? k : best), -1);
    const own = off((m) => workOf(m).id === id), to = own >= 0 ? own : off((m) => m.chapters.some((c) => c.id === id));
    if (to >= 0) hand.current?.to(magazines[to]!.key);
  }, [playing]);
  // The press under way: one at a time. The work stays as it is under it; only the hand's button lights once it may be let go (styles.css).
  const lit = (is: boolean): void => { box.current?.closest('.app')?.toggleAttribute('data-press', is); };
  const press = useRef<{ el: HTMLElement; pid: number; id: string; t0: number; x: number; y: number; moved: number; timer: number } | null>(null);
  const end = (): void => { const q = press.current; if (!q) return; clearTimeout(q.timer); press.current = null; lit(false); };
  useEffect(() => () => end(), []);
  const down = (e: Press<HTMLButtonElement>, id: string): void => {
    if (e.button !== 0 || !e.isPrimary) return;
    end();
    press.current = { el: e.currentTarget, pid: e.pointerId, id, t0: e.timeStamp, x: e.clientX, y: e.clientY, moved: 0, timer: window.setTimeout(() => { lit(true); feel('give'); }, HOLD_MS) };
  };
  const move = (e: Press<HTMLButtonElement>): void => {
    const q = press.current; if (!q) return;
    q.moved = Math.max(q.moved, Math.hypot(e.clientX - q.x, e.clientY - q.y));
    if (pressOf(0, q.moved, false) === 'none') end();
  };
  const up = (e: Press<HTMLButtonElement>): void => {
    const q = press.current; if (!q) return;
    const did = pressOf(e.timeStamp - q.t0, q.moved, true);
    end();
    if (did === 'focus') { if (e.pointerType === 'touch') liftUnheard(q.el); onOpen(q.id); }
    else if (did === 'menu') onMenu(q.id, { x: e.clientX, y: e.clientY });
  };
  const card = (m: Magazine<PageInfo>): JSX.Element => {
    const p = workOf(m), shot = isShot(p.cover) ? '' : undefined;
    return <>{p.cover && !p.slides && <Wings picture={p.cover} />}<div className="slot" data-lead="" data-bare={p.cover ? undefined : ''} data-shot={shot} style={{ '--tint': p.color } as CSSProperties}>
      <button className="card tap" type="button" data-page={p.id} aria-label={news(p) ? `${p.title}, played since you last looked` : p.title} style={cardLook(p)}
        onPointerDown={(e) => { pressedOn(e.currentTarget.parentElement); down(e, p.id); }} onPointerMove={move} onPointerUp={up} onPointerCancel={() => end()} onPointerLeave={(e) => { if (e.pointerId === press.current?.pid && e.pointerType !== 'touch') end(); }}
        onContextMenu={(e) => e.preventDefault()}
        // A finger's press ends by its move or its lift, never by a leave, and only the pressing pointer's own leave counts: when
        // the page playing over the card (InPlace.tsx) changes what lies under the point, the browser moves another pointer's
        // hover off the card while the finger stays, and the press into Focus broke there (owner 12-21).
        // The keyboard's way in: Enter or Space brings up the rail, whose Open opens the page (a press has no key of its own).
        onClick={(e) => { if (e.detail === 0) { pressedOn(e.currentTarget.parentElement); onMenu(p.id); } }}></button>
      {m.key === lent ? <Hole p={p} onNear={said} onStage={onStage} /> : <InPlace p={p} quiet={quiet} upTo={upTo} onNear={said} onStage={onStage} onTone={onTone} onFace={onFace} slides voice />}
      <span className="still-on" data-bare={p.cover ? undefined : ''} data-shot={shot} aria-hidden="true"><Passing on={groundUnder(p)} /></span>
    </div></>;
  };
  return <div className="reel" ref={box} role="region" aria-label="Lounge, one work at a time">
    <Leaves turn={turn} way="down" axisOnly lie={lie} start={Math.max(0, magazines.findIndex((m) => m.key === start))} covered={quiet} hand={hand} onMove={onMove} onAt={(key) => { at.current = key; onAt(key); }}
      leaves={magazines.map((m) => ({ id: m.key, look: () => cardLook(workOf(m)), node: () => card(m) }))} />
  </div>;
}
