import { type CSSProperties, type JSX, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { chaptersOf, type Cover, type PageInfo } from './api.js';
import { cardOf, dotsOf, gridOf, lastVisit, shelvesOf } from './shelves.js';
import { faceOf } from './badge.js';
import { pageOfCover } from './mine-open.js';
import { backCloses } from './opener.js';
import { Back } from './icons.js';

/*
 * Mine as the tiffins the person keeps (owner 2026-12-20, plan item 5: "마인 현재 너무 중구난방임 너무 계속 스크롤"), on one
 * screen that never scrolls down: three shelves one above the other (the Mine redesign, C2), each going sideways. New, what
 * came since their last visit; Continue, a tiffin begun and not finished; All, every other tiffin, in an order that never moves.
 * The shelves are worked out once a visit (shelves.ts).
 * What a tap does is what the card shows (owner 12-22: "안 보이는 것들이 너무 많아 … 구분이 좀 이상해"; 40 works stood behind
 * one picture that played one of them): one picture plays it; several pictures are a tiffin of several, and a tap lays all of
 * its chapters out in Mine's place. On Continue the picture is the one chapter left off, so it plays; the name under it lays
 * the rest out. What others sent by a link stands as one cover of its own, Received, first in All.
 * A shelf shows twelve (P1-8, audit 12-21: All was one row 11,571 px wide, its end out of a mouse's reach); a shelf with
 * more opens, by its name, as a grid of pages in Mine's place, turned by a button a page or the arrow keys. A tiffin's
 * chapters are laid out in the same grid.
 */
type Look = { look: CSSProperties; title?: string };
type Card = {
  key: string; name: string; label: string; faces: Look[]; go: () => void;
  /** Said beside the name: how many it holds, or where Continue goes on. */
  count?: string;
  /** Continue's name: lays the whole tiffin out, where its picture plays one chapter. */
  all?: () => void;
  /** A chapter laid out: not looked at yet, or the one left off. */
  unseen?: boolean; on?: boolean;
};

const SHELF = 12;
/** The last visit, read once as the app starts (shelves.ts). */
const SINCE = lastVisit(localStorage);
/** The tiffin laid out: one of the covers, or what others sent. */
const RECEIVED = 'received';

const Picture = ({ faces }: { faces: Look[] }): JSX.Element => faces.length === 1
  ? <i className="cover-face" style={faces[0]!.look}>{faces[0]!.title && <b className="face-title" aria-hidden="true">{faces[0]!.title}</b>}</i>
  : <i className="cover-face cover-many" data-n={faces.length}>{faces.map((f, i) => <i key={i} style={f.look}>{f.title && <b className="face-title" aria-hidden="true">{f.title}</b>}</i>)}</i>;
const Tag = ({ c }: { c: Card }): JSX.Element => <span className="cover-tag">{c.unseen && <i className="cover-new" />}<span className="cover-name">{c.name}</span>{c.count && <span className="cover-n">{c.count}</span>}{c.all && <Chevron />}</span>;

const Face = ({ c }: { c: Card }): JSX.Element => c.all
  ? <div className="cover">
    <button className="cover-play tap" type="button" aria-label={c.label} onClick={c.go}><Picture faces={c.faces} /></button>
    <button className="cover-all tap" type="button" aria-label={`${c.name}, every chapter`} onClick={c.all}><Tag c={c} /></button>
  </div>
  : <button className="cover tap" type="button" aria-label={c.label} aria-current={c.on ? 'true' : undefined} onClick={c.go}><Picture faces={c.faces} /><Tag c={c} /></button>;

export function MineCovers({ covers, received, looked, awake, here, onCover, onOpen, empty }: {
  covers: Cover[]; received: PageInfo[];
  /** The pages on stage this visit, seen before the server says so. */
  looked: ReadonlySet<string>;
  /** Mine is the face shown (`here`), and nothing plays over it (`awake`): only then are the keys Mine's. */
  awake: boolean; here: boolean;
  /** Goes on with a tiffin where it was left. */
  onCover: (cover: Cover) => void;
  /** Plays one chapter along the line it was laid out in; `mine` where that line is a tiffin of Mine's. */
  onOpen: (chapters: PageInfo[], id: string, mine: boolean) => void;
  empty?: ReactNode;
}): JSX.Element {
  const shelves = useMemo(() => shelvesOf(covers, SINCE), [covers]);
  const [open, setOpen] = useState<string | null>(null);
  const [laid, setLaid] = useState<string | null>(null);
  const card = (c: Cover): Card => ({ key: c.tr, name: c.subject, ...(c.count > 1
    ? { label: `${c.subject}, ${c.count} chapters`, count: `${c.count}`, faces: c.faces.map((f) => faceOf(f, f.title)), go: () => setLaid(c.tr) }
    : { label: c.subject, faces: [faceOf(c, c.subject)], go: () => onCover(c) }) });
  const going = (c: Cover): Card => ({ key: c.tr, name: c.subject, label: `${c.title}, chapter ${c.at} of ${c.count} of ${c.subject}`, count: `${c.at}/${c.count}`, faces: [faceOf(c, c.title)], go: () => onCover(c), all: () => setLaid(c.tr) });
  const given: Card[] = !received[0] ? [] : [{ key: RECEIVED, name: 'Received', label: `Received, ${received.length}`, faces: received.slice(0, 4).map((p) => faceOf(p, p.title)),
    ...(received.length > 1 ? { count: `${received.length}`, go: () => setLaid(RECEIVED) } : { go: () => onOpen(received, received[0]!.id, false) }) }];
  const rows = ([['New', shelves.fresh.map(card)], ['Continue', shelves.going.map(going)], ['All', [...given, ...shelves.all.map(card)]]] as [string, Card[]][])
    .filter(([, list]) => list.length);
  const grid = rows.find(([name, list]) => name === open && list.length > SHELF);
  const cover = laid ? covers.find((c) => c.tr === laid) : undefined;
  const sent = laid === RECEIVED && received.length > 0;
  // What a grid covers stays as it was left, out of reach: the way back is to the same place.
  return <div className="covers">
    {covers.length || given.length ? <div className="mshelves" inert={Boolean(grid || cover || sent)}>
      {rows.map(([name, list]) => <section key={name} className="mshelf" aria-label={name}>
        <h2 className="mshelf-name">{list.length > SHELF
          ? <button className="mshelf-more tap" type="button" aria-label={`${name}, every one`} onClick={() => setOpen(name)}>{name}<Chevron /></button>
          : name}</h2>
        <div className="mshelf-row">
          {list.slice(0, SHELF).map((c) => <Face key={c.key} c={c} />)}
        </div>
      </section>)}
    </div> : empty}
    {grid && <Grid name={grid[0]} list={grid[1]} under={Boolean(cover || sent)} awake={awake} here={here} onBack={() => setOpen(null)} />}
    {cover && <Laid key={cover.tr} cover={cover} looked={looked} awake={awake} here={here} onOpen={(line, id) => onOpen(line, id, true)} onBack={() => setLaid(null)} />}
    {sent && <Grid works name="Received" list={received.map((p) => ({ key: p.id, name: p.title, label: p.title, faces: [faceOf(p, p.title)], go: () => onOpen(received, p.id, false) }))} awake={awake} here={here} onBack={() => setLaid(null)} />}
  </div>;
}

const Chevron = (): JSX.Element => <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round"><path d="M9 5l7 7-7 7" /></svg>;

/** One tiffin laid out: all its chapters, first to latest, opened where the person left off. Its places stand until they come. */
function Laid({ cover, looked, onOpen, ...grid }: { cover: Cover; looked: ReadonlySet<string>; awake: boolean; here: boolean; onOpen: (line: PageInfo[], id: string) => void; onBack: () => void }): JSX.Element {
  const [line, setLine] = useState<PageInfo[] | null>(null);
  useEffect(() => {
    let live = true;
    void chaptersOf(cover.tr).then((s) => { if (live) setLine(s?.chapters ?? [pageOfCover(cover)]); });
    return () => { live = false; };
  }, []);
  const begun = Boolean(line?.some((p) => p.seen || looked.has(p.id)));
  const list = line
    ? line.map((p, i): Card => ({ key: p.id, name: p.title, label: `${i + 1}. ${p.title}`, faces: [faceOf(p, p.title)], go: () => onOpen(line, p.id), unseen: begun && !p.seen && !looked.has(p.id), on: begun && p.id === cover.id }))
    : Array.from({ length: cover.count }, () => null);
  return <Grid works name={cover.subject} count={cover.count} start={Math.max(0, line ? line.findIndex((p) => p.id === cover.id) : cover.at - 1)} list={list} {...grid} />;
}

/** Every card of a shelf or a tiffin, as pages of a grid that fits the screen (shelves.ts gridOf), one page across at a time. */
function Grid({ name, count, list, start, works = false, under = false, awake, here, onBack }: {
  name: string; count?: number; /** Null: its place, until it comes. */ list: (Card | null)[];
  /** The card to open at, by its place: its page is turned to, again whenever it changes. */
  start?: number;
  /** Chapters, whose names take two lines; else tiffins. */
  works?: boolean;
  /** Another grid lies over this one. */
  under?: boolean; awake: boolean; here: boolean; onBack: () => void;
}): JSX.Element {
  const box = useRef<HTMLDivElement>(null), head = useRef<HTMLButtonElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [at, setAt] = useState(0);
  useLayoutEffect(() => {
    const el = box.current!;
    const read = (): void => setSize({ w: el.clientWidth, h: el.clientHeight });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el); return () => ro.disconnect();
  }, []);
  // The page keeps 12 px at each side, as the shelves do.
  const foot = works ? 44 : 30, { cols, rows } = gridOf(size.w - 24, size.h, list.length, foot);
  const per = cols * rows;
  const pages = Array.from({ length: Math.ceil(list.length / per) }, (_, i) => list.slice(i * per, (i + 1) * per));
  useLayoutEffect(() => {
    if (start === undefined || !size.w) return;
    const to = Math.floor(start / per);
    box.current!.scrollLeft = to * size.w; setAt(to);
  }, [start, per, size.w]);
  const go = (i: number): void => {
    const el = box.current; if (!el) return;
    const to = Math.max(0, Math.min(pages.length - 1, i));
    el.scrollTo({ left: to * el.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const turn = useRef(go); turn.current = go;
  const now = useRef(at); now.current = at;
  useEffect(() => {
    if (!awake || under) return;
    const key = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') { e.stopImmediatePropagation(); onBack(); }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); turn.current(now.current + (e.key === 'ArrowRight' ? 1 : -1)); }
    };
    addEventListener('keydown', key, true); return () => removeEventListener('keydown', key, true);
  }, [awake, under]);
  useEffect(() => (here ? backCloses(onBack) : undefined), [here]);
  // The keyboard goes in with the grid, and back to the card that opened it.
  useEffect(() => {
    const was = document.activeElement as HTMLElement | null;
    head.current?.focus({ preventScroll: true });
    return () => was?.focus?.({ preventScroll: true });
  }, []);
  return <section className="mgrid" aria-label={name} data-works={works ? '' : undefined} inert={under}>
    <h2 className="mgrid-head"><button ref={head} className="mgrid-back tap" type="button" aria-label="Back" onClick={onBack}><Back /></button><span className="mgrid-name">{name}</span>{count !== undefined && <span className="cover-n">{count}</span>}</h2>
    <div className="mgrid-pages" ref={box} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}>
      {size.w > 0 && pages.map((page, i) => <div key={i} className="mgrid-page" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0, ${cardOf(size.w - 24, cols, foot)}px))` }}>
        {/* Only the page shown and those beside it: a long tiffin's pictures are fetched as they are turned to. */}
        {Math.abs(i - at) < 2 && page.map((c, j) => (c ? <Face key={c.key} c={c} /> : <span key={j} className="cover" aria-hidden="true"><i className="cover-face" /><span className="cover-tag" /></span>))}
      </div>)}
    </div>
    {pages.length > 1 && <nav className="mgrid-dots" aria-label="Pages">
      {pages.map((_, i) => i).slice(...dotsOf(pages.length, at, Math.floor(size.w / 44))).map((i) => <button key={i} className="tap" type="button" aria-label={`Page ${i + 1}`} aria-current={i === at ? 'true' : undefined} onClick={() => go(i)}><i /></button>)}
    </nav>}
  </section>;
}
