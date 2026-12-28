import { type JSX, useEffect, useState } from 'react';
import type { PageInfo } from './api.js';
import { faceOf } from './badge.js';
import { backCloses } from './opener.js';
import { Heart } from './icons.js';

/** The orders Mine has numbers for, each with the number a work is ordered by. */
const ORDERS = [
  { key: 'recent', name: 'Recent', of: (p: PageInfo): number => p.made ?? 0 },
  { key: 'loved', name: 'Loved', of: (p: PageInfo): number => p.likes },
  { key: 'played', name: 'Played', of: (p: PageInfo): number => p.views ?? 0 },
  { key: 'spins', name: 'Spin-offs', of: (p: PageInfo): number => p.remixes ?? 0 },
] as const;
type Order = (typeof ORDERS)[number]['key'];

/** The filter button of Mine, its sheet, and the works it finds, four across. */
export function Filter({ pages, onOpen }: { pages: PageInfo[]; onOpen: (list: PageInfo[], id: string) => void }): JSX.Element | null {
  const [sheet, setSheet] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);
  // Escape and back put away the sheet first, then what it found.
  useEffect(() => (sheet ? backCloses(() => setSheet(false)) : undefined), [sheet]);
  useEffect(() => (order ? backCloses(() => setOrder(null)) : undefined), [order]);
  useEffect(() => {
    if (!sheet && !order) return;
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopPropagation(); if (sheet) setSheet(false); else setOrder(null); } };
    addEventListener('keydown', key, true);
    return () => removeEventListener('keydown', key, true);
  }, [sheet, order]);
  if (pages.length < 2) return null;
  const sorted = (key: Order): PageInfo[] => { const of = ORDERS.find((o) => o.key === key)!.of; return [...pages].sort((a, b) => of(b) - of(a)); };
  const total = (key: Order): number => pages.reduce((n, p) => n + ORDERS.find((o) => o.key === key)!.of(p), 0);
  const found = order ? sorted(order) : null, chosen = ORDERS.find((o) => o.key === order);
  return <>
    {found && chosen && <div className="found" role="region" aria-label={chosen.name}>
      <header><h2>{chosen.name}</h2><p>{found.length} works</p><button className="tap" type="button" onClick={() => setOrder(null)}>Clear</button></header>
      <ul>{found.map((p) => <li key={p.id}><button className="tap" type="button" aria-label={p.title} onClick={() => onOpen(found, p.id)}>
        <i style={faceOf(p, p.title).look} />
        {order !== 'recent' && <span>{order === 'loved' && <Heart size={14} />}{chosen.of(p).toLocaleString('en')}</span>}
      </button></li>)}</ul>
    </div>}
    {sheet && <div className="filter-sheet" role="dialog" aria-label="Filter">
      <p>{pages.length} works</p>
      <ul>{ORDERS.map((o) => <li key={o.key}><button className="tap" type="button" aria-pressed={(order ?? 'recent') === o.key} onClick={() => { setOrder(o.key === 'recent' ? null : o.key); setSheet(false); }}>
        <i style={faceOf(sorted(o.key)[0]!, '').look} /><b>{o.name}</b>{o.key !== 'recent' && <span>{total(o.key).toLocaleString('en')}</span>}
      </button></li>)}</ul>
    </div>}
    <button className="filter-button tap" type="button" aria-label="Filter" aria-expanded={sheet} onClick={() => setSheet((v) => !v)}>
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">{sheet ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M7 12h10M10 17h4" />}</svg>
    </button>
  </>;
}
