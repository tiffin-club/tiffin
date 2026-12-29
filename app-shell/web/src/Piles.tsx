import { useEffect, useRef, type CSSProperties, type JSX, type ReactNode } from 'react';
import type { Ask } from './asking.js';
import { monthOf } from './sift.js';
import type { Cover, PageInfo } from './api.js';
import { faceOf } from './badge.js';
import { behind, lean } from './hand.js';
import { type Card, mouse, Picture } from './CoverGrid.js';
import { Lock } from './icons.js';
import { Where } from './Where.js';
import { onlyYours, told, type Does, type Stand } from './stands.js';
import { Face as AiFace } from './AskTalk.js';

export const AT = { unsent: 'Not started', asked: 'Waiting', on: 'On it', quiet: 'No word', came: 'Just now' } as const;
/** How many works stand as hands before the rest stand small. */
export const HANDS = 5;

export interface Plays { of: (key: string) => boolean; over: (key: string) => void; out: () => void }
/** A work as one small picture, on the one behind it. */
export function Small({ c, card, plays }: { c: Cover; card: Card; plays: Plays }): JSX.Element {
  const rests = { plays: plays.of(card.key), over: plays.over, out: plays.out };
  return <div className="cover old">
    <button className="old-hand tap" type="button" data-key={card.key} aria-label={card.label} {...mouse(card, rests)} onClick={(e) => (card.all ? card.all(e.currentTarget.getBoundingClientRect()) : card.go())}>
      {behind(c).slice(0, 1).map((f, k) => <i key={k} className="pile-back" style={faceOf(f, '').look} />)}
      <span className="pile-front"><Picture c={card} plays={rests.plays} /></span>
      {card.unseen && <i className="cover-new" />}
    </button>
  </div>;
}

