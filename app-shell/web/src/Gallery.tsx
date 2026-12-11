import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type JSX, type MutableRefObject } from 'react';
import type { PageInfo } from './api.js';
import { answer, type Said } from './Pages.js';
import { headerBottom } from './stage.js';
import { sweeper } from './swipe.js';
import type { Rect } from './reader.js';

/** What a sweep along the screen has carried the gallery: how far, and which way the tiffin that came in is from (Pages `onSide`). */
export type Slide = { side: number; settle: boolean; enter: { dir: 1 | -1; n: number } | null };

/**
 * Mine's floor (owner 12-11): the pages of one tiffin as cards, each the first frame of its page, in the shape of the screen so
 * a page opened from a card grows from it and folds back into it. A tap opens the page as a reader laid over this; a sideways
 * sweep here goes along the line (the next tiffin, then the Lounge), told to the pages as they tell it (`feed`), and a vertical
 * one is this floor's own scroll. `rectOf` is where a card lies in the stage's pixels, brought into view first.
 */
export function Gallery({ pages, tiffin, onOpen, feed, slide, rectOf }: { pages: PageInfo[]; tiffin: string | null; onOpen: (i: number) => void; feed?: { current: ((m: Said) => void) | null }; slide: Slide; rectOf: MutableRefObject<((i: number) => Rect | null) | null> }): JSX.Element {
  const box = useRef<HTMLDivElement>(null), grid = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: innerWidth, h: innerHeight });
  const [card, setCard] = useState(0);
  const [top] = useState(headerBottom);
  const sweep = useRef(sweeper());
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const read = (): void => {
      setSize((o) => (o.w === el.clientWidth && o.h === el.clientHeight ? o : { w: el.clientWidth, h: el.clientHeight }));
      const first = grid.current?.firstElementChild as HTMLElement | null;
      setCard((o) => (first && first.offsetWidth !== o ? first.offsetWidth : o));
    };
    read();
    const ro = new ResizeObserver(read); ro.observe(el);
    return () => ro.disconnect();
  }, [pages.length]);
  // Another tiffin starts at the top; the same one, back from a reader, stays where it was.
  useEffect(() => { if (box.current) box.current.scrollTop = 0; }, [tiffin]);
  useEffect(() => {
    rectOf.current = (i) => {
      const el = box.current, c = grid.current?.children[i] as HTMLElement | undefined;
      if (!el || !c) return null;
      // The card is brought into view first, as little as it takes, so the reader folds into a card that can be seen.
      const y = c.offsetTop - el.scrollTop;
      if (y < 0) el.scrollTop = c.offsetTop - 8; else if (y + c.offsetHeight > el.clientHeight) el.scrollTop = c.offsetTop + c.offsetHeight - el.clientHeight + 8;
      return { x: c.offsetLeft, y: c.offsetTop - el.scrollTop, w: c.offsetWidth };
    };
    return () => { rectOf.current = null; };
  }, [rectOf]);
  // A card is the page's first frame, held there. A page that begins to play before it has loaded (it waits on a picture) tells
  // its time while it should hold: it is told again, and sent back to its start (as Pages does for the pages beside the stage).
  useEffect(() => {
    const said = new WeakMap<MessageEventSource, number | undefined>();
    const on = (e: MessageEvent): void => {
      const m = e.data as Said;
      if (!m || !e.source || !grid.current) return;
      const from = Array.from(grid.current.querySelectorAll('iframe')).find((f) => f.contentWindow === e.source);
      if (!from) return;
      // A card reads its page's data (so a first frame that waits on it shows), and does nothing else a page may ask: no action, no feedback.
      if (m.tiffin === 'ask' && m.op === 'load' && typeof m.n === 'number') { void answer(from.dataset.page ?? '', m, e.source as Window); return; }
      if (m.tiffin !== 'time' || (said.has(e.source) && said.get(e.source) === m.t)) return;
      const first = !said.has(e.source);
      said.set(e.source, m.t);
      (e.source as Window).postMessage({ tiffin: 'pause', on: true }, '*');
      if (first && (m.t ?? 0) > 0) (e.source as Window).postMessage({ tiffin: 'seek', t: 0 }, '*');
    };
    addEventListener('message', on);
    return () => removeEventListener('message', on);
  }, []);
  const scale = card && size.w ? card / size.w : 1;
  const still = (m: Said): Said | null => (typeof m.dx === 'number' ? m : null);
  return <div className="gallery" ref={box} aria-label={tiffin ?? 'Pages'}
    style={{ translate: `${slide.side}px`, transition: slide.settle ? 'translate 360ms var(--ease)' : 'none', ...(slide.enter ? { '--from': `${slide.enter.dir * 30}%`, animation: `rail-in-${slide.enter.n % 2 ? 'a' : 'b'} 420ms var(--ease)` } : {}) } as CSSProperties}
    onTouchStart={(e) => { const t = e.touches[0]; if (e.touches.length === 1 && t) sweep.current.start(t.clientX, t.clientY, e.timeStamp); }}
    onTouchMove={(e) => { const t = e.touches[0], d = t && sweep.current.move(t.clientX, t.clientY, e.timeStamp), m = d && still({ tiffin: 'drag', ...d }); if (m) feed?.current?.(m); }}
    onTouchEnd={(e) => { const d = sweep.current.end(e.timeStamp), m = d && still({ tiffin: 'release', ...d }); if (m) feed?.current?.(m); }}
    onTouchCancel={() => { const d = sweep.current.cancel(), m = d && still({ tiffin: 'release', ...d }); if (m) feed?.current?.(m); }}>
    <div className="grid" ref={grid} style={{ '--shape': `${size.w} / ${size.h}` } as CSSProperties}>
      {pages.map((p, i) => <button key={p.id} className="card tap" type="button" aria-label={p.title} style={{ background: p.color || undefined }} onClick={() => onOpen(i)}>
        <iframe data-page={p.id} src={`/play/${p.id}?tftop=${top}`} title="" loading="lazy" tabIndex={-1} aria-hidden="true" sandbox="allow-scripts" scrolling="no"
          style={{ width: size.w, height: size.h, transform: `scale(${scale})` }}
          // A card is the page's first frame, held there: it does not play.
          onLoad={(e) => { const w = e.currentTarget.contentWindow; w?.postMessage({ tiffin: 'pause', on: true }, '*'); w?.postMessage({ tiffin: 'seek', t: 0 }, '*'); }} />
      </button>)}
    </div>
  </div>;
}
