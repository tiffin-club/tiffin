import { useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type JSX } from 'react';
import type { PageInfo } from './api.js';
import { Staged } from './Leaves.js';
import { liveOf, offer, onTake, playSrc, takenFrame, versionOf, withdraw } from './inplace.js';
import { boxOf, captionOf, safeQuery, wordsOf, type Mark, type Rect, type Safe } from './safe.js';
import { deviceInsets } from './stage.js';
import { titleParts } from './titleparts.js';

/** The header's way back after Focus (styles.css `.app[data-focus] .header`, 360 ms), and a little. */
const HEADER_BACK_MS = 420;

/** How long a card's name stands over its page before it makes room, where it lies on the page's words. */
export const CAPTION_FOR = 2600;

/** The box the card's name, its maker and the header leave free of a card's page. */
function measure(slot: HTMLElement): Safe {
  const at = slot.getBoundingClientRect(), marks: Mark[] = [];
  const add = (e: Element | null, edge: 'top' | 'bottom'): void => { if (!(e instanceof HTMLElement)) return; const r = e.getBoundingClientRect(); marks.push({ x: r.x - at.x, y: r.y - at.y, w: r.width, h: r.height, edge }); };
  add(slot.querySelector('.card-name'), 'bottom'); add(slot.querySelector('.card-maker'), 'bottom');
  document.querySelectorAll('.header > *').forEach((e) => add(e, 'top'));
  return boxOf(marks, at.width, at.height, deviceInsets());
}

/** Where the letters of the card's name and its maker's stand, in the card's own pixels: the name's own box runs the width of the card. */
function marksIn(slot: HTMLElement): Rect[] {
  const at = slot.getBoundingClientRect(), line = document.createRange();
  return [...slot.querySelectorAll('.card-name, .card-maker')].flatMap((mark) => {
    const box = mark.getBoundingClientRect(), walk = document.createTreeWalker(mark, NodeFilter.SHOW_TEXT), out: Rect[] = [];
    while (walk.nextNode()) {
      line.selectNodeContents(walk.currentNode);
      // Lines the name's clamp cuts off are not seen.
      for (const r of line.getClientRects()) if (r.top < box.bottom - 1) out.push({ x: r.x - at.x, y: r.y - at.y, w: r.width, h: r.height });
    }
    return out;
  });
}

/**
 * A Lounge card's page, in place (M1, inplace.ts): under the card's name and over its poster, untouchable (the card keeps
 * every press: a tap its rail, a slow press Focus), muted (no autoplay allowed), shown once its first frame is drawn. Held
 * while it waits as the next one, or while something covers the Lounge; gone, poster only, once it is far. Its asks for data
 * are refused as off stage, as a neighbour's are in Focus (Pages.tsx). Once it has played on screen it is offered to Focus,
 * which takes this same frame over (inplace.ts `take`): then Focus answers it, and it goes on where it was.
 */
