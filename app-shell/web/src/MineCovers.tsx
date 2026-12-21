import { type CSSProperties, type JSX, type ReactNode, useMemo } from 'react';
import type { Cover, PageInfo } from './api.js';
import { lastVisit, shelvesOf } from './shelves.js';
import { faceOf } from './badge.js';

/*
 * Mine as the tiffins the person keeps (owner 2026-12-20, plan item 5: "마인 현재 너무 중구난방임 너무 계속 스크롤"), on one
 * screen that never scrolls down: three shelves one above the other (the Mine redesign, C2), each going sideways. New, what
 * came since their last visit; Continue, a tiffin begun and not finished; All, every other tiffin, in an order that never moves.
 * The shelves are worked out once a visit (shelves.ts). A tap plays the page the cover shows (no sheet first). What others
 * sent by a link stands as one cover of its own, Received, first in All, and plays the latest of them.
 */
type Card = { key: string; name: string; n: number; seen: number; face: { look: CSSProperties; title?: string }; go: () => void };

const SEGS = 12;
/** The last visit, read once as the app starts (shelves.ts). */
const SINCE = lastVisit(localStorage);

export function MineCovers({ covers, received, onCover, onOpen, empty }: {
  covers: Cover[]; received: PageInfo[];
  onCover: (cover: Cover) => void;
  onOpen: (chapters: PageInfo[], id: string) => void;
  empty?: ReactNode;
}): JSX.Element {
  const shelves = useMemo(() => shelvesOf(covers, SINCE), [covers]);
  const card = (c: Cover): Card => ({ key: c.tr, name: c.subject, n: c.count, seen: c.seen, face: faceOf(c, c.subject), go: () => onCover(c) });
  const given: Card[] = received[0] ? [{ key: 'received', name: 'Received', n: received.length, seen: 0, face: faceOf(received[0], 'Received'), go: () => onOpen(received, received[0]!.id) }] : [];
  const rows = ([['New', shelves.fresh.map(card)], ['Continue', shelves.going.map(card)], ['All', [...given, ...shelves.all.map(card)]]] as [string, Card[]][])
    .filter(([, list]) => list.length);
  return <div className="covers">
    {covers.length || given.length ? <div className="mshelves">
      {rows.map(([name, list]) => <section key={name} className="mshelf" aria-label={name}>
        <h2 className="mshelf-name">{name}</h2>
        <div className="mshelf-row">
          {list.map((c) => <button key={c.key} className="cover tap" type="button" aria-label={`${c.name}, ${c.n} ${c.n === 1 ? 'chapter' : 'chapters'}`} onClick={c.go}>
            <i className="cover-face" style={c.face.look}>{c.face.title && <b className="face-title" aria-hidden="true">{c.face.title}</b>}</i>
            <span className="cover-tag"><span className="cover-name">{c.name}</span></span>
            {/* How far in, as one mark a chapter; the line stands under every card, empty for one chapter, so the pictures line up. */}
            <span className="cover-segs" aria-hidden="true">{c.n > 1 && Array.from({ length: Math.min(c.n, SEGS) }, (_, i) => <i key={i} data-on={i < Math.round((c.seen / c.n) * Math.min(c.n, SEGS)) ? '' : undefined} />)}</span>
          </button>)}
        </div>
      </section>)}
    </div> : empty}
  </div>;
}
