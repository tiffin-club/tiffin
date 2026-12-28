import { type CSSProperties, type JSX, type PointerEvent, type ReactNode, type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { chaptersOf, type PageInfo, type Pile, type Sheet } from './api.js';
import { AROUND_UNDER, aroundOf, cardOf, cutOf, dotsOf, gridOf, WALL_UNDER } from './shelves.js';
import { faceOf } from './badge.js';
import { Face as AiFace } from './AskTalk.js';
import { backCloses } from './opener.js';
import { Back, Find } from './icons.js';
import { under } from './Pile.js';
import { Preview } from './Preview.js';
import { Named } from './Named.js';

/*
 * Cards of tiffins and of chapters, and the one grid that lays them out: a long shelf of Mine's and a tiffin's chapters in
 * Mine's place (MineCovers.tsx), and the same chapters over the page playing (ChapterSheet.tsx). The tiffins it stands among
 * fill the places its chapters leave, at their size (shelves.ts aroundOf, owner 12-24, 12-25).
 */
type Look = { look: CSSProperties; title?: string };
export type Card = {
  key: string; name: string; label: string; faces: Look[]; go: () => void;
  /** The day it was uploaded, under its name. */
  day?: string;
  /** Said with the name: how many it holds, or where a tiffin begun goes on. */
  count?: string;
  /** How far into it the person is, 0 to 1: a line under its picture. */
  far?: number;
  /** Its name, where its picture plays one page: lays a tiffin begun out, or opens the line of a work, out of where its picture stands. */
  all?: (from: DOMRect) => void;
  /** What that opens is its line; the other works in it, whose pictures come out from under this one. */
  lined?: true; pile?: Pile;
  /** What is behind it, the nearest first, where it has room to lie beside it (`wide`): its versions, the works made from it, its other chapters. */
  behind?: Pile['of']; wide?: boolean;
  /** The AI something said to it is for, and how that stands (asking.ts standOf). */
  ai?: { name: string; has: 'unsent' | 'asked' | 'on' | 'quiet' | 'came' };
  /** The page its one picture is of: what plays there, while it does (Preview.tsx). */
  page?: PageInfo;
  /** A chapter laid out: not looked at yet, or the one left off. */
  unseen?: boolean; on?: boolean;
};

export const Picture = ({ c: { faces, page }, plays }: { c: Card; plays?: boolean }): JSX.Element => faces.length === 1
  ? <i className="cover-face" style={faces[0]!.look}>{faces[0]!.title && <b className="face-title" aria-hidden="true">{faces[0]!.title}</b>}{plays && page && <Preview key={page.id} p={page} />}</i>
  : <i className="cover-face cover-many" data-n={faces.length}>{faces.map((f, i) => <i key={i} style={f.look}>{f.title && <b className="face-title" aria-hidden="true">{f.title}</b>}</i>)}</i>;
const AT = { unsent: 'Not started', asked: 'Waiting', on: 'On it', quiet: 'No word', came: 'Just now' } as const;
const Tag = ({ c }: { c: Card }): JSX.Element => <span className="cover-tag">{c.unseen && <i className="cover-new" />}<span className="cover-name"><Named t={c.name} /></span>{c.ai && <i className="ask-mark cover-ai" data-has={c.ai.has} aria-hidden="true"><AiFace app={c.ai.name} /></i>}{(c.ai || c.day) && <span className="cover-day">{c.ai ? AT[c.ai.has] : c.day}</span>}{c.count && <span className="cover-n">{c.count}</span>}{c.all && <Chevron />}</span>;

export const mouse = (c: Card, r?: Rests): object => (r && c.page ? { onPointerEnter: (e: PointerEvent) => { if (e.pointerType === 'mouse') r.over(c.key); }, onPointerLeave: r.out } : {});
/** Where a mouse on a card is told of, and what its page does in it (plays.ts). */
export type Rests = { plays: boolean; over: (key: string) => void; out: () => void };

/** A card's button in words, with the AI that is on it. */
const said = (c: Card, label: string): string => (c.ai ? `${label}, ${c.ai.name}: ${AT[c.ai.has]}` : label);

/** What lies behind a card, out at its side, each a picture or its colour. */
const Behind = ({ of }: { of: Pile['of'] }): JSX.Element => <span className="cover-behind" aria-hidden="true" style={{ '--n': of.length } as CSSProperties}>{of.map((f, i) => <i key={i} style={{ '--k': i } as CSSProperties}><i style={faceOf(f, '').look} /></i>)}</span>;

export const Face = ({ c, rests }: { c: Card; rests?: Rests }): JSX.Element => c.all
  ? <div className="cover" data-wide={c.wide ? '' : undefined} data-pile={c.wide ? undefined : c.pile && Math.min(c.pile.of.length, 2)} style={c.far === undefined ? undefined : { '--far': c.far } as CSSProperties} data-far={c.far === undefined ? undefined : ''} {...mouse(c, rests)}>
    <button className="cover-play tap" data-key={c.key} type="button" aria-label={c.label} onClick={c.go}><Picture c={c} plays={rests?.plays} /></button>
    <button className="cover-all tap" type="button" aria-label={said(c, `${c.name}, ${c.lined ? 'its versions' : 'every chapter'}`)} onClick={(e) => c.all!(e.currentTarget.previousElementSibling!.getBoundingClientRect())}>{c.wide ? <Behind of={c.behind!} /> : c.pile && <span className="work-pile" aria-hidden="true">{under(c.pile)}</span>}<Tag c={c} /></button>
  </div>
  : <button className="cover tap" data-key={c.key} type="button" aria-label={said(c, c.label)} aria-current={c.on ? 'true' : undefined} onClick={c.go} {...mouse(c, rests)}><Picture c={c} plays={rests?.plays} /><Tag c={c} /></button>;

/** The tiffins of Mine around the one laid out: how many there are, and the `k` nearest it. */
export type Beside = { n: number; of: (k: number) => Card[] };

export const Chevron = (): JSX.Element => <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round"><path d="M9 5l7 7-7 7" /></svg>;

/**
 * One tiffin laid out: all its chapters, first to latest, opened at the one on stage or left off (`page`). Those its cover came
 * with (`known`) stand at once, while they are asked for again; where it came with none, their places stand until they come. The tiffin can change under it (Focus went on to another): the grid stays, and its way back with it.
 */
export function Laid({ tr, name, count, page, known, marked, looked, onOpen, head, ...grid }: {
  tr: string; name: string; count: number; page: PageInfo; known?: PageInfo[];
  /** The page is on stage: ringed even in a tiffin not begun. */
  marked?: boolean;
  /** The pages on stage this visit, seen before the server says so. */
  looked: ReadonlySet<string>; onOpen: (line: PageInfo[], id: string) => void;
  /** What stands at the end of the title's line, once the tiffin is known. */
  head?: (sheet: Sheet) => ReactNode; foot?: ReactNode; beside?: Beside; awake: boolean; here: boolean; onBack: () => void;
}): JSX.Element {
  const [got, setGot] = useState<{ tr: string; sheet: Sheet | null } | null>(null);
  useEffect(() => {
    let live = true;
    void chaptersOf(tr).then((sheet) => { if (live) setGot({ tr, sheet }); });
    return () => { live = false; };
  }, [tr]);
  const sheet = got?.tr === tr ? got.sheet : undefined, line = sheet?.chapters ?? known ?? (sheet === null ? [page] : null);
  const begun = Boolean(line?.some((p) => p.seen || looked.has(p.id)));
  const list = line
    ? line.map((p, i): Card => ({ key: p.id, name: p.title, label: `${i + 1}. ${p.title}`, faces: [faceOf(p, p.title)], go: () => onOpen(line, p.id), unseen: begun && !p.seen && !looked.has(p.id), on: (marked || begun) && p.id === page.id }))
    : Array.from({ length: count }, () => null);
  return <Grid works name={name} count={line?.length ?? count} start={line ? Math.max(0, line.findIndex((p) => p.id === page.id)) : undefined} list={list} head={sheet ? head?.(sheet) : undefined} {...grid} />;
}

/** A card's place, until it comes. */
const Blank = (): JSX.Element => <span className="cover" aria-hidden="true"><i className="cover-face" /><span className="cover-tag" /></span>;

/** Pages across, one at a time: a sweep, a button each (Dots) or the arrow keys. `n` of them, `w` wide. */
export function useAcross(n: number, w: number, keys: boolean, field?: RefObject<HTMLInputElement | null>): { box: RefObject<HTMLDivElement | null>; at: number; go: (i: number) => void; rest: (i: number) => void; onScroll: () => void } {
  const box = useRef<HTMLDivElement>(null), [at, setAt] = useState(0);
  const go = (i: number): void => {
    const el = box.current; if (!el) return;
    el.scrollTo({ left: Math.max(0, Math.min(n - 1, i)) * el.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const turn = useRef(go); turn.current = go;
  const now = useRef(at); now.current = at;
  useEffect(() => {
    if (!keys) return;
    const key = (e: KeyboardEvent): void => {
      // A field keeps its own arrows.
      if ((e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') || (field?.current && e.target === field.current)) return;
      e.preventDefault(); turn.current(now.current + (e.key === 'ArrowRight' ? 1 : -1));
    };
    addEventListener('keydown', key, true); return () => removeEventListener('keydown', key, true);
  }, [keys]);
  return { box, at, go, rest: (i) => { if (box.current) box.current.scrollLeft = i * w; setAt(i); }, onScroll: () => { const el = box.current!; setAt(Math.round(el.scrollLeft / Math.max(1, el.clientWidth))); } };
}
export const Dots = ({ n, at, w, go }: { n: number; at: number; w: number; go: (i: number) => void }): JSX.Element | null => (n < 2 ? null : <nav className="mgrid-dots" aria-label="Pages">
  {Array.from({ length: n }, (_, i) => i).slice(...dotsOf(n, at, Math.floor(w / 44))).map((i) => <button key={i} className="tap" type="button" aria-label={`Page ${i + 1}`} aria-current={i === at ? 'true' : undefined} onClick={() => go(i)}><i /></button>)}
</nav>);

/** Every card of a shelf or a tiffin, as pages of a grid that fits the screen (shelves.ts gridOf), one page across at a time. */
export function Grid({ name, count, list, start, works = false, under = false, head: extra, foot, beside, awake, here, onBack, find }: {
  name: string; /** Its name is a field: the grid holds what is asked for there. */ find?: { asked: string; onAsk: (asked: string) => void }; count?: number; /** Null: its place, until it comes. */ list: (Card | null)[];
  /** The card to open at, by its place: its page is turned to, again whenever it changes. */
  start?: number;
  /** Chapters, whose names take two lines; else tiffins. */
  works?: boolean;
  /** At the end of the title's line, and under the pages. */
  head?: ReactNode; foot?: ReactNode;
  /** Stands around the cards where there is room for it, in place of what is under the pages. */
  beside?: Beside;
  /** Another grid lies over this one. */
  under?: boolean; awake: boolean; here: boolean; onBack: () => void;
}): JSX.Element {
  const head = useRef<HTMLButtonElement>(null), field = useRef<HTMLInputElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0, full: 0 });
  useLayoutEffect(() => {
    const el = box.current!, all = el.parentElement!;
    // `full` is down to the screen's foot, whatever stands under the pages: choosing by it never undoes the choice.
    const read = (): void => setSize({ w: el.clientWidth, h: el.clientHeight, full: all.clientHeight - parseFloat(getComputedStyle(all).paddingBottom) - el.offsetTop });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el); return () => ro.disconnect();
  }, []);
  // The page keeps 12 px at each side, as the shelves do, and 4 above for the ring on a card.
  const below = works ? 44 : WALL_UNDER, { cols, rows } = gridOf(size.w - 24, size.h - 4, list.length, below);
  const around = beside && size.w ? aroundOf(size.w - 24, size.full - 4, list.length, beside.n) : null;
  const per = around ? list.length : cols * rows;
  // Fewer than a line of them on a wide screen, with nothing around: they stand in its middle.
  const few = size.w >= 744 && works && !find && list.length < cols;
  const pages = Array.from({ length: Math.ceil(list.length / per) }, (_, i) => list.slice(i * per, (i + 1) * per));
  const { box, at, go, rest, onScroll } = useAcross(pages.length, size.w, awake && !under, field);
  useLayoutEffect(() => { if (start !== undefined && size.w) rest(Math.floor(start / per)); }, [start, per, size.w]);
  useEffect(() => {
    if (!awake || under) return;
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onBack(); } };
    addEventListener('keydown', key, true); return () => removeEventListener('keydown', key, true);
  }, [awake, under]);
  useEffect(() => (here ? backCloses(onBack) : undefined), [here]);
  // The keyboard goes in with the grid, and back to the card that opened it.
  useEffect(() => {
    const was = document.activeElement as HTMLElement | null;
    (field.current ?? head.current)?.focus({ preventScroll: true });
    return () => was?.focus?.({ preventScroll: true });
  }, []);
  return <section className="mgrid" aria-label={name} data-works={works ? '' : undefined} inert={under}>
    <h2 className="mgrid-head"><button ref={head} className="mgrid-back tap" type="button" aria-label="Back" onClick={onBack}><Back /></button>{find
      ? <form className="mgrid-find" role="search" onSubmit={(e) => { e.preventDefault(); field.current?.blur(); }}><Find /><input ref={field} type="search" aria-label={name} value={find.asked} enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck={false} onChange={(e) => { find.onAsk(e.currentTarget.value); rest(0); }} /></form>
      : <span className="mgrid-name">{name}</span>}{count !== undefined && <span className="cover-n">{count}</span>}{extra}</h2>
    <div className="mgrid-pages" ref={box} onScroll={onScroll}>
      {around && <div className="mgrid-page" data-around="" style={{ gridTemplateColumns: `repeat(${around.cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${around.rows}, minmax(0, ${cardOf(size.w - 24, around.cols, AROUND_UNDER)}px))` }}>
        {list.map((c, j) => (c ? <Face key={c.key} c={c} /> : <Blank key={j} />))}
        {beside!.of(around.cols * around.rows - list.length).map((c, j) => <div key={c.key} className="mgrid-beside" data-cut={cutOf(list.length + j, list.length, around.cols)}><Face c={c} /></div>)}
      </div>}
      {size.w > 0 && !around && pages.map((page, i) => <div key={i} className="mgrid-page" data-few={few ? '' : undefined} style={{ gridTemplateColumns: few ? `repeat(${list.length}, ${(size.w - 14) / cols - 10}px)` : `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0, ${cardOf(size.w - 24, cols, below)}px))` }}>
        {/* Only the page shown and those beside it: a long tiffin's pictures are fetched as they are turned to. */}
        {Math.abs(i - at) < 2 && page.map((c, j) => (c ? <Face key={c.key} c={c} /> : <Blank key={j} />))}
      </div>)}
    </div>
    <Dots n={pages.length} at={at} w={size.w} go={go} />
    {!around && foot}
  </section>;
}
