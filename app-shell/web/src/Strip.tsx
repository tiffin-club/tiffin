import { forwardRef, useEffect, useRef, useState, type CSSProperties, type JSX, type PointerEvent as Press, type ReactNode } from 'react';
import { madeWith } from './modelname.js';
import type { PageInfo } from './api.js';
import { cardLook } from './badge.js';
import { Brolly } from './Brolly.js';
import { inked, isShot, onShot } from './ready.js';
import { Eye, Fork } from './icons.js';
import { feel } from './feel.js';
import { durationOf, reachOf, type Tap } from './wave.js';
import { ARMED, depthOf, GIVE_AT, liftUnheard, pressOf } from './shield.js';
import { hold, ripple, type Hold } from './membrane.js';
import { Leaves, type Leaf } from './Leaves.js';
import { InPlace } from './InPlace.js';
import { AFTER, BEHIND, pressedOn } from './inplace.js';
import type { Magazine } from './magazine.js';
import { categoryName } from './category.js';
import { dayName } from './dates.js';
import type { Turning } from './turning.js';
import { stageKeys } from './stageKeys.js';

/** How far a remembered card is dragged sideways before it is forgotten, in CSS pixels. */
export const AWAY = 96;

/** A shelf of the Lounge: its pages and the name it is filed under (none for the Lounge's own). */
export type Shelf = { id: 'lounge' | 'uploads' | 'saved' | 'shared' | 'read' | 'remembered'; label?: string; pages: PageInfo[] };

/**
 * A face of the home, every card big (the earlier Mine's). The Lounge (owner 2026-12-20, final): one work full screen at a
 * time, its featured page first, the next a sideways swipe away (pager). Mine, scrolled up and down: the person's uploads,
 * what they saved, what was shared with them, what they read.
 * Nothing here plays: a card is a page's
 * picture (or its colour) and its name. A quick tap brings up the card's rail beside it (App.tsx); a slow press, let go, breaks through the shield into Focus (shield.ts).
 */
/**
 * The press's depth (--p), on the card and on its slot: the page that plays in place over the card (InPlace.tsx) and the
 * membrane's canvas over it sink with the card (styles.css), as the poster did before #873.
 */
const depthOn = (el: HTMLElement, p: number): void => { el.style.setProperty('--p', String(p)); el.parentElement?.style.setProperty('--p', String(p)); };

/** How far the line under a card's name lifts the name, told to it as the line comes: the name glides there and back (styles.css name-lift). */
const lifts = (says: HTMLElement | null): void => says?.parentElement?.style.setProperty('--says', `${says.offsetHeight + 4}px`);

