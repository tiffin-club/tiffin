import { useEffect, useLayoutEffect, useRef, useSyncExternalStore, type CSSProperties, type JSX, type PointerEvent as Press, type RefObject } from 'react';
import type { PageInfo } from './api.js';
import { cardLook } from './badge.js';
import { Passing } from './Passing.js';
import { groundUnder, isShot } from './ready.js';
import { feel } from './feel.js';
import { durationOf, reachOf, type Tap } from './wave.js';
import { ARMED, depthOf, AWAY_AT, GIVE_AT, liftUnheard, pressOf } from './shield.js';
import { hold, ripple, type Hold } from './membrane.js';
import { Leaves, type Hand } from './Leaves.js';
import { Hole, InPlace, useNear } from './InPlace.js';
import { drifts, lentNow, onLent } from './lent.js';
import { pressedOn } from './inplace.js';
import { Wings } from './Light.js';
import { workOf, type Magazine } from './magazine.js';
import type { Turning } from './turning.js';
import type { Lie } from './gestures.js';
import { WAYS, dresses, goes, boundsOf, type Bounds } from './sidework.js';

/** The press's depth (--p), on the work's slot: the page that plays in it (InPlace.tsx) and the membrane's canvas sink with it (styles.css). */
const depthOn = (el: HTMLElement, p: number): void => { el.parentElement?.style.setProperty('--p', String(p)); };

/**
 * The Lounge's reel: the work chosen in the grid (Strip.tsx) with the whole screen, the next a swipe up and the one before a
 * swipe down (Leaves.tsx), each playing as it comes. A quick tap brings the work's rail and its place (App.tsx); a slow press,
 * let go, breaks through the membrane into Focus, where the page is touched (shield.ts). The way out leads to the grid.
 */
export function Reel({ magazines, start, from, turn, quiet, picked, playing, onAt, onOpen, onMenu, onMove, onStage, onTone, news, hand, box, lie = 0, onFace }: { onFace?: (id: string, back: boolean) => void; /** The works lie on their side. */ lie?: Lie;
  /** The Lounge's works, in the grid's order and without an end. */ magazines: Magazine<PageInfo>[];
  /** The key of the work it opens on. */ start: string;
  /** Where the card it was chosen by stands: it comes out of it, to its own screen or the whole one. */ from?: Bounds | null;
  /** How a work turns to the next, as the person chose (turning.ts). */ turn: Turning;
  /** Something covers it (Focus, the curtain, a sheet): what plays is held. */ quiet: boolean;
  /** The work whose rail is up. */ picked?: string;
  /** The page in Focus: when it is left, the reel stands on it. */ playing?: string;
  /** The work on stage, by its key. */ onAt: (key: string) => void;
  /** Broke through: the page in Focus; `torn`, it comes up from behind the torn membrane (membrane.ts). */ onOpen: (id: string, torn: boolean) => void;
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
  // The press under way: one at a time. Its depth is written straight onto the slot (--p), every frame, so nothing waits on React.
  /** On the way in the name and the buttons make room, and the hand lights up when it is time (styles.css). */
  const told = (is: 'goes' | 'may' | null): void => { const a = box.current?.closest('.app'); if (is) a?.setAttribute('data-press', is); else a?.removeAttribute('data-press'); };
  const press = useRef<{ el: HTMLElement; pid: number; id: string; t0: number; x: number; y: number; moved: number; frame: number; skin: Hold } | null>(null);
  const end = (keep = false): void => {
    const q = press.current; if (!q) return;
    cancelAnimationFrame(q.frame); press.current = null; told(null);
    if (!keep) { q.skin.drop(); q.el.removeAttribute('data-held'); q.el.removeAttribute('data-armed'); depthOn(q.el, 0); }
  };
  useEffect(() => () => end(), []);
  const down = (e: Press<HTMLButtonElement>, id: string): void => {
    if (e.button !== 0 || !e.isPrimary) return;
    end();
    const el = e.currentTarget, r = el.getBoundingClientRect();
    // Where the finger is: the work sinks about it.
    el.parentElement?.style.setProperty('--sx', `${e.clientX - r.left}px`); el.parentElement?.style.setProperty('--sy', `${e.clientY - r.top}px`);
    depthOn(el, 0);
    el.setAttribute('data-held', '');
    const skin = still.current ? { depth: () => undefined, tear: () => undefined, drop: () => undefined } : hold(el, e.clientX - r.left, e.clientY - r.top);
    const q = { el, pid: e.pointerId, id, t0: e.timeStamp, x: e.clientX, y: e.clientY, moved: 0, frame: 0, skin };
    press.current = q;
    const t0 = performance.now();
    let gave = false;
    const tick = (now: number): void => {
      if (press.current !== q) return;
      const ms = now - t0;
      const p = depthOf(ms);
      depthOn(el, p); skin.depth(p);
      if (ms >= AWAY_AT && ms < AWAY_AT + 100) told('goes');
      if (!gave && ms >= GIVE_AT) { gave = true; feel('give'); }
      if (pressOf(ms, q.moved, false) === 'focus') {
        // Armed: the work sinks one step more and ticks, and waits. Nothing opens under a finger still down; one that moves now
        // was turning all along (owner 12-23: a swipe after a rest went into Focus).
        el.setAttribute('data-armed', ''); depthOn(el, ARMED); told('may'); feel('give');
        return;
      }
      q.frame = requestAnimationFrame(tick);
    };
    q.frame = requestAnimationFrame(tick);
  };
  const move = (e: Press<HTMLButtonElement>): void => {
    const q = press.current; if (!q) return;
    q.moved = Math.max(q.moved, Math.hypot(e.clientX - q.x, e.clientY - q.y));
    if (pressOf(0, q.moved, false) === 'none') end();
  };
  /** The quick tap's ripple (wave.ts, drawn by membrane.ts): from the finger out to the far corner; the work gives a little as it leaves. */
  const wave = (el: HTMLElement, cx: number, cy: number): void => {
    const r = el.getBoundingClientRect(), x = cx - r.left, y = cy - r.top, reach = reachOf(x, y, r.width, r.height);
    if (!still.current) {
      ripple(el, x, y, reach);
      el.removeAttribute('data-thud'); void el.offsetWidth; el.setAttribute('data-thud', '');
      window.setTimeout(() => el.removeAttribute('data-thud'), durationOf(reach));
    }
  };
  const up = (e: Press<HTMLButtonElement>): void => {
    const q = press.current; if (!q) return;
    const did = pressOf(e.timeStamp - q.t0, q.moved, true);
    end(did === 'focus');
    if (did === 'focus') {
      // Torn: one heavy beat, the hole opens over the screen, and Focus is under it at once, coming up from behind.
      if (e.pointerType === 'touch') liftUnheard(q.el);
      feel('breach'); q.skin.tear();
      q.el.removeAttribute('data-held'); q.el.removeAttribute('data-armed'); depthOn(q.el, 0);
      onOpen(q.id, !still.current);
    } else if (did === 'menu') {
      // The tap that puts the rail away sends no ripple: it ran on for a second after the rail had gone (12-23).
      if (picked !== q.id) wave(q.el, e.clientX, e.clientY);
      onMenu(q.id, { x: e.clientX, y: e.clientY });
    }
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
