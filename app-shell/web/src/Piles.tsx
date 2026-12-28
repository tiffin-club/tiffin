import type { CSSProperties, JSX } from 'react';
import type { Ask } from './asking.js';
import type { Cover, PageInfo } from './api.js';
import { faceOf } from './badge.js';
import { type Card, Picture } from './CoverGrid.js';
import { pageOfCover } from './mine-open.js';
import { Lock } from './icons.js';

/** How far each card behind is turned, by how many are in the hand. */
const lean = (n: number): number => [0, 0, 9, 7, 5.6][n] ?? 4.6;
/** Cards in one hand: the work and the latest four behind it. */
const HAND = 5;

/** The pictures behind a work, the nearest first. */
const behind = (c: Cover): { cover?: string; color: string }[] => (c.lined ? [...(c.pile?.of ?? []), ...(c.was ?? [])] : c.faces.filter((f) => f.id !== c.id)).slice(0, HAND - 1);

/** Kept to its maker: none of it has gone to the Lounge. */
const onlyYou = (c: Cover): boolean => c.own && !(c.line ?? []).some((p) => p.id === c.id && p.lounge);

/** Mine as a column of hands of cards: the work that changed last, large, then the others two by two (every fifth across). */
export function Piles({ covers, received, show, all, plays, asks, onPlay, onLine, onMore }: {
  covers: (Cover | null)[]; received?: Card; show: (c: Cover) => Card; all: number;
  plays: { of: (key: string) => boolean; over: (key: string) => void; out: () => void };
  asks: readonly Ask[]; onPlay: (c: Cover) => void; onLine: (page: PageInfo, from: DOMRect) => void; onMore: (id: string) => void;
}): JSX.Element {
  const pile = (c: Cover | null, i: number): JSX.Element => {
    const card = c ? show(c) : received!;
    const back = c ? behind(c) : card.faces.slice(1).map((f) => ({ color: '', look: f.look }));
    const n = back.length + 1, said = c ? asks.find((a) => a.page === c.id || a.as === c.id)?.words : undefined;
    const open = (from: Element): void => (c?.lined && back.length ? onLine(pageOfCover(c), from.getBoundingClientRect()) : card.go());
    const hero = i === 0;
    return <div className="pile cover" key={card.key} data-hero={hero ? '' : undefined}>
      <button className="pile-hand tap" type="button" data-key={card.key} aria-label={card.label} style={{ '--an': `${lean(n)}deg` } as CSSProperties} onClick={(e) => open(e.currentTarget)}>
        {back.map((f, k) => <i key={k} className="pile-back" style={{ '--j': back.length - k, ...('look' in f ? (f as { look: CSSProperties }).look : faceOf(f, '').look) } as CSSProperties} />).reverse()}
        <span className="pile-front"><Picture c={card} plays={plays.of(card.key)} /></span>
      </button>
      {hero && c && <button className="pile-play tap" type="button" aria-label={`Play ${card.name}`} onClick={() => onPlay(c)}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M7 4.5v15l13-7.5z" /></svg>Play</button>}
      <div className="pile-head">
        <button className="pile-name tap" type="button" tabIndex={-1} onClick={(e) => open(e.currentTarget.closest('.pile')!.querySelector('.pile-hand')!)}>
          <b>{card.name}</b>
          {!hero && c && c.lined && <span>{`${c.line?.length ?? 1} versions${c.pile?.n ? `, ${c.pile.n} spins` : ''}`}</span>}
          {!hero && (!c || !c.lined) && <span>{card.day}</span>}
        </button>
        {c && <button className="pile-more tap" type="button" aria-label={`About ${card.name}`} aria-haspopup="dialog" onClick={() => onMore(c.id)}><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg></button>}
      </div>
      {hero && said && <p className="pile-said">{said}</p>}
      {hero && c && onlyYou(c) && <p className="pile-tag"><Lock />Only you</p>}
    </div>;
  };
  return <section className="mshelf mfan" aria-label="Mine" data-n={all}>{covers.map((c, i) => (c || received ? pile(c, i) : null))}</section>;
}
