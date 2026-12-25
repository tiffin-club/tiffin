import type { CSSProperties, JSX } from 'react';
import { BOARD_GAP, BOARD_NAME, boardsOf, TILE_GAP, tilesOf } from './shelves.js';
import { type Card, Chevron, Dots, mouse, Picture, useAcross } from './CoverGrid.js';
import type { usePlaying } from './Preview.js';

/*
 * Mine as the boards its person's agent made (shelves.ts boardsIn; owner 12-25: "에이전트 시켜서 알아서 묶어줘"): every group at
 * once on one screen, all of one size, so nothing stands over the rest. A board is one object: its latest cover large, the next
 * ones close beside it, its name and how many it holds over them. A cover does what it does anywhere in Mine; the name opens the
 * whole board. What fits no screen is a page beside, never further down.
 */
export type BoardCards = { key: string; name: string; n: number; cards: Card[]; go: () => void };

export function Boards({ boards, w, h, plays, awake }: { boards: BoardCards[]; /** The room they stand in. */ w: number; h: number; plays: ReturnType<typeof usePlaying>; awake: boolean }): JSX.Element {
  const DOTS = 44, whole = boardsOf(w, h, boards.length), b = whole.cols * whole.rows < boards.length ? boardsOf(w, h - DOTS, boards.length) : whole;
  const per = b.cols * b.rows, pages = Array.from({ length: Math.ceil(boards.length / per) }, (_, i) => boards.slice(i * per, (i + 1) * per));
  const { box, at, go, onScroll } = useAcross(pages.length, w, awake);
  const board = ({ key, name, n, cards, go }: BoardCards): JSX.Element => {
    const t = tilesOf(b.w, b.h - BOARD_NAME, cards.length), shown = cards.slice(0, t.holds), odd = shown.length > 2 && shown.length % 2 === 0;
    return <section key={key} className="mboard" aria-label={name}>
      <button className="mboard-name tap" type="button" data-board={key} aria-label={`${name}, ${n}`} onClick={go}><b>{name}</b><span className="cover-n">{n}</span><Chevron /></button>
      <div className="mboard-tiles" data-n={Math.min(shown.length, 3)} style={{ gap: TILE_GAP, gridTemplateColumns: `${t.big}px${t.cols ? ` repeat(${t.cols}, minmax(0, 1fr))` : ''}` }}>
        {shown.map((c, i) => <button key={c.key} className="mtile tap" type="button" data-key={c.key} data-wide={odd && i === 1 ? '' : undefined} title={c.name} aria-label={c.label} onClick={c.go} {...mouse(c, i ? undefined : { plays: plays.of(`${key} ${c.key}`), over: () => plays.over(`${key} ${c.key}`), out: plays.out })}><Picture c={c} plays={!i && plays.of(`${key} ${c.key}`)} /></button>)}
      </div>
    </section>;
  };
  return <div className="mboards">
    <div className="mboards-pages" ref={box} onScroll={onScroll}>
      {pages.map((page, i) => <div key={i} className="mboards-page" style={{ gap: BOARD_GAP, gridTemplateColumns: `repeat(${b.cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${b.rows}, ${b.h}px)` } as CSSProperties}>{Math.abs(i - at) < 2 && page.map(board)}</div>)}
    </div>
    <Dots n={pages.length} at={at} w={w} go={go} />
  </div>;
}
