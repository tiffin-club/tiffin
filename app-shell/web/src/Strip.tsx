import { forwardRef, useEffect, useRef, type JSX, type PointerEvent as Press, type ReactNode } from 'react';
import type { PageInfo } from './api.js';
import { cardLook } from './badge.js';
import { Eye, Fork } from './icons.js';
import { feel } from './feel.js';
import { WAVE_MS, reachOf, type Tap } from './wave.js';
import { BREACH_MS, depthOf, pressOf } from './shield.js';
import { Leaves } from './Leaves.js';
import type { Turning, Way } from './turning.js';

/** How far a remembered card is dragged sideways before it is forgotten, in CSS pixels. */
export const AWAY = 96;

/** A shelf of the Lounge: its pages and the name it is filed under (none for the Lounge's own). */
export type Shelf = { id: 'lounge' | 'uploads' | 'saved' | 'shared' | 'read' | 'remembered'; label?: string; pages: PageInfo[] };

/**
 * A face of the home, every card big (the earlier Mine's). The Lounge (owner 2026-12-20, final): one work full screen at a
 * time, its featured page first, the next a sideways swipe away (pager). Mine, scrolled up and down: the person's uploads,
 * what they saved, what was shared with them, what they read.
 * Nothing here plays: a card is a page's
 * picture (or its colour) and its name. A quick tap brings up the card's rail beside it (App.tsx); a slow press breaks through the shield into Focus (shield.ts).
 */