export function InPlace({ p, quiet, wait = false, onDrawn, onStage }: { p: PageInfo; quiet: boolean; /** This work is the one on stage: the comments beside it are its own (App.tsx). */ onStage?: (id: string) => void; /** The next one loads only once the work on screen has drawn (opened.ts): together, each came in later. */ wait?: boolean; onDrawn?: () => void }): JSX.Element | null {
  const staged = useContext(Staged);
  useEffect(() => { if (staged === 0) onStage?.(p.id); }, [staged, p.id]);
  const still = useRef(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const run = wait && staged > 0 ? null : liveOf(staged, quiet, still.current);
  const frame = useRef<HTMLIFrameElement>(null);
  const [drawn, setDrawn] = useState(false);
  // Once it has played on screen it stays shown while held (covered), paused on the frame it was at; the next one, held but
  // never played, stays its poster until its turn.
  const [shown, setShown] = useState(false);
  useEffect(() => { if (!run) { setDrawn(false); setShown(false); } else if (drawn && run === 'live') setShown(true); }, [run, drawn]);
  // The page changed under its card (the kept Lounge gave way to the feed's, opened.ts): a new address loads, not yet drawn.
  const version = versionOf(p);
  useEffect(() => () => { setDrawn(false); setShown(false); }, [version]);
  // Taken into Focus (Pages.tsx): Focus pauses and answers it then; given back, it is held or plays as the card is.
  const held = useSyncExternalStore(onTake, takenFrame), mine = held !== null && held === frame.current;
  useEffect(() => { const f = run && shown ? frame.current : null; if (!f) return; offer(p.id, f); return () => withdraw(p.id, f); }, [p.id, run, shown]);
  // Read as the effect runs, not as the card was drawn: Focus takes the frame in its layout effect, in the same commit that
  // quiets this card, and a pause sent after that would hold the page Focus just set playing.
  useEffect(() => { if (takenFrame() !== frame.current) frame.current?.contentWindow?.postMessage({ tiffin: 'pause', on: run !== 'live' }, '*'); }, [run, mine]);
  useEffect(() => {
    if (!run) return;
    const on = (e: MessageEvent): void => {
      const w = frame.current?.contentWindow, m = e.data as { tiffin?: unknown; n?: unknown };
      if (!w || e.source !== w || !m || typeof m.tiffin !== 'string') return;
      if (m.tiffin === 'ready') { setDrawn(true); if (run === 'live') onDrawn?.(); }
      else if (m.tiffin === 'words') setOver({ at: (m as { at?: unknown }).at, named: (m as { named?: unknown }).named === true });
      else if (m.tiffin === 'ask' && takenFrame() !== frame.current && typeof m.n === 'number') w.postMessage({ tiffin: 'answer', n: m.n, ok: false, body: { error: 'OFF_STAGE' } }, '*');
    };
    addEventListener('message', on);
    return () => removeEventListener('message', on);
  }, [run, p.id]);
  // What the platform owes the page (CONTENT_BOUNDARY.md): the card's name never lies on the page's words, nor says a name the
  // page says. The page tells where its words are; a caption that lies on them stands long enough to be read, on a shade that keeps
  // it off them, then makes room; a name the page says itself goes at once (styles.css data-own). The tap that brings the card's rail brings it back (Strip.tsx `picked`).
  const [over, setOver] = useState<{ at: unknown; named: boolean } | null>(null), [read, setRead] = useState(false);
  const plays = run === 'live' && shown && !mine;
  useEffect(() => { if (staged !== 0) { setOver(null); setRead(false); } }, [staged]);
  useEffect(() => {
    if (!plays) return;
    frame.current?.contentWindow?.postMessage({ tiffin: 'named', title: titleParts(p.title).name }, '*');
    const t = window.setTimeout(() => setRead(true), CAPTION_FOR);
    return () => clearTimeout(t);
  }, [plays, p.title]);
  useLayoutEffect(() => {
    const slot = frame.current?.parentElement;
    if (!slot || !over) return;
    const own = captionOf(marksIn(slot), wordsOf(over.at), over.named);
    // Only a caption that goes whole is given its time to be read: a name the page says is being read there already.
    if (own === 'all' && !read && slot.dataset.own !== 'stays') return;
    slot.dataset.own = own;
  }, [over, read]);
  useEffect(() => () => { const slot = anchor.current?.parentElement ?? frame.current?.parentElement; if (slot) delete slot.dataset.own; }, []);
  useEffect(() => { if (!over) delete frame.current?.parentElement?.dataset.own; }, [over]);
  // M6 (review 12-21): the page is told the box the card's name, its maker and the header lie over (safe.ts), from its first
  // frame (?tfsafe=), so a page that keeps its words in the box keeps them clear of the name.
  const anchor = useRef<HTMLElement>(null);
  const [box, setBox] = useState<string | null>(null);
  useLayoutEffect(() => {
    const slot = run && !box ? anchor.current?.parentElement : null;
    if (slot) setBox(safeQuery(measure(slot)));
  }, [run, box]);
  // Told again whenever that box may have moved: back from Focus (which told it the whole screen, Pages.tsx), beside a column
  // that came or went, once a cover is off, and as it comes on stage. Again once the header has come back to its place.
  useEffect(() => {
    const f = frame.current, slot = f?.parentElement;
    if (staged !== 0 || !shown || mine || !f || !slot) return;
    const tell = (): void => { if (takenFrame() !== f) f.contentWindow?.postMessage({ tiffin: 'safe', ...measure(slot) }, '*'); };
    tell();
    const t = window.setTimeout(tell, HEADER_BACK_MS), ro = typeof ResizeObserver === 'function' ? new ResizeObserver(tell) : null;
    ro?.observe(slot);
    return () => { clearTimeout(t); ro?.disconnect(); };
  }, [staged, shown, mine, quiet]);
  if (!run) return null;
  if (!box) return <i ref={anchor} hidden />;
  // A new version is a new frame. An address changed in place is a step in the browser's own history, and the step back that
  // leaves Focus undid it: the card said the new version and showed the one before (12-22).
  return <iframe key={version ?? 0} ref={frame} className="card-live" src={playSrc(p.id, p.key, box, versionOf(p))} title={mine ? p.title : ''} aria-hidden={mine ? undefined : 'true'} tabIndex={mine ? 0 : -1} sandbox="allow-scripts allow-pointer-lock" allow="fullscreen" loading="eager"
    data-drawn={drawn && (run === 'live' || shown) ? '' : undefined} data-focus={mine ? '' : undefined} onLoad={(e) => { if (takenFrame() !== e.currentTarget) e.currentTarget.contentWindow?.postMessage({ tiffin: 'pause', on: run !== 'live' }, '*'); }} />;
}
