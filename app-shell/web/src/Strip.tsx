import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type CSSProperties, type JSX, type PointerEvent as Press, type ReactNode } from 'react';
import type { PageInfo } from './api.js';
import { cardLook } from './badge.js';
import { isShot } from './ready.js';
import { Dots } from './icons.js';
import { feel } from './feel.js';
import { durationOf, reachOf, type Tap } from './wave.js';
import { ARMED, depthOf, GIVE_AT, growOf, type Held, liftUnheard, pressOf, shrinkOf } from './shield.js';
import { hold, ripple, type Hold } from './membrane.js';
import { Staged } from './Leaves.js';
import { InPlace } from './InPlace.js';
import { mayLoad, pressedOn } from './inplace.js';
import { drawnIn, rowAt, rowsOf, stagesOf, type Spot } from './feed.js';
import type { Magazine } from './magazine.js';
import { stageKeys } from './stageKeys.js';

/** The shelf a page stands on. */
export type Shelf = { id: 'lounge' | 'uploads' | 'saved' | 'shared' | 'read' | 'remembered'; label?: string; pages: PageInfo[] };

/** The press's depth (--p), on the work's picture: the page that plays in it (InPlace.tsx) and the membrane's canvas sink with it (styles.css). */
const depthOn = (el: HTMLElement, p: number): void => { el.parentElement?.style.setProperty('--p', String(p)); };

/** How many works are drawn at first, and how many more each time the end comes near. */
const FEW = 8, MORE = 10;
/** The scroll has come to rest: only then does another work play, so nothing heavy starts under the finger. */
const RESTS_MS = 140;
/** A page's way back into its card. */
const HOME_MS = 320;

/**
 * The Lounge (feed.ts): the works in rows under the header, up and down, without an end (magazine.ts). Each is its picture, with
 * its name and its maker under it and nothing over it; the one scrolled to plays, muted and untouched. A quick tap, or the
 * dots by its name, brings up the work's rail (App.tsx); a slow press, let go, breaks through the shield into Focus (shield.ts).
 */
