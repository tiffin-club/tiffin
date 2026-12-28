import { useEffect, useMemo, useRef, useState, type CSSProperties, type JSX } from 'react';
import type { Ask } from './asking.js';
import { monthOf } from './sift.js';
import type { Cover, PageInfo } from './api.js';
import { faceOf } from './badge.js';
import { type Card, mouse, Picture } from './CoverGrid.js';
import { Lock } from './icons.js';
import type { Reach } from './Beside.js';
import { Face as AiFace } from './AskTalk.js';

const AT = { unsent: 'Not started', asked: 'Waiting', on: 'On it', quiet: 'No word', came: 'Just now' } as const;
/** How far each card behind is turned, by how many are in the hand. */
const lean = (n: number): number => [0, 0, 9, 7, 5.6][n] ?? 4.6;
/** Cards in one hand: the work and the latest four behind it. */
const HAND = 5;
/** How many works stand as hands before the rest stand small. */
const HANDS = 5;

/** The pictures behind a work, the nearest first. */
const behind = (c: Cover): { cover?: string; color: string }[] => (c.lined ? [...(c.pile?.of ?? []), ...(c.was ?? [])] : c.faces.filter((f) => f.id !== c.id)).slice(0, HAND - 1);

/** What an agent puts up goes to everyone this long after (src/page/byitself.ts WAIT_MS). */
export const GOES_MS = 10 * 60_000;
/** What an agent has just put up, on its way to everyone: it fills as the time goes, and either side stops the wait. */
function Goes({ at, onPick, onUp }: { at: Reach; onUp: ((up: boolean) => void) | undefined; onPick: (all: boolean) => void }): JSX.Element {
  const [, tick] = useState(0), left = at.goes === undefined ? null : Math.max(0, at.goes - Date.now()), all = at.at === 2;
  // Set once for the time it goes at: read again at each minute it would run ahead of itself.
  const since = useMemo(() => (at.goes === undefined ? 0 : at.goes - Date.now() - GOES_MS), [at.goes]), shows = Boolean(onUp), up = useRef(onUp); if (onUp) up.current = onUp;
  useEffect(() => { if (!shows) return; up.current?.(true); return () => up.current?.(false); }, [shows]);
  useEffect(() => { if (left === null || left <= 0) return; const t = window.setTimeout(() => tick((n) => n + 1), left % 60_000 + 40); return () => clearTimeout(t); });
  return <div className="pile-goes" role="group" aria-label="Who can see it" data-on={all ? '' : undefined}>
    {left !== null && <u key={at.goes} style={{ animationDuration: `${GOES_MS}ms`, animationDelay: `${Math.min(0, since)}ms` }} />}<i />
    <button type="button" aria-pressed={!all} onClick={() => onPick(false)}>Only you</button>
    <button type="button" aria-pressed={all} onClick={() => onPick(true)}>Everyone{left !== null && <> <em>in {Math.max(1, Math.ceil(left / 60_000))} min</em></>}</button>
  </div>;
}

interface Plays { of: (key: string) => boolean; over: (key: string) => void; out: () => void }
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

/** Mine as a column of hands of cards: the work that changed last, large, then the others two by two (every fifth across). */
export function Piles({ covers, received, show, all, plays, asks, own, level, onReach, onSwitch, onPlay, onMore }: {
  covers: (Cover | null)[]; received?: Card; show: (c: Cover) => Card; all: number;
  plays: Plays;
  asks: readonly Ask[]; own: PageInfo[]; level: (p: PageInfo) => Reach; onReach: (p: PageInfo, all: boolean) => void; onSwitch: ((id: string | null) => void) | undefined; onPlay: (c: Cover) => void; onMore: (id: string) => void;
}): JSX.Element {
  // The one on its way keeps its place and its switch once that is settled, for as long as they stay.
  const due = useRef<string | null>(null), mine = (c: Cover | null): PageInfo | undefined => (c?.own ? own.find((p) => p.id === c.id) : undefined);
  const goes = (c: Cover | null): boolean => { const p = mine(c); return p !== undefined && level(p).goes !== undefined; }, next = covers.find(goes);
  if (next && !goes(covers.find((c) => c?.id === due.current) ?? null)) due.current = next.id;
  const pile = (c: Cover | null, i: number): JSX.Element => {
    const card = c ? show(c) : received!;
    const back = c ? behind(c) : card.faces.slice(1).map((f) => ({ color: '', look: f.look }));
    const n = back.length + 1, said = c ? asks.find((a) => a.page === c.id || a.as === c.id)?.words : undefined, asked = said ?? c?.words;
    const open = (from: Element): void => (card.all ? card.all(from.getBoundingClientRect()) : card.go());
    const hero = i === 0, its = hero ? mine(c) : undefined, at = its && level(its);
    const versions = c ? Math.max(c.versions ?? 1, c.line?.length ?? 1) : 0;
    const spins = c ? own.filter((p) => p.id === c.id || (c.line ?? []).some((l) => l.id === p.id)).reduce((t, p) => t + (p.remixes ?? 0), 0) : 0;
    const counts = [versions === 1 ? '1 version' : `${versions} versions`, ...(spins ? [spins === 1 ? '1 spin-off' : `${spins.toLocaleString('en')} spin-offs`] : [])].join(', ');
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
      {its && at && its.id === due.current ? <Goes key={its.id} at={at} onUp={onSwitch && ((up) => onSwitch(up ? its.id : null))} onPick={(all) => onReach(its, all)} /> : (at?.at === 0 || (hero && c?.yours)) && <p className="pile-tag"><Lock />Only you</p>}
    </div>;
  };
  /* The month of the newest stands as hands; what last changed in an earlier month stands small, under its month. */
  const list = covers.filter((c) => c || received).sort((a, b) => Number(b?.id === due.current) - Number(a?.id === due.current)), sent = list.indexOf(null);
  // What others sent is one hand of its own, and has no small picture: it is the last of the hands however many come before it.
  if (sent >= HANDS) list.splice(HANDS - 1, 0, ...list.splice(sent, 1));
  const newest = Math.max(0, ...list.map((c) => c?.latest ?? 0));
  const month = (at: number): string => monthOf(at, newest);
  const [first, ...rest] = list.slice(0, HANDS);
  /* The rest of the newest one's month follows with no heading; earlier months stand under theirs. */
  const months = new Map<string, Cover[]>();
  for (const c of list.slice(HANDS).filter((c): c is Cover => c !== null).sort((a, b) => b.latest - a.latest)) months.set(month(c.latest), [...(months.get(month(c.latest)) ?? []), c]);
  const same = months.get(month(newest)) ?? [];
  months.delete(month(newest));
  const old = (c: Cover): JSX.Element => <Small key={c.tr} c={c} card={show(c)} plays={plays} />;
  return <section className="mshelf mfan" aria-label="Mine" data-n={all}>
    <div className="mshop">{first !== undefined && pile(first, 0)}<div className="piles">{rest.map((c, i) => pile(c, i + 1))}</div></div>
    {same.length > 0 && <div className="olds same">{same.map(old)}</div>}
    {[...months].map(([name, works]) => <div className="mon" key={name}><h3>{name}</h3><div className="olds">{works.map(old)}</div></div>)}
  </section>;
}
