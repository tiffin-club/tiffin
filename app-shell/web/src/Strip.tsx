import { forwardRef, useEffect, useRef, type JSX, type MutableRefObject, type ReactNode } from 'react';
import type { PageInfo } from './api.js';
import { cardLook } from './badge.js';
import { shelfAt, type Shelf } from './strip.js';

/**
 * The home (owner 2026-12-19): one strip, scrolled up and down. Mine above, its cards big; the Lounge below, a shelf of
 * small cards, newest first. Where one ends and the other begins is the cards' size, not a heading. Nothing here plays:
 * a card is a page's picture (or its colour) and its name, and a tap opens that page in Focus.
 */
export const Strip = forwardRef<HTMLDivElement, {
  mine: PageInfo[]; lounge: PageInfo[];
  /** Someone else played this page of the person's since they last opened it (strip.ts isNews): its card is lit. */
  news: (p: PageInfo) => boolean;
  /** What Mine shows while it holds nothing of the person's (First.tsx). */
  empty?: ReactNode;
  onOpen: (id: string) => void;
  /** The shelf in view as the strip scrolls (shelfAt), for the pill. */
  onShelf: (s: Shelf) => void;
}>(function Strip({ mine, lounge, news, empty, onOpen, onShelf }, ref): JSX.Element {
  const own = useRef<HTMLDivElement | null>(null);
  const told = useRef(onShelf);
  told.current = onShelf;
  useEffect(() => {
    const el = own.current;
    if (!el) return;
    let frame = 0;
    const read = (): void => {
      frame = 0;
      const top = el.querySelector('#lounge')?.getBoundingClientRect().top ?? Infinity;
      told.current(shelfAt(el.scrollTop, top - el.getBoundingClientRect().top, el.clientHeight));
    };
    const onScroll = (): void => { if (!frame) frame = requestAnimationFrame(read); };
    el.addEventListener('scroll', onScroll, { passive: true });
    read();
    return () => { el.removeEventListener('scroll', onScroll); cancelAnimationFrame(frame); };
  }, []);
  const card = (p: PageInfo): JSX.Element => {
    const lit = news(p);
    return <div key={p.id} className="slot">
      <button className="card tap" type="button" data-page={p.id} data-news={lit ? '' : undefined} aria-label={lit ? `${p.title}, played since you last looked` : p.title} style={cardLook(p)} onClick={() => onOpen(p.id)} />
      <span className="card-name">{p.title}</span>
    </div>;
  };
  return <div className="strip" ref={(el) => { own.current = el; if (typeof ref === 'function') ref(el); else if (ref) (ref as MutableRefObject<HTMLDivElement | null>).current = el; }}>
    <section className="shelf" id="mine" aria-label="Mine" data-shelf="mine">{mine.length ? mine.map(card) : empty}</section>
    <section className="shelf" id="lounge" aria-label="Lounge" data-shelf="lounge">{lounge.map(card)}</section>
  </div>;
});
