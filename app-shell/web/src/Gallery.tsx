import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type JSX } from 'react';
import type { PageInfo } from './api.js';
import { inkOn } from './badge.js';
import { useAcross, type Rail } from './across.js';
import { headerBottom } from './stage.js';
import { sweeper } from './swipe.js';
import type { Box } from './stow.js';
import type { Said } from './Pages.js';

/** Where a card stands on the stage, in the stage's own pixels (the face the gallery lies in). */
export function boxOf(card: Element, stage: Element): Box {
  const c = card.getBoundingClientRect(), s = stage.getBoundingClientRect();
  return { x: c.left - s.left, y: c.top - s.top, w: c.width, h: c.height };
}

/** Where the card of a page stands in its face (scrolled into view first), or none where no card is there. */
export function cardBoxOf(face: Element, id: string): Box | null {
  const card = face.querySelector(`.gallery [data-page="${CSS.escape(id)}"]`);
  if (!card) return null;
  card.scrollIntoView({ block: 'nearest' });
  return boxOf(card, face);
}

/**
 * The floor of Mine (stow.ts): a tiffin's pages as cards, each in its page's colour with its title, in the stage's own
 * proportions so a page folds back into its card without stretching. A tap opens that page over the gallery. A sweep to the left
 * goes on to the page (the line: reach.ts), and the cards scroll up and down. Nothing
 * here is played: a card is colour and title, and no card holds a page.
 */
export function Gallery({ pages, at, rail, feed, onOpen, onShown, reading }: {
  pages: PageInfo[]; at: number; rail?: Rail;
  /** Where a sweep that begins on the rail below is handed in, told as the bridge tells a drag (Pages `feed`). */
  feed?: { current: ((m: Said) => void) | null };
  /** The card tapped: which page, and where it stands, so the page can come out of it. */
  onOpen: (i: number, from: Box) => void;
  /** The gallery is on screen: the first thing the app has to show. */
  onShown: () => void;
  /** A page is opened over it: it is still there under the page, and holds its place, but takes no touch. */
  reading: boolean;
}): JSX.Element {
  const root = useRef<HTMLDivElement>(null);
  const across = useAcross(rail);
  const acrossRef = useRef(across); acrossRef.current = across;
  const sweep = useRef(sweeper());
  const [top] = useState(headerBottom);
  const [ratio, setRatio] = useState(innerWidth / innerHeight);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const read = (): void => { if (el.clientWidth && el.clientHeight) setRatio(el.clientWidth / el.clientHeight); };
    read();
    const ro = new ResizeObserver(read); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // The card of the page last on stage is in view where the gallery first lies: a page asked for by name, or one come back to.
  useLayoutEffect(() => { root.current?.querySelector(`[data-page="${CSS.escape(pages[at]?.id ?? '')}"]`)?.scrollIntoView({ block: 'nearest' }); }, []);
  // Where Mine opens on its page, the page is what the app shows first; the gallery is only that once it is the floor in view.
  useEffect(() => { if (!reading) onShown(); }, [reading]);
  // The rail below hands its sweeps here while the gallery is the floor in view (a page opened over it takes them back).
  useEffect(() => {
    if (!feed || reading) return;
    const mine = (m: Said): void => {
      if (typeof m.dx !== 'number') return;
      if (m.tiffin === 'drag') acrossRef.current.drag(m.dx); else if (m.tiffin === 'release') acrossRef.current.release({ dx: m.dx, v: m.v });
    };
    feed.current = mine;
    return () => { if (feed.current === mine) feed.current = null; };
  }, [feed, reading]);
  return <div className="gallery" ref={root} inert={reading} style={{ ...across.style, '--top': `${top}px`, '--ratio': ratio } as CSSProperties}
    onTouchStart={(e) => { const t = e.touches[0]; if (e.touches.length === 1 && t) sweep.current.start(t.clientX, t.clientY, e.timeStamp); }}
    onTouchMove={(e) => { const t = e.touches[0], d = t && sweep.current.move(t.clientX, t.clientY, e.timeStamp); if (d && typeof d.dx === 'number') across.drag(d.dx); }}
    onTouchEnd={(e) => { const d = sweep.current.end(e.timeStamp); if (d && typeof d.dx === 'number') across.release({ dx: d.dx, v: d.v }); }}
    onTouchCancel={() => { const d = sweep.current.cancel(); if (d && typeof d.dx === 'number') across.release({ dx: d.dx, v: d.v }); }}>
    {pages.map((p, i) => <button key={p.id} className="card tap" type="button" data-page={p.id}
      style={{ '--tint': p.color, '--ink-on': inkOn(p.color) } as CSSProperties}
      onClick={(e) => { const stage = root.current?.parentElement; if (stage) onOpen(i, boxOf(e.currentTarget, stage)); }}>
      <span>{p.title}</span>
    </button>)}
  </div>;
}