export const Strip = forwardRef<HTMLDivElement, {
  /** Someone else played this page of the person's since they last opened it (strip.ts isNews): its card is lit. */
  news: (p: PageInfo) => boolean;
  /** What the Lounge shows while it holds nothing (First.tsx). */
  empty?: ReactNode;
  /** Broke through the shield: the page in Focus; `torn`, it comes up from behind the torn membrane (membrane.ts). */
  onOpen: (id: string, shelf: Shelf['id'], torn?: boolean) => void;
  /** A quick tap, Enter or the dots: the work's rail, beside it; a tap says where, so the rail rises in its wave's order. */
  onMenu: (id: string, shelf: Shelf['id'], tap?: Tap, picture?: HTMLElement) => void;
  /** A work changed since the person last looked breathes once in a while (living pages design: one slow cycle). */
  since?: number;
  /** A tap on a work's maker: their page (Maker.tsx). */
  onMaker?: (id: string) => void;
  /** Something covers the Lounge (Focus, the curtain, a sheet): what plays is held (inplace.ts). */
  quiet?: boolean;
  /** The app has just opened: the first work comes up from its own colour (opened.ts). */
  opening?: boolean;
  /** The work whose rail is up: the others stand back. */
  picked?: string;
  /** The page in Focus: when it is left, the Lounge has it in sight. */
  playing?: string;
  /** The work that plays now. */
  onStage?: (id: string) => void;
  /** The Lounge's works, in the person's order and without an end: one of each tiffin a round. */
  magazines: Magazine<PageInfo>[];
}>(function Strip({ news, empty, onOpen, onMenu, since, onMaker, magazines, quiet = false, opening = false, picked, playing, onStage }, ref): JSX.Element {
  const box = useRef<HTMLDivElement>(null);
  const still = useRef(matchMedia('(prefers-reduced-motion: reduce)').matches);
  useImperativeHandle(ref, () => box.current!);
  // Where each card near the screen stands, as it says itself: a work loads once all nearer ones stand (inplace.ts mayLoad).
  const near = useRef(new Map<unknown, { staged: number; stands: boolean }>()), [upTo, setUpTo] = useState(0);
  const said = useCallback((card: unknown, at: { staged: number; stands: boolean } | null): void => { if (at) near.current.set(card, at); else near.current.delete(card); setUpTo(mayLoad(near.current.values())); }, []);
  const [count, setCount] = useState(FEW), shown = magazines.slice(0, count);
  /** How far each work is from playing, by its key; the first plays until the rows have been measured. */
  const [stages, setStages] = useState<ReadonlyMap<string, number> | null>(null);
  const pictures = (): HTMLElement[] => [...(box.current?.querySelectorAll<HTMLElement>('.slot') ?? [])];
  /** Laid out, not as it is seen: the face may still be turning with the cube. */
  const spots = (): Spot[] => pictures().map((e) => ({ top: e.offsetTop, height: e.offsetHeight }));
  /** Where a page stands in its card, and how far its card is from the stage's corner, for Focus to lay it over the whole stage. */
  const place = (): void => {
    const el = box.current; if (!el?.clientWidth) return;
    const stage = { w: el.clientWidth, h: el.clientHeight };
    el.style.setProperty('--w', `${stage.w}px`); el.style.setProperty('--h', `${stage.h}px`); el.style.setProperty('--shape', String(stage.w / stage.h));
    // Read all, then write all.
    const all = pictures().map((e, i) => ({ e, x: e.offsetLeft, y: e.offsetTop - el.scrollTop, w: e.offsetWidth, h: e.offsetHeight, lead: i === 0 }));
    for (const c of all) {
      const d = drawnIn(c, stage, c.lead);
      for (const [k, v] of Object.entries({ '--fw': `${d.w}px`, '--fh': `${d.h}px`, '--s': String(d.s), '--fx': `${d.x}px`, '--x': `${c.x}px`, '--y': `${c.y}px` })) c.e.style.setProperty(k, v);
    }
  };
  /** A card as Focus's way in and out measures it. */
  const heldOf = (e: HTMLElement): Held => { const n = (k: string): number => parseFloat(e.style.getPropertyValue(k)) || 0; return { x: e.offsetLeft, y: e.offsetTop - box.current!.scrollTop, w: e.offsetWidth, h: e.offsetHeight, s: n('--s') || 1, fx: n('--fx'), round: parseFloat(getComputedStyle(e).borderRadius) || 0 }; };
  /** Left, the page goes back into its card. */
  const goBack = (slot: HTMLElement | undefined): void => {
    const page = slot?.querySelector<HTMLElement>('.card-live'); if (!slot || !page || still.current) return;
    slot.setAttribute('data-back', '');
    page.animate(shrinkOf(heldOf(slot), box.current!.clientWidth, page.offsetWidth), { duration: HOME_MS, easing: 'cubic-bezier(.32, .72, 0, 1)' }).finished.catch(() => undefined).then(() => slot.removeAttribute('data-back'));
  };
  const keys = shown.map((m) => m.key).join(' '), now = useRef(shown); now.current = shown;
  /** What plays, once the scroll rests; and more works drawn before the end comes into sight. */
  const rest = (): void => {
    const el = box.current; if (!el?.clientHeight || !now.current.length) return;
    const at = spots(), rows = rowsOf(at), r = rowAt(at, rows, el.scrollTop, el.scrollTop + el.clientHeight, el.scrollTop < 8);
    const next = new Map([...stagesOf(rows, r)].map(([i, far]) => [now.current[i]!.key, far] as const));
    setStages((was) => (was && was.size === next.size && [...next].every(([k, v]) => was.get(k) === v) ? was : next));
  };
  const grow = (): void => { const el = box.current; if (el && el.clientHeight && el.scrollHeight - el.scrollTop - el.clientHeight * 2 < 0) setCount((c) => (c < magazines.length ? c + MORE : c)); };
  useLayoutEffect(() => { place(); rest(); grow(); }, [keys, magazines.length]);
  useEffect(() => {
    const el = box.current; if (!el) return;
    let t = 0;
    const scrolled = (): void => { grow(); clearTimeout(t); t = window.setTimeout(rest, RESTS_MS); };
    el.addEventListener('scroll', scrolled, { passive: true });
    const ro = new ResizeObserver(() => { place(); rest(); grow(); }); ro.observe(el);
    return () => { clearTimeout(t); el.removeEventListener('scroll', scrolled); ro.disconnect(); };
  }, [magazines.length]);
  // Focus lays the page's own frame over the whole stage from where its card stands now, and leaving it has the work just left in sight.
  const was = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    if (playing) { if (!was.current) place(); was.current = playing; return; }
    const id = was.current, el = box.current; was.current = undefined;
    if (!id || !el) return;
    const i = magazines.findIndex((m) => m.chapters[m.at]?.id === id), on = pictures().filter((e) => e.firstElementChild?.getAttribute('data-page') === id);
    if (on.some((e) => e.offsetTop < el.scrollTop + el.clientHeight && e.offsetTop + e.offsetHeight > el.scrollTop)) { goBack(on.find((e) => e.querySelector('.card-live'))); return; }
    if (i < 0) return;
    if (i >= count) setCount(i + MORE);
    requestAnimationFrame(() => pictures()[i]?.scrollIntoView({ block: 'center' }));
  }, [playing]);
  // The press under way: one card at a time. Its depth is written straight onto the card (--p), every frame, so nothing waits on React.
  const press = useRef<{ el: HTMLElement; pid: number; id: string; shelf: Shelf['id']; t0: number; x: number; y: number; moved: number; frame: number; skin: Hold } | null>(null);
  const end = (keep = false): void => {
    const q = press.current; if (!q) return;
    cancelAnimationFrame(q.frame); press.current = null;
    if (!keep) { q.skin.drop(); q.el.removeAttribute('data-held'); q.el.removeAttribute('data-armed'); depthOn(q.el, 0); }
  };
  useEffect(() => () => end(), []);
  useEffect(() => (quiet ? undefined : stageKeys()), [quiet]);
  const down = (e: Press<HTMLButtonElement>, id: string, shelf: Shelf['id']): void => {
    if (e.button !== 0 || !e.isPrimary) return;
    end();
    const el = e.currentTarget, r = el.getBoundingClientRect();
    // Where the finger is: the work sinks about it.
    el.parentElement?.style.setProperty('--sx', `${e.clientX - r.left}px`); el.parentElement?.style.setProperty('--sy', `${e.clientY - r.top}px`);
    depthOn(el, 0);
    el.setAttribute('data-held', '');
    const skin = still.current ? { depth: () => undefined, tear: () => undefined, drop: () => undefined } : hold(el, e.clientX - r.left, e.clientY - r.top);
    const q = { el, pid: e.pointerId, id, shelf, t0: e.timeStamp, x: e.clientX, y: e.clientY, moved: 0, frame: 0, skin };
    press.current = q;
    const t0 = performance.now();
    let gave = false;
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
    const q = press.current; if (!q) return;
    q.moved = Math.max(q.moved, Math.hypot(e.clientX - q.x, e.clientY - q.y));
    if (pressOf(0, q.moved, false) === 'none') end();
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
    const q = press.current; if (!q) return;
    const did = pressOf(e.timeStamp - q.t0, q.moved, true);
    end(did === 'focus');
    if (did === 'focus') {
      // Torn: one heavy beat, the hole opens over the screen, and Focus is under it at once, coming up from behind.
      if (e.pointerType === 'touch') liftUnheard(q.el);
      feel('breach'); q.skin.tear(growOf(heldOf(q.el.parentElement!), box.current!.clientWidth));
      q.el.removeAttribute('data-held'); q.el.removeAttribute('data-armed'); depthOn(q.el, 0);
      onOpen(q.id, q.shelf, !still.current);
    } else if (did === 'menu') {
      // The tap that puts the rail away sends no ripple: it ran on for a second after the rail had gone (12-23).
      if (picked !== q.id) wave(q.el, e.clientX, e.clientY);
      onMenu(q.id, q.shelf, { x: e.clientX, y: e.clientY }, q.el);
    }
  };
  /** Which card the rail was called from: the same work comes round again further on. */
  const called = useRef<string | undefined>(undefined);
  const work = (m: Magazine<PageInfo>, i: number): JSX.Element => {
    const p = m.chapters[m.at] ?? m.chapters[0]!, lit = news(p), breath = since !== undefined && (p.changed ?? 0) > since, on = picked === p.id && (called.current ?? m.key) === m.key;
    const far = stages ? stages.get(m.key) ?? 2 : i ? 2 : 0;
    const menu = (e: HTMLElement): void => { const slot = e.closest('.work')!.querySelector<HTMLElement>('.slot')!; pressedOn(slot); called.current = m.key; onMenu(p.id, 'lounge', undefined, slot); };
    return <article key={m.key} className="work" data-plays={far === 0 ? '' : undefined} data-picked={on ? '' : undefined}>
      <div className="slot" data-lead={i === 0 ? '' : undefined} data-breath={breath ? '' : undefined} data-bare={p.cover ? undefined : ''} data-shot={isShot(p.cover) ? '' : undefined} style={{ '--tint': p.color } as CSSProperties}>
        <button className="card tap" type="button" tabIndex={quiet ? -1 : undefined} data-page={p.id} data-news={lit ? '' : undefined} aria-label={lit ? `${p.title}, played since you last looked` : p.title} style={cardLook(p)}
          onPointerDown={(e) => { pressedOn(e.currentTarget.parentElement); called.current = m.key; down(e, p.id, 'lounge'); }} onPointerMove={move} onPointerUp={up} onPointerCancel={() => end()} onPointerLeave={(e) => { if (e.pointerId === press.current?.pid && e.pointerType !== 'touch') end(); }}
          onContextMenu={(e) => e.preventDefault()}
          // A finger's press ends by its move or its lift, never by a leave, and only the pressing pointer's own leave counts: when
          // the page playing over the card (InPlace.tsx) changes what lies under the point, the browser moves another pointer's
          // hover off the card while the finger stays, and the press into Focus broke there (owner 12-21).
          // The keyboard's way in: Enter or Space brings up the rail, whose Open opens the page (a press has no key of its own).
          onClick={(e) => { if (e.detail === 0) menu(e.currentTarget); }}></button>
        <Staged.Provider value={far}><InPlace p={p} quiet={quiet} upTo={upTo} onNear={said} onStage={onStage} /></Staged.Provider>
      </div>
      <div className="work-say">
        <div className="work-words"><b>{p.title}</b>{p.maker && onMaker && <button className="work-maker tap" type="button" tabIndex={quiet ? -1 : undefined} onClick={() => onMaker(p.id)}>{p.maker.name}</button>}</div>
        <button className="work-more tap" type="button" tabIndex={quiet ? -1 : undefined} aria-label={`Actions for ${p.title}`} aria-expanded={on} data-of={p.id} onClick={(e) => menu(e.currentTarget)}><Dots /></button>
      </div>
    </article>;
  };
  return <div className="strip" ref={box} data-opening={opening ? '' : undefined} data-picked={picked ? '' : undefined}>
    {shown.length ? <section className="feed" aria-label="Lounge">{shown.map(work)}</section> : empty}
  </div>;
});