export const Strip = forwardRef<HTMLDivElement, {
  shelves: Shelf[];
  /** The Lounge's featured page: the first not yet read, full screen at the top, under the header. */
  featured?: PageInfo;
  /** Someone else played this page of the person's since they last opened it (strip.ts isNews): its card is lit. */
  news: (p: PageInfo) => boolean;
  /** What the Lounge shows while it holds nothing (First.tsx). */
  empty?: ReactNode;
  /** Broke through the shield: the page in Focus; `torn`, it comes up from behind the torn membrane (membrane.ts). */
  onOpen: (id: string, shelf: Shelf['id'], torn?: boolean) => void;
  /** A quick tap (or Enter): the card's rail, beside it on the screen's right edge; a tap says where, so the rail rises in its wave's order. */
  onMenu: (id: string, shelf: Shelf['id'], tap?: Tap) => void;
  /** The Lounge (owner 2026-12-20, final spec): one work full screen at a time, the next one a sideways swipe away, as the earlier Mine. */
  pager?: boolean;
  /** The Lounge: a work changed since the person last looked breathes once in a while (living pages design: one slow cycle). */
  since?: number;
  /** A tap on a work's maker: their page (Maker.tsx). */
  onMaker?: (id: string) => void;
  /** Mine's remembered works (rank.ts): a card dragged sideways off its shelf is forgotten, its signal wiped. */
  onForget?: (id: string) => void;
  /** The pager's turn, as the person chose (turning.ts; owner 2026-12-20: paper by default). */
  turn?: Turning;
  /** Something covers the Lounge (Focus, the curtain, a sheet): its cards stand as posters (M1, inplace.ts). */
  quiet?: boolean;
  /** The app has just opened: the work on screen comes up from its own colour, not from its picture (opened.ts). */
  opening?: boolean;
  /** The card whose rail is up: it says what it is. */
  picked?: string;
  /** That rail is on its way out, and what the card says goes with it. */
  leaving?: boolean;
  /** The work that came on stage. */
  onStage?: (id: string) => void;
  /** The Lounge's magazines, in the person's order and without an end (magazine.ts): one of each on stage at a time. */
  magazines?: Magazine<PageInfo>[];
  /** Mine (owner 2026-12-20): a tap opens the work in Focus at once, with no shield to break. */
  tapOpens?: boolean;
  /** The pager began to turn: what stands over a card goes. */
  onTurn?: () => void;
}>(function Strip({ shelves, featured, news, empty, onOpen, onMenu, pager = false, since, onMaker, onForget, turn = 'paper', magazines, onTurn, tapOpens = false, quiet = false, opening = false, picked, leaving = false, onStage }, ref): JSX.Element {
  // The work on screen loads alone until it has drawn, or 4 s after the works came have gone by: on a first visit too, where nothing was kept to open on (review 12-23).
  // Then the next one down, once that has drawn the one under it, then the one before (inplace.ts), 4 s apart at most.
  const [upTo, setUpTo] = useState(0), here = Boolean(magazines?.length);
  const came = (n: number): void => setUpTo((u) => Math.max(u, n));
  useEffect(() => { if (!here) return; const t = [setTimeout(() => came(1), 4000), setTimeout(() => came(AFTER), 8000), setTimeout(() => came(BEHIND), 12000)]; return () => t.forEach(clearTimeout); }, [here]);
  // A remembered card being dragged away: it follows the finger sideways, and past AWAY it goes.
  const drag = useRef<{ el: HTMLElement; id: string; x: number; dx: number } | null>(null);
  // The press under way: one card at a time. Its depth is written straight onto the card (--p), every frame, so nothing waits on React.
  const press = useRef<{ el: HTMLElement; pid: number; id: string; shelf: Shelf['id']; t0: number; x: number; y: number; moved: number; frame: number; skin: Hold } | null>(null);
  const still = useRef(matchMedia('(prefers-reduced-motion: reduce)').matches);
  const end = (keep = false): void => {
    const q = press.current; if (!q) return;
    cancelAnimationFrame(q.frame); press.current = null;
    if (!keep) { q.skin.drop(); q.el.removeAttribute('data-held'); q.el.removeAttribute('data-armed'); depthOn(q.el, 0); }
  };
  useEffect(() => () => end(), []);
  useEffect(() => (pager && !quiet ? stageKeys() : undefined), [pager, quiet]);
  const down = (e: Press<HTMLButtonElement>, id: string, shelf: Shelf['id']): void => {
    if (e.button !== 0 || !e.isPrimary) return;
    end();
    const el = e.currentTarget, r = el.getBoundingClientRect();
    // Where the finger is, for the card and for its slot: the page playing over the card sinks about it.
    for (const at of [el, el.parentElement]) { at?.style.setProperty('--sx', `${e.clientX - r.left}px`); at?.style.setProperty('--sy', `${e.clientY - r.top}px`); }
    depthOn(el, 0);
    el.setAttribute('data-held', '');
    const skin = still.current || tapOpens ? { depth: () => undefined, tear: () => undefined, drop: () => undefined } : hold(el, e.clientX - r.left, e.clientY - r.top);
    const q = { el, pid: e.pointerId, id, shelf, t0: e.timeStamp, x: e.clientX, y: e.clientY, moved: 0, frame: 0, skin };
    press.current = q;
    const t0 = performance.now();
    let gave = tapOpens;
    const tick = (now: number): void => {
      if (press.current !== q) return;
      const ms = now - t0;
      const p = depthOf(ms);
      depthOn(el, p); skin.depth(p);
      if (!gave && ms >= GIVE_AT) { gave = true; feel('give'); }
      if (pressOf(ms, q.moved, false) === 'focus') {
        // Armed: the card sinks one step more and ticks, and waits. Nothing opens under a finger still down; one that moves now
        // was scrolling all along (owner 12-23: a swipe after a rest went into Focus).
        el.setAttribute('data-armed', ''); depthOn(el, ARMED); feel('give');
        return;
      }
      q.frame = requestAnimationFrame(tick);
    };
    q.frame = requestAnimationFrame(tick);
  };
  const move = (e: Press<HTMLButtonElement>): void => {
    const g = drag.current;
    if (g) { g.dx = e.clientX - g.x; g.el.style.setProperty('--dx', `${g.dx}px`); g.el.style.setProperty('--fade', String(Math.max(0.2, 1 - Math.abs(g.dx) / (AWAY * 2.2)))); return; }
    const q = press.current; if (!q) return;
    if (onForget && q.shelf === 'remembered' && Math.abs(e.clientX - q.x) > 12 && Math.abs(e.clientX - q.x) > Math.abs(e.clientY - q.y)) {
      const slot = q.el.parentElement as HTMLElement; end();
      drag.current = { el: slot, id: q.id, x: q.x, dx: e.clientX - q.x }; slot.setAttribute('data-drag', '');
      try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* the pointer is gone */ }
      return;
    }
    q.moved = Math.max(q.moved, Math.hypot(e.clientX - q.x, e.clientY - q.y));
    if (pressOf(0, q.moved, false) === 'none') end();
  };
  const letGo = (): void => {
    const g = drag.current; if (!g) return;
    drag.current = null; g.el.removeAttribute('data-drag');
    if (Math.abs(g.dx) >= AWAY && onForget) {
      g.el.style.setProperty('--dx', `${Math.sign(g.dx) * 120}vw`); g.el.style.setProperty('--fade', '0'); g.el.setAttribute('data-gone', '');
      window.setTimeout(() => onForget(g.id), still.current ? 0 : 240);
    } else { g.el.style.setProperty('--dx', '0px'); g.el.style.setProperty('--fade', '1'); }
  };
  /** The quick tap's ripple (wave.ts, drawn by membrane.ts): from the finger out to the far corner; the card gives a little as it leaves. */
  const wave = (el: HTMLElement, cx: number, cy: number): void => {
    const r = el.getBoundingClientRect(), x = cx - r.left, y = cy - r.top, reach = reachOf(x, y, r.width, r.height);
    if (!still.current) {
      ripple(el, x, y, reach);
      el.removeAttribute('data-thud'); void el.offsetWidth; el.setAttribute('data-thud', '');
      window.setTimeout(() => el.removeAttribute('data-thud'), durationOf(reach));
    }
  };
  const up = (e: Press<HTMLButtonElement>): void => {
    if (drag.current) { letGo(); return; }
    const q = press.current; if (!q) return;
    const did = pressOf(e.timeStamp - q.t0, q.moved, true);
    end(did === 'focus');
    if (did === 'focus') {
      // Torn: one heavy beat, the hole opens over the screen, and Focus is under it at once, coming up from behind.
      if (e.pointerType === 'touch') liftUnheard(q.el);
      feel('breach'); q.skin.tear();
      q.el.removeAttribute('data-held'); q.el.removeAttribute('data-armed'); depthOn(q.el, 0);
      onOpen(q.id, q.shelf, !still.current);
    } else if (did === 'menu' && tapOpens) onOpen(q.id, q.shelf);
    else if (did === 'menu') {
      // The tap that puts the rail away sends no ripple: it ran on for a second after the rail had gone (12-23).
      if (picked !== q.id || leaving) wave(q.el, e.clientX, e.clientY);
      onMenu(q.id, q.shelf, { x: e.clientX, y: e.clientY });
    }
  };
  const card = (p: PageInfo, s: Shelf['id'], hero = false): JSX.Element => {
    const lit = news(p);
    const breath = since !== undefined && (p.changed ?? 0) > since;
    return <div key={p.id} className="slot" data-hero={hero ? '' : undefined} data-picked={picked === p.id ? '' : undefined} data-leaving={picked === p.id && leaving ? '' : undefined} data-breath={breath ? '' : undefined} data-bare={hero && !p.cover ? '' : undefined} data-shot={hero && isShot(p.cover) ? '' : undefined} style={pager ? { '--tint': p.color } as CSSProperties : undefined}>
      <button className="card tap" type="button" tabIndex={quiet ? -1 : undefined} data-page={p.id} data-news={lit ? '' : undefined} aria-label={lit ? `${p.title}, played since you last looked` : p.title} style={hero && !p.cover ? { ...cardLook(p), ...inked(p.color) } : cardLook(p)}
        onPointerDown={(e) => { pressedOn(e.currentTarget.parentElement); down(e, p.id, s); }} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { letGo(); end(); }} onPointerLeave={(e) => { if (!drag.current && e.pointerId === press.current?.pid && e.pointerType !== 'touch') end(); }}
        onContextMenu={(e) => e.preventDefault()}
        // A finger's press ends by its move or its lift, never by a leave, and only the pressing pointer's own leave counts: when
        // the page playing over the card (InPlace.tsx) changes what lies under the point, the browser moves another pointer's
        // hover off the card while the finger stays, and the press into Focus broke there (owner 12-21).
        // The keyboard's way in: Enter or Space brings up the rail, whose Open opens the page (a press has no key of its own).
        onClick={(e) => { if (e.detail === 0) { pressedOn(e.currentTarget.parentElement); if (tapOpens) onOpen(p.id, s); else onMenu(p.id, s); } }}>{hero && !p.cover && <Brolly />}</button>
      {pager && hero && <InPlace p={p} quiet={quiet} upTo={upTo} onDrawn={(staged) => came(staged === 0 ? 1 : staged === 1 ? AFTER : BEHIND)} onStage={onStage} />}
      {hero && <i className="card-shade" />}
      {pager && hero && p.cover && <span className="still-on" data-shot={isShot(p.cover) ? '' : undefined} style={onShot(p.color) as CSSProperties} aria-hidden="true"><Brolly /></span>}
      <span className="card-name">{hero && (categoryName(p.feat?.cat) || p.made) && <small className="card-cat">{[categoryName(p.feat?.cat), p.made ? dayName(p.made) : ''].filter(Boolean).join(' · ')}</small>}{hero && p.madeWith && <small className="card-made">{madeWith(p.madeWith.models, p.madeWith.thinking).join(' + ')}</small>}{p.title}{hero && picked === p.id && p.subtitle && <small className="card-says" ref={lifts}>{p.subtitle}</small>}</span>
      {pager && p.maker && onMaker && <button className="card-maker tap" type="button" tabIndex={quiet ? -1 : undefined} onClick={() => onMaker(p.id)}>@{p.maker.name}</button>}
      {p.views !== undefined && <span className="card-count" aria-label={`${p.views} views, ${p.remixes ?? 0} remixes`}><Eye />{p.views}<Fork size={14} />{p.remixes ?? 0}</span>}
    </div>;
  };
  const shown = shelves.filter((s) => s.pages.length);
  // The Lounge (magazine.ts; owner 12-23): one work a turn, up and down, turned as the person chose (Leaves.tsx). Each tiffin
  // stands there once a round, on the chapter it opens on; its other chapters are met inside it, in Focus, and on later
  // rounds. It never ends (magazine.ts endless).
  if (pager) {
    const mags = magazines ?? [];
    const work = (m: Magazine<PageInfo>, i: number): Leaf => {
      const p = m.chapters[m.at] ?? m.chapters[0]!, first = i === 0 && p.id === featured?.id;
      return { id: m.key, look: cardLook(p), node: <section className="shelf" aria-label={first ? 'Featured' : 'Lounge'} data-shelf={first ? 'featured' : 'lounge'}>{card(p, 'lounge', true)}</section> };
    };
    return <div className="strip" ref={ref} data-featured={featured ? '' : undefined} data-pager="" data-opening={opening ? '' : undefined}>
      {mags.length ? <Leaves turn={turn} way="down" axisOnly onMove={onTurn} covered={quiet} named="work" leaves={mags.map(work)} />
        : empty}
    </div>;
  }
  return <div className="strip" ref={ref} data-featured={featured ? '' : undefined}>
    {featured && <section className="shelf" aria-label="Featured" data-shelf="featured">{card(featured, 'lounge', true)}</section>}
    {shown.length ? shown.map((s) => <section key={s.id} className="shelf" id={s.id} aria-label={s.label ?? 'Lounge'} data-shelf={s.id}>
      {s.label && <h2 className="shelf-name">{s.label}</h2>}
      {s.pages.filter((p) => p !== featured).map((p) => card(p, s.id))}
    </section>) : empty}
  </div>;
});
