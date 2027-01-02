import { useEffect, useRef, useSyncExternalStore, type CSSProperties, type JSX, type ReactNode } from 'react';
import type { Ask } from './asking.js';
import { monthOf } from './sift.js';
import type { Cover, LineNode, PageInfo } from './api.js';
import { faceOf } from './badge.js';
import { behind, lean } from './hand.js';
import { type Card, Chevron, mouse, Picture } from './CoverGrid.js';
import { Heart, Lock } from './icons.js';
import { SIDE } from './sidework.js';
import { useVersions } from './versions.js';
import { tintOf } from './initial.js';
import { Where } from './Where.js';
import { onlyYours, told, type Does, type Stand } from './stands.js';
import { Face as AiFace } from './AskTalk.js';

export const AT = { unsent: 'Not started', asked: 'Waiting', on: 'On it', quiet: 'No word', came: 'Just now' } as const;
/** How many works stand as hands before the rest stand small. */
export const HANDS = 5;
/** The same on a phone: the first, and two rows of three. */
const HANDS_UP = 7;
const onSide = (f: () => void): (() => void) => { const m = matchMedia(SIDE); m.addEventListener('change', f); return () => m.removeEventListener('change', f); };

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
/** What a work of theirs got back. */
export const Got = ({ p, onMore }: { p: PageInfo; onMore: (id: string) => void }): JSX.Element => <button className="pile-got tap" type="button" aria-label={`${p.likes} likes, ${p.comments ?? 0} comments`} onClick={() => onMore(p.id)}><Heart size={20} />{p.likes}<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round"><path d="M5 5h14a1.500 1.500 0 0 1 1.500 1.500v8.500a1.500 1.500 0 0 1-1.500 1.500h-7.500L7.500 20v-3.500H5a1.500 1.500 0 0 1-1.500-1.500V6.500A1.500 1.500 0 0 1 5 5z" /></svg>{p.comments ?? 0}</button>;
/** One version in a row of them: its picture or, where none was kept, its number on its colour. */
export const Shot = ({ color, picture, n }: { color: string; picture?: string; n: number | null }): JSX.Element => <i aria-hidden="true" style={faceOf({ color, ...(picture ? { cover: picture } : {}) }, '').look}>{picture ? null : n}</i>;
/** Every version of the first one, the newest first, each pressed to be seen: where no bench has room for them. */
function Strip({ c, onPlay, onVersion }: { c: Cover; onPlay: (c: Cover) => void; onVersion: (c: Cover, n: LineNode) => void }): JSX.Element {
  const nodes = useVersions(c);
  return <div className="pile-strip" role="group" aria-label="Versions">{c.waits && <button className="tap" type="button" data-now="" aria-label={c.waits.said ?? 'New version'} onClick={() => onPlay(c)}><Shot color={c.color} n={numbersOf(c, []).versions} {...(c.waits.picture ? { picture: c.waits.picture } : {})} /></button>}{nodes?.map((n) => <button key={n.version} className="tap" type="button" data-now={n.current && !c.waits ? '' : undefined} aria-label={n.words ?? n.changed ?? c.subject} onClick={() => onVersion(c, n)}><Shot color={c.color} n={n.version} {...(n.current && (c.waits ? c.waits.plays : c.cover) ? { picture: (c.waits ? c.waits.plays : c.cover)! } : n.picture ? { picture: n.picture } : {})} /></button>)}</div>;
}
/** How many versions it has, and how many works were made of it: of the first of a line, what its tree has (Tree.tsx). */
export const numbersOf = (c: Cover, own: PageInfo[]): { versions: number; spins: number } => (c.pile && !c.pile.root ? { versions: c.versions ?? 1, spins: c.pile.n } : { versions: Math.max(c.versions ?? 1, c.line?.length ?? 1), spins: own.filter((p) => p.id === c.id || (c.line ?? []).some((l) => l.id === p.id)).reduce((t, p) => t + (p.remixes ?? 0), 0) });
export const versionsSaid = (n: number): string => (n === 1 ? '1 version' : `${n} versions`);
/** What stands in Mine: the one on its way first, which keeps its place once that is settled, for as long as they stay; then the hands, what else is of the newest one's month, and the earlier months. */
/** A part of Mine after what came last: a month or, where their agent grouped them, a group, whose name opens all of it. */
export interface Part { name: string; works: Cover[]; /** How many its name opens. */ n?: number; go?: () => void }
export interface Group { name: string; covers: Cover[]; go: () => void }
export const PartName = ({ name, n, go }: Part): JSX.Element => <h3>{go ? <button className="mon-all tap" type="button" aria-label={`${name}, ${n}`} onClick={go}>{name}<span className="cover-n">{n}</span><Chevron /></button> : name}</h3>;
export function useOrder(covers: Cover[], groups: readonly Group[], own: PageInfo[], stands: (p: PageInfo) => Stand & { open: boolean }, hands: number): { mine: (c: Cover | null) => PageInfo | undefined; due: string | null; first: Cover[]; same: Cover[]; parts: Part[] } {
  const due = useRef<string | null>(null), mine = (c: Cover | null): PageInfo | undefined => (c?.own ? own.find((p) => p.id === c.id) : undefined);
  const goes = (c: Cover | null): boolean => { const p = mine(c); return p !== undefined && ['goes', 'rest'].includes(stands(p).st); }, next = covers.find(goes);
  if (next && !goes(covers.find((c) => c?.id === due.current) ?? null)) due.current = next.id;
  const list = [...covers].sort((a, b) => Number(b.id === due.current) - Number(a.id === due.current)), first = list.slice(0, hands), rest = list.slice(hands);
  // A group is whole in its place, what came last among it: as many as its name says.
  if (groups.length) return { mine, due: due.current, first, same: [], parts: groups.map((g) => ({ name: g.name, works: g.covers, n: g.covers.length, go: g.go })) };
  const newest = Math.max(0, ...list.map((c) => c.latest)), months = new Map<string, Cover[]>();
  for (const c of rest.sort((a, b) => b.latest - a.latest)) { const m = monthOf(c.latest, newest); months.set(m, [...(months.get(m) ?? []), c]); }
  const now = monthOf(newest, newest), same = months.get(now) ?? []; months.delete(now);
  return { mine, due: due.current, first, same, parts: [...months].map(([name, works]) => ({ name, works })) };
}
/** Mine as a column of hands of cards: the work that changed last, large, then the others two by two (every fifth across). */
export function Piles({ rows, covers, groups, foot, top, show, all, plays, asks, own, stands, onWhere, onSwitch, onPlay, onMore, onVersion }: {
  /** Beside a work that stands alone. */ rows?: ReactNode; covers: Cover[]; groups: readonly Group[]; /** What of others stands after them (Others.tsx). */ foot?: ReactNode; /** The work each family came of, by the one of it in front (hand.ts). */ top: ReadonlyMap<string, Cover>; show: (c: Cover) => Card; all: number;
  plays: Plays;
  asks: readonly Ask[]; own: PageInfo[]; /** Where one of theirs stands to the Lounge; `open`, whether anyone but them can open it. */ stands: (p: PageInfo) => Stand & { open: boolean }; onWhere: (p: PageInfo, does: Does) => void; onSwitch: ((id: string | null) => void) | undefined; onPlay: (c: Cover) => void; onMore: (id: string) => void; onVersion: (c: Cover, n: LineNode) => void;
}): JSX.Element {
  const side = useSyncExternalStore(onSide, () => matchMedia(SIDE).matches), { mine, first: hands, same, parts } = useOrder(covers, groups, own, stands, side ? HANDS : HANDS_UP);
  const pile = (c: Cover, i: number): JSX.Element => {
    const card = show(c), back = behind(c);
    const n = back.length + 1, asked = asks.find((a) => a.page === c.id || a.as === c.id)?.words ?? c.words;
    const open = (from: Element): void => (card.all ? card.all(from.getBoundingClientRect()) : card.go());
    const hero = i === 0, its = mine(c), at = its && stands(its);
    const { versions } = numbersOf(c, own), of = numbersOf(top.get(c.tr) ?? c, own), spins = of.spins, counts = [versionsSaid(of.versions), ...(spins ? [spins === 1 ? '1 spin-off' : `${spins.toLocaleString('en')} spin-offs`] : [])].join(', ');
    const rests = { plays: plays.of(card.key), over: plays.over, out: plays.out };
    return <div className="pile cover" key={card.key} data-hero={hero ? '' : undefined}>
      <button className="pile-hand tap" type="button" data-key={card.key} aria-label={card.label} style={{ '--an': `${lean(n)}deg` } as CSSProperties} {...mouse(card, rests)} onClick={(e) => open(e.currentTarget)}>
        {back.map((f, k) => <i key={k} className="pile-back" style={{ '--j': k + 1, ...faceOf(f, '').look } as CSSProperties} />).reverse()}
        <span className="pile-front"><Picture c={card} plays={plays.of(card.key)} /></span>
      </button>
      {hero && <button className="pile-play tap" type="button" aria-label={`Play ${card.name}`} onClick={() => onPlay(c)}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M7 4.5v15l13-7.5z" /></svg>Play</button>}
      <div className="pile-head">
        <button className="pile-name tap" type="button" tabIndex={-1} onClick={(e) => open(e.currentTarget.closest('.pile')!.querySelector('.pile-hand')!)}>
          <b>{card.unseen && <i className="cover-new" />}{card.name}</b>
          {(c.lined || c.count < 2) && (!hero || !asked || spins > 0) && <span className="pile-n">{counts}{c.pile?.by && <span className="pile-by" aria-label={`With ${c.pile.by.map((p) => p.name).join(', ')}`}>{c.pile.by.map((p) => (p.face ? <img key={p.name} src={p.face} alt="" referrerPolicy="no-referrer" /> : <i key={p.name} style={{ background: tintOf(p.name) }}>{p.name.slice(0, 1).toUpperCase()}</i>))}</span>}</span>}
          {!hero && !c.lined && c.count > 1 && <span>{card.count ? `${card.count} · ${card.day}` : card.day}</span>}
          {card.ai && <span className="pile-ai"><i className="ask-mark cover-ai" data-has={card.ai.has} aria-hidden="true"><AiFace app={card.ai.name} /></i>{AT[card.ai.has]}</span>}
        </button>
        <button className="pile-more tap" type="button" aria-label={`About ${card.name}`} aria-haspopup="dialog" onClick={() => onMore(c.id)}><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg></button>
      </div>
      {hero && asked && <p className="pile-said">{asked}</p>}
      {hero && its && at && !c.yours && !its.journal && told(at) ? <p className="pile-where"><Up id={its.id} onSwitch={onSwitch} /><Where key={its.id} stand={at} onDo={(does) => onWhere(its, does)} /></p> : ((at && !at.open) || c.yours) && <p className="pile-tag"><Lock />{onlyYours(at, c.yours)}</p>}
      {hero && its && at && at.open && !told(at) && !c.yours && <Got p={its} onMore={onMore} />}
      {hero && !side && versions > 1 && <Strip key={c.id} c={c} onPlay={onPlay} onVersion={onVersion} />}
    </div>;
  };
  /* The month of the newest stands as hands; what last changed in an earlier month stands small, under its month. */
  const [first, ...rest] = hands;
  const old = (c: Cover): JSX.Element => <Small key={c.tr} c={c} card={show(c)} plays={plays} />;
  return <section className="mshelf mfan" aria-label="Mine" data-n={all}>
    <div className="mshop">{first !== undefined && pile(first, 0)}{rest.length + same.length + parts.length === 0 ? rows : <div className="piles">{rest.map((c, i) => pile(c, i + 1))}</div>}</div>
    {same.length > 0 && <div className="olds same">{same.map(old)}</div>}
    {parts.map((m) => <div className="mon" key={m.name}><PartName {...m} /><div className="olds">{m.works.map(old)}</div></div>)}
    {foot}
  </section>;
}