/** While its button is there, what is on its way needs no other word. */
export function Up({ id, onSwitch }: { id: string; onSwitch: ((id: string | null) => void) | undefined }): null {
  const to = useRef(onSwitch), shows = Boolean(onSwitch); if (onSwitch) to.current = onSwitch;
  useEffect(() => { if (!shows) return; to.current?.(id); return () => to.current?.(null); }, [shows, id]);
  return null;
}
/** How many versions it has, and how many works were made of it. */
export const numbersOf = (c: Cover, own: PageInfo[]): { versions: number; spins: number } => ({ versions: Math.max(c.versions ?? 1, c.line?.length ?? 1), spins: own.filter((p) => p.id === c.id || (c.line ?? []).some((l) => l.id === p.id)).reduce((t, p) => t + (p.remixes ?? 0), 0) });
export const versionsSaid = (n: number): string => (n === 1 ? '1 version' : `${n} versions`);
/** What stands in Mine: the one on its way first, which keeps its place once that is settled, for as long as they stay; then the hands, what else is of the newest one's month, and the earlier months. */
export function useOrder(covers: (Cover | null)[], received: Card | undefined, own: PageInfo[], stands: (p: PageInfo) => Stand & { open: boolean }, hands: number): { mine: (c: Cover | null) => PageInfo | undefined; due: string | null; first: (Cover | null)[]; same: Cover[]; months: [string, Cover[]][] } {
  const due = useRef<string | null>(null), mine = (c: Cover | null): PageInfo | undefined => (c?.own ? own.find((p) => p.id === c.id) : undefined);
  const goes = (c: Cover | null): boolean => { const p = mine(c); return p !== undefined && ['goes', 'rest'].includes(stands(p).st); }, next = covers.find(goes);
  if (next && !goes(covers.find((c) => c?.id === due.current) ?? null)) due.current = next.id;
  const list = covers.filter((c) => c || received).sort((a, b) => Number(b?.id === due.current) - Number(a?.id === due.current)), sent = list.indexOf(null);
  // What others sent is one hand of its own, and has no small picture: it is the last of the hands however many come before it.
  if (sent >= hands) list.splice(hands - 1, 0, ...list.splice(sent, 1));
  const newest = Math.max(0, ...list.map((c) => c?.latest ?? 0)), months = new Map<string, Cover[]>();
  for (const c of list.slice(hands).filter((c): c is Cover => c !== null).sort((a, b) => b.latest - a.latest)) { const m = monthOf(c.latest, newest); months.set(m, [...(months.get(m) ?? []), c]); }
  const now = monthOf(newest, newest), same = months.get(now) ?? []; months.delete(now);
  return { mine, due: due.current, first: list.slice(0, hands), same, months: [...months] };
}
/** Mine as a column of hands of cards: the work that changed last, large, then the others two by two (every fifth across). */
export function Piles({ rows, covers, received, show, all, plays, asks, own, stands, onWhere, onSwitch, onPlay, onMore }: {
  /** Beside a work that stands alone. */ rows?: ReactNode; covers: (Cover | null)[]; received?: Card; show: (c: Cover) => Card; all: number;
  plays: Plays;
  asks: readonly Ask[]; own: PageInfo[]; /** Where one of theirs stands to the Lounge; `open`, whether anyone but them can open it. */ stands: (p: PageInfo) => Stand & { open: boolean }; onWhere: (p: PageInfo, does: Does) => void; onSwitch: ((id: string | null) => void) | undefined; onPlay: (c: Cover) => void; onMore: (id: string) => void;
}): JSX.Element {
  const { mine, first: hands, same, months } = useOrder(covers, received, own, stands, HANDS);
  const pile = (c: Cover | null, i: number): JSX.Element => {
    const card = c ? show(c) : received!;
    const back = c ? behind(c) : card.faces.slice(1).map((f) => ({ color: '', look: f.look }));
    const n = back.length + 1, said = c ? asks.find((a) => a.page === c.id || a.as === c.id)?.words : undefined, asked = said ?? c?.words;
    const open = (from: Element): void => (card.all ? card.all(from.getBoundingClientRect()) : card.go());
    const hero = i === 0, its = mine(c), at = its && stands(its);
    const { versions, spins } = c ? numbersOf(c, own) : { versions: 0, spins: 0 }, counts = [versionsSaid(versions), ...(spins ? [spins === 1 ? '1 spin-off' : `${spins.toLocaleString('en')} spin-offs`] : [])].join(', ');
    const rests = { plays: plays.of(card.key), over: plays.over, out: plays.out };
    return <div className="pile cover" key={card.key} data-hero={hero ? '' : undefined}>
      <button className="pile-hand tap" type="button" data-key={card.key} aria-label={card.label} style={{ '--an': `${lean(n)}deg` } as CSSProperties} {...mouse(card, rests)} onClick={(e) => open(e.currentTarget)}>
        {back.map((f, k) => <i key={k} className="pile-back" style={{ '--j': k + 1, ...('look' in f ? (f as { look: CSSProperties }).look : faceOf(f, '').look) } as CSSProperties} />).reverse()}
        <span className="pile-front"><Picture c={card} plays={plays.of(card.key)} /></span>
      </button>
      {hero && c && <button className="pile-play tap" type="button" aria-label={`Play ${card.name}`} onClick={() => onPlay(c)}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M7 4.5v15l13-7.5z" /></svg>Play</button>}
      <div className="pile-head">
        <button className="pile-name tap" type="button" tabIndex={-1} onClick={(e) => open(e.currentTarget.closest('.pile')!.querySelector('.pile-hand')!)}>
          <b>{card.unseen && <i className="cover-new" />}{card.name}</b>
          {(!hero || !asked) && c && c.lined && <span>{counts}</span>}
          {!hero && (!c || !c.lined) && <span>{card.count && c && c.count > 1 ? `${card.count} · ${card.day}` : card.day}</span>}
          {card.ai && <span className="pile-ai"><i className="ask-mark cover-ai" data-has={card.ai.has} aria-hidden="true"><AiFace app={card.ai.name} /></i>{AT[card.ai.has]}</span>}
        </button>
        {c && <button className="pile-more tap" type="button" aria-label={`About ${card.name}`} aria-haspopup="dialog" onClick={() => onMore(c.id)}><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg></button>}
      </div>
      {hero && asked && <p className="pile-said">{asked}</p>}
      {hero && its && at && !c?.yours && !its.journal && told(at) ? <p className="pile-where"><Up id={its.id} onSwitch={onSwitch} /><Where key={its.id} stand={at} onDo={(does) => onWhere(its, does)} /></p> : ((at && !at.open) || c?.yours) && <p className="pile-tag"><Lock />{onlyYours(at, c?.yours)}</p>}
    </div>;
  };
  /* The month of the newest stands as hands; what last changed in an earlier month stands small, under its month. */
  const [first, ...rest] = hands;
  const old = (c: Cover): JSX.Element => <Small key={c.tr} c={c} card={show(c)} plays={plays} />;
  return <section className="mshelf mfan" aria-label="Mine" data-n={all}>
    <div className="mshop">{first !== undefined && pile(first, 0)}{rest.length + same.length + months.length === 0 ? rows : <div className="piles">{rest.map((c, i) => pile(c, i + 1))}</div>}</div>
    {same.length > 0 && <div className="olds same">{same.map(old)}</div>}
    {months.map(([name, works]) => <div className="mon" key={name}><h3>{name}</h3><div className="olds">{works.map(old)}</div></div>)}
  </section>;
}