export const Strip = forwardRef<HTMLDivElement, {
  shelves: Shelf[];
  /** The Lounge's featured page: the first not yet read, full screen at the top, under the header. */
  featured?: PageInfo;
  /** Someone else played this page of the person's since they last opened it (strip.ts isNews): its card is lit. */
  news: (p: PageInfo) => boolean;
  /** What the Lounge shows while it holds nothing (First.tsx). */
  empty?: ReactNode;
  /** Broke through the shield: the page in Focus. */
  onOpen: (id: string, shelf: Shelf['id']) => void;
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
  /** The pager's turn and its way, as the person chose (turning.ts; owner 2026-12-20: paper and across by default). */
  turn?: Turning; way?: Way;
  /** The pager began to turn: what stands over a card goes. */
  onTurn?: () => void;
}>(function Strip({ shelves, featured, news, empty, onOpen, onMenu, pager = false, since, onMaker, onForget, turn = 'paper', way = 'across', onTurn }, ref): JSX.Element {
  // A remembered card being dragged away: it follows the finger sideways, and past AWAY it goes.
  const drag = useRef<{ el: HTMLElement; id: string; x: number; dx: number } | null>(null);
  // The press under way: one card at a time. Its depth is written straight onto the card (--p), every frame, so nothing waits on React.
  const press = useRef<{ el: HTMLElement; id: string; shelf: Shelf['id']; t0: number; x: number; y: number; moved: number; frame: number; done: boolean } | null>(null);
  const still = useRef(matchMedia('(prefers-reduced-motion: reduce)').matches);
  const end = (keep = false): void => {
    const q = press.current; if (!q) return;
    cancelAnimationFrame(q.frame); press.current = null;
    if (!keep) { q.el.removeAttribute('data-held'); q.el.style.setProperty('--p', '0'); }
  };
  useEffect(() => () => end(), []);
  const down = (e: Press<HTMLButtonElement>, id: string, shelf: Shelf['id']): void => {
    if (e.button !== 0 || !e.isPrimary) return;
    end();
    const el = e.currentTarget, r = el.getBoundingClientRect();
    el.style.setProperty('--sx', `${e.clientX - r.left}px`); el.style.setProperty('--sy', `${e.clientY - r.top}px`); el.style.setProperty('--p', '0');
    el.removeAttribute('data-broke'); el.setAttribute('data-held', '');
    const q = { el, id, shelf, t0: e.timeStamp, x: e.clientX, y: e.clientY, moved: 0, frame: 0, done: false };
    press.current = q;
    const t0 = performance.now();
    const tick = (now: number): void => {
      if (press.current !== q) return;
      const ms = now - t0;
      el.style.setProperty('--p', String(depthOf(ms)));
      if (pressOf(ms, q.moved, false) === 'focus') {
        q.done = true; end(true);
        el.setAttribute('data-broke', ''); feel('breach');
        window.setTimeout(() => { el.removeAttribute('data-held'); el.removeAttribute('data-broke'); el.style.setProperty('--p', '0'); onOpen(id, shelf); }, still.current ? 0 : BREACH_MS);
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
  /**
   * The quick tap's pressure wave (wave.ts): a copy of the card's own picture, a little larger about the finger, shows only in
   * a band that runs out to the far corner, so the picture bends as the band passes; a shade rides its edge; the card gives.
   */
  const wave = (el: HTMLElement, cx: number, cy: number): Tap => {
    const r = el.getBoundingClientRect(), x = cx - r.left, y = cy - r.top, reach = reachOf(x, y, r.width, r.height);
    if (!still.current) {
      el.querySelectorAll('.wave, .wave-edge').forEach((w) => w.remove());
      const parts = ['wave', 'wave-edge'].map((c) => {
        const w = document.createElement('i'); w.className = c; w.setAttribute('aria-hidden', 'true');
        w.style.setProperty('--wx', `${x}px`); w.style.setProperty('--wy', `${y}px`); w.style.setProperty('--reach', `${Math.ceil(reach)}px`);
        return w;
      });
      el.append(...parts); el.removeAttribute('data-thud'); void el.offsetWidth; el.setAttribute('data-thud', '');
      window.setTimeout(() => { parts.forEach((w) => w.remove()); el.removeAttribute('data-thud'); }, WAVE_MS + 160);
    }
    return { x: cx, y: cy, reach, t0: performance.now() };
  };
  const up = (e: Press<HTMLButtonElement>): void => {
    if (drag.current) { letGo(); return; }
    const q = press.current; if (!q) return;
    const did = pressOf(e.timeStamp - q.t0, q.moved, true);
    end();
    if (did === 'menu') onMenu(q.id, q.shelf, wave(q.el, e.clientX, e.clientY));
    else if (did === 'focus' && !q.done) onOpen(q.id, q.shelf);
  };
  const card = (p: PageInfo, s: Shelf['id'], hero = false): JSX.Element => {
    const lit = news(p);
    const breath = since !== undefined && (p.changed ?? 0) > since;
    return <div key={p.id} className="slot" data-hero={hero ? '' : undefined} data-breath={breath ? '' : undefined}>
      <button className="card tap" type="button" data-page={p.id} data-news={lit ? '' : undefined} aria-label={lit ? `${p.title}, played since you last looked` : p.title} style={cardLook(p)}
        onPointerDown={(e) => down(e, p.id, s)} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { letGo(); end(); }} onPointerLeave={() => { if (!drag.current) end(); }}
        onContextMenu={(e) => e.preventDefault()}
        // The keyboard's way in: Enter or Space brings up the rail, whose Open opens the page (a press has no key of its own).
        onClick={(e) => { if (e.detail === 0) onMenu(p.id, s); }} />
      <span className="card-name">{p.title}</span>
      {pager && p.maker && onMaker && <button className="card-maker tap" type="button" onClick={() => onMaker(p.id)}>@{p.maker.name}</button>}
      {p.views !== undefined && <span className="card-count" aria-label={`${p.views} views, ${p.remixes ?? 0} remixes`}><Eye />{p.views}<Fork size={14} />{p.remixes ?? 0}</span>}
    </div>;
  };
  const shown = shelves.filter((s) => s.pages.length);
  // The Lounge as a pager: its featured work first, then the rest, one full screen at a time, turned as the person chose (Leaves.tsx).
  if (pager) {
    const line = [...(featured ? [{ p: featured, s: 'lounge' as const }] : []), ...shown.flatMap((b) => b.pages.filter((p) => p !== featured).map((p) => ({ p, s: b.id })))];
    return <div className="strip" ref={ref} data-featured={featured ? '' : undefined} data-pager="">
      {line.length ? <Leaves turn={turn} way={way} onMove={onTurn} leaves={line.map(({ p, s }, i) => ({ id: p.id, look: cardLook(p), node: <section className="shelf" aria-label={i === 0 && featured ? 'Featured' : 'Lounge'} data-shelf={i === 0 && featured ? 'featured' : s}>{card(p, s, true)}</section> }))} />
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
