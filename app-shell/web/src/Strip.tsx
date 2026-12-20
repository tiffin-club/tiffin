import { forwardRef, type JSX, type ReactNode } from 'react';
import type { PageInfo } from './api.js';
import { cardLook } from './badge.js';

/** A shelf of the Lounge: its pages and the name it is filed under (none for the Lounge's own). */
export type Shelf = { id: 'lounge' | 'read' | 'yours'; label?: string; pages: PageInfo[] };

/**
 * The Lounge (owner 2026-12-20): the strip's layout, every card big (the earlier Mine's), scrolled up and down. First what is
 * shared there, then what Today read (its archive), then the person's own uploads. Nothing here plays: a card is a page's
 * picture (or its colour) and its name, and a tap opens that page.
 */
export const Strip = forwardRef<HTMLDivElement, {
  shelves: Shelf[];
  /** Someone else played this page of the person's since they last opened it (strip.ts isNews): its card is lit. */
  news: (p: PageInfo) => boolean;
  /** What the Lounge shows while it holds nothing (First.tsx). */
  empty?: ReactNode;
  onOpen: (id: string, shelf: Shelf['id']) => void;
}>(function Strip({ shelves, news, empty, onOpen }, ref): JSX.Element {
  const card = (p: PageInfo, s: Shelf['id']): JSX.Element => {
    const lit = news(p);
    return <div key={p.id} className="slot">
      <button className="card tap" type="button" data-page={p.id} data-news={lit ? '' : undefined} aria-label={lit ? `${p.title}, played since you last looked` : p.title} style={cardLook(p)} onClick={() => onOpen(p.id, s)} />
      <span className="card-name">{p.title}</span>
    </div>;
  };
  const shown = shelves.filter((s) => s.pages.length);
  return <div className="strip" ref={ref}>
    {shown.length ? shown.map((s) => <section key={s.id} className="shelf" id={s.id} aria-label={s.label ?? 'Lounge'} data-shelf={s.id}>
      {s.label && <h2 className="shelf-name">{s.label}</h2>}
      {s.pages.map((p) => card(p, s.id))}
    </section>) : empty}
  </div>;
});
