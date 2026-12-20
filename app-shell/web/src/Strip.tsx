import { forwardRef, useEffect, useRef, type JSX, type KeyboardEvent as Key, type PointerEvent as Press, type ReactNode } from 'react';
import type { PageInfo } from './api.js';
import { cardLook } from './badge.js';
import { Eye, Fork } from './icons.js';
import { BREACH_MS, depthOf, pressOf } from './shield.js';

/** A shelf of the Lounge: its pages and the name it is filed under (none for the Lounge's own). */
export type Shelf = { id: 'lounge' | 'uploads' | 'saved' | 'shared' | 'read'; label?: string; pages: PageInfo[] };

/**
 * A face of the home, every card big (the earlier Mine's). The Lounge (owner 2026-12-20, final): one work full screen at a
 * time, its featured page first, the next a sideways swipe away (pager). Mine, scrolled up and down: the person's uploads,
 * what they saved, what was shared with them, what they read.
 * Nothing here plays: a card is a page's
 * picture (or its colour) and its name. A quick tap opens the card's menu; a slow press breaks through the shield into Focus (shield.ts).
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
  /** A quick tap (or Enter): the card's menu. */
  onMenu: (id: string, shelf: Shelf['id']) => void;
  /** The Lounge (owner 2026-12-20, final spec): one work full screen at a time, the next one a sideways swipe away, as the earlier Mine. */
  pager?: boolean;
  /** The Lounge: a work changed since the person last looked breathes once in a while (living pages design: one slow cycle). */
  since?: number;
  /** A tap on a work's maker: their page (Maker.tsx). */
  onMaker?: (id: string) => void;
}>(function Strip({ shelves, featured, news, empty, onOpen, onMenu, pager = false, since, onMaker }, ref): JSX.Element {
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
        el.setAttribute('data-broke', '');
        window.setTimeout(() => { el.removeAttribute('data-held'); el.removeAttribute('data-broke'); el.style.setProperty('--p', '0'); onOpen(id, shelf); }, still.current ? 0 : BREACH_MS);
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
  const up = (e: Press<HTMLButtonElement>): void => {
    const q = press.current; if (!q) return;
    const did = pressOf(e.timeStamp - q.t0, q.moved, true);
    end();
    if (did === 'menu') onMenu(q.id, q.shelf);
    else if (did === 'focus' && !q.done) onOpen(q.id, q.shelf);
  };
  const card = (p: PageInfo, s: Shelf['id'], hero = false): JSX.Element => {
    const lit = news(p);
    const breath = since !== undefined && (p.changed ?? 0) > since;
    return <div key={p.id} className="slot" data-hero={hero ? '' : undefined} data-breath={breath ? '' : undefined}>
      <button className="card tap" type="button" data-page={p.id} data-news={lit ? '' : undefined} aria-label={lit ? `${p.title}, played since you last looked` : p.title} aria-haspopup="menu" style={cardLook(p)}
        onPointerDown={(e) => down(e, p.id, s)} onPointerMove={move} onPointerUp={up} onPointerCancel={() => end()} onPointerLeave={() => end()}
        onContextMenu={(e) => e.preventDefault()}
        // The keyboard's way in: Enter or Space opens the menu, whose first row opens the page (a press has no key of its own).
        onClick={(e) => { if (e.detail === 0) onMenu(p.id, s); }} />
      <span className="card-name">{p.title}</span>
      {pager && p.maker && onMaker && <button className="card-maker tap" type="button" onClick={() => onMaker(p.id)}>@{p.maker.name}</button>}
      {p.views !== undefined && <span className="card-count" aria-label={`${p.views} views, ${p.remixes ?? 0} remixes`}><Eye />{p.views}<Fork size={14} />{p.remixes ?? 0}</span>}
    </div>;
  };
  const shown = shelves.filter((s) => s.pages.length);
  // Left and right step one work along the pager, as a swipe does (the keyboard's way along it).
  const step = (e: Key<HTMLDivElement>): void => {
    if (!pager || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') || e.ctrlKey || e.metaKey || e.altKey) return;
    const el = e.currentTarget; e.preventDefault();
    el.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * el.clientWidth, behavior: still.current ? 'auto' : 'smooth' });
  };
  return <div className="strip" ref={ref} data-featured={featured ? '' : undefined} data-pager={pager ? '' : undefined} onKeyDown={step}>
    {featured && <section className="shelf" aria-label="Featured" data-shelf="featured">{card(featured, 'lounge', true)}</section>}
    {shown.length ? shown.map((s) => <section key={s.id} className="shelf" id={s.id} aria-label={s.label ?? 'Lounge'} data-shelf={s.id}>
      {s.label && <h2 className="shelf-name">{s.label}</h2>}
      {s.pages.filter((p) => p !== featured).map((p) => card(p, s.id, pager))}
    </section>) : empty}
  </div>;
});
