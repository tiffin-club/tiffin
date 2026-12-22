import { type CSSProperties, type JSX, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Cover, PageInfo } from './api.js';
import { dotsOf, gridOf, lastVisit, shelvesOf } from './shelves.js';
import { faceOf } from './badge.js';
import { Back } from './icons.js';

/*
 * Mine as the tiffins the person keeps (owner 2026-12-20, plan item 5: "마인 현재 너무 중구난방임 너무 계속 스크롤"), on one
 * screen that never scrolls down: three shelves one above the other (the Mine redesign, C2), each going sideways. New, what
 * came since their last visit; Continue, a tiffin begun and not finished; All, every other tiffin, in an order that never moves.
 * The shelves are worked out once a visit (shelves.ts). A tap plays the page the cover shows (no sheet first). What others
 * sent by a link stands as one cover of its own, Received, first in All, and plays the latest of them.
 * A shelf shows twelve (P1-8, audit 12-21: All was one row 11,571 px wide, its end out of a mouse's reach); a shelf with
 * more opens, by its name, as a grid of pages in Mine's place, turned by a button a page or the arrow keys.
 */
type Card = { key: string; name: string; n: number; seen: number; face: { look: CSSProperties; title?: string }; go: () => void };

const SEGS = 12;
const SHELF = 12;
/** The last visit, read once as the app starts (shelves.ts). */
const SINCE = lastVisit(localStorage);

const Face = ({ c }: { c: Card }): JSX.Element => <button className="cover tap" type="button" aria-label={`${c.name}, ${c.n} ${c.n === 1 ? 'chapter' : 'chapters'}`} onClick={c.go}>
  <i className="cover-face" style={c.face.look}>{c.face.title && <b className="face-title" aria-hidden="true">{c.face.title}</b>}</i>
  <span className="cover-tag"><span className="cover-name">{c.name}</span></span>
  {/* How far in, as one mark a chapter; the line stands under every card, empty for one chapter, so the pictures line up. */}
  <span className="cover-segs" aria-hidden="true">{c.n > 1 && Array.from({ length: Math.min(c.n, SEGS) }, (_, i) => <i key={i} data-on={i < Math.round((c.seen / c.n) * Math.min(c.n, SEGS)) ? '' : undefined} />)}</span>
</button>;

export function MineCovers({ covers, received, onCover, onOpen, empty }: {
  covers: Cover[]; received: PageInfo[];
  onCover: (cover: Cover) => void;
  onOpen: (chapters: PageInfo[], id: string) => void;
  empty?: ReactNode;
}): JSX.Element {
  const shelves = useMemo(() => shelvesOf(covers, SINCE), [covers]);
  const [open, setOpen] = useState<string | null>(null);
  const card = (c: Cover): Card => ({ key: c.tr, name: c.subject, n: c.count, seen: c.seen, face: faceOf(c, c.subject), go: () => onCover(c) });
  const given: Card[] = received[0] ? [{ key: 'received', name: 'Received', n: received.length, seen: 0, face: faceOf(received[0], 'Received'), go: () => onOpen(received, received[0]!.id) }] : [];
  const rows = ([['New', shelves.fresh.map(card)], ['Continue', shelves.going.map(card)], ['All', [...given, ...shelves.all.map(card)]]] as [string, Card[]][])
    .filter(([, list]) => list.length);
  const grid = rows.find(([name, list]) => name === open && list.length > SHELF);
  return <div className="covers">
    {grid ? <Grid name={grid[0]} list={grid[1]} onBack={() => setOpen(null)} /> : covers.length || given.length ? <div className="mshelves">
      {rows.map(([name, list]) => <section key={name} className="mshelf" aria-label={name}>
        <h2 className="mshelf-name">{list.length > SHELF
          ? <button className="mshelf-more tap" type="button" aria-label={`${name}, every one`} onClick={() => setOpen(name)}>{name}<Chevron /></button>
          : name}</h2>
        <div className="mshelf-row">
          {list.slice(0, SHELF).map((c) => <Face key={c.key} c={c} />)}
        </div>
      </section>)}
    </div> : empty}
  </div>;
}

const Chevron = (): JSX.Element => <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round"><path d="M9 5l7 7-7 7" /></svg>;

/** Every tiffin on one shelf, as pages of a grid that fits the screen (shelves.ts gridOf), one page across at a time. */
function Grid({ name, list, onBack }: { name: string; list: Card[]; onBack: () => void }): JSX.Element {
  const box = useRef<HTMLDivElement>(null);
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
  const { cols, rows } = gridOf(size.w - 24, size.h);
  const per = cols * rows;
  const pages = Array.from({ length: Math.ceil(list.length / per) }, (_, i) => list.slice(i * per, (i + 1) * per));
  const go = (i: number): void => {
    const el = box.current; if (!el) return;
    const to = Math.max(0, Math.min(pages.length - 1, i));
    el.scrollTo({ left: to * el.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const turn = useRef(go); turn.current = go;
  const now = useRef(at); now.current = at;
  useEffect(() => {
    const key = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') { e.stopImmediatePropagation(); onBack(); }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); turn.current(now.current + (e.key === 'ArrowRight' ? 1 : -1)); }
    };
    addEventListener('keydown', key, true); return () => removeEventListener('keydown', key, true);
  }, []);
  return <section className="mgrid" aria-label={name}>
    <h2 className="mgrid-head"><button className="mgrid-back tap" type="button" aria-label="Back to the shelves" onClick={onBack}><Back /></button>{name}</h2>
    <div className="mgrid-pages" ref={box} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}>
      {size.w > 0 && pages.map((page, i) => <div key={i} className="mgrid-page" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}>
        {page.map((c) => <Face key={c.key} c={c} />)}
      </div>)}
    </div>
    {pages.length > 1 && <nav className="mgrid-dots" aria-label="Pages">
      {pages.map((_, i) => i).slice(...dotsOf(pages.length, at, Math.floor(size.w / 44))).map((i) => <button key={i} className="tap" type="button" aria-label={`Page ${i + 1}`} aria-current={i === at ? 'true' : undefined} onClick={() => go(i)}><i /></button>)}
    </nav>}
  </section>;
}
