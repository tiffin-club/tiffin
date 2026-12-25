import { useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type JSX } from 'react';
import type { PageInfo } from './api.js';
import { Staged } from './Leaves.js';
import { GIVES_WAY_MS, HEAVY, liveOf, offer, onTake, playSrc, reachOf, takenFrame, versionOf, WARM_MS, withdraw } from './inplace.js';
import { boxOf, captionOf, safeQuery, wordsOf, type Mark, type Rect, type Safe } from './safe.js';
import { deviceInsets } from './stage.js';
import { titleParts } from './titleparts.js';

/** The header's way back after Focus (styles.css `.app[data-focus] .header`, 360 ms), and a little. */
const HEADER_BACK_MS = 420;

/** How long a card's name stands over its page before it makes room, where it lies on the page's words. */
export const CAPTION_FOR = 2600;

const WIDE = '(min-width: 720px)';
const onWide = (f: () => void): (() => void) => { const m = matchMedia(WIDE); m.addEventListener('change', f); return () => m.removeEventListener('change', f); };

/** The box the card's name, its maker and the header leave free of a card's page. */
function measure(slot: HTMLElement): Safe {
  // The header stands over where the card comes to rest: measured while a turn still carries the card (Leaves.tsx), it is not over the card yet.
  const at = slot.getBoundingClientRect(), rest = slot.closest('.strip')?.getBoundingClientRect() ?? at, marks: Mark[] = [];
  const add = (e: Element | null, edge: 'top' | 'bottom'): void => { if (!(e instanceof HTMLElement)) return; const r = e.getBoundingClientRect(), o = edge === 'top' ? rest : at; marks.push({ x: r.x - o.x, y: r.y - o.y, w: r.width, h: r.height, edge }); };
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
export function InPlace({ p, quiet, upTo = 2, onNear, onStage }: { p: PageInfo; quiet: boolean; /** This work is the one on stage: the comments beside it are its own (App.tsx). */ onStage?: (id: string) => void; /** How far from the screen a page may begin to load (inplace.ts mayLoad). */ upTo?: number; /** How far this card is and whether it stands, or has nothing to load; null once it is gone. */ onNear?: (card: unknown, at: { staged: number; stands: boolean } | null) => void }): JSX.Element | null {
  const staged = useContext(Staged);
  useEffect(() => { if (staged === 0) onStage?.(p.id); }, [staged, p.id]);
  const still = useRef(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const wide = useSyncExternalStore(onWide, () => matchMedia(WIDE).matches);
  // Its files are in and its own loader is gone (the bridge's 'settled'): only then does it come in over its picture.
  const [stood, setStood] = useState(false);
  // A page that has begun to load goes on, whatever comes on screen: only one not begun waits. A heavy one loads only while it is on
  // screen: turned past before it stood, it gives the line to the work that came.
  const may = liveOf(staged, quiet, still.current, reachOf(wide)), waits = staged > 0 && (p.bytes ?? 0) > HEAVY, begun = useRef(false);
  const run = may && (waits ? stood : begun.current || staged <= upTo) ? may : null;
  useEffect(() => { begun.current = run !== null; }, [run]);
  const frame = useRef<HTMLIFrameElement>(null);
  const [drawn, setDrawn] = useState(false);
  // Loaded, and saying nothing for a while (it failed, or it is no page): it holds back no other.
  const [gaveWay, setGaveWay] = useState(false), [loaded, setLoaded] = useState(false);
  useEffect(() => { if (!run) { setLoaded(false); setGaveWay(false); } else if (loaded && !stood) { const t = window.setTimeout(() => setGaveWay(true), GIVES_WAY_MS); return () => clearTimeout(t); } }, [run, loaded, stood]);
  const card = useRef({}), done = stood || gaveWay || !may || (waits && !run);
  useEffect(() => { onNear?.(card.current, { staged, stands: done }); }, [staged, done, onNear]);
  useEffect(() => () => onNear?.(card.current, null), [onNear]);
  // Once it has played on screen it stays shown while held (covered), paused on the frame it was at.
  const [shown, setShown] = useState(false);
  // A neighbour never played yet runs unseen for WARM_MS once it says it drew, then is paused and shown: it comes in under the
  // finger as it stands on this stage, never as its cover, a phone's picture that changed shape on arrival (owner 12-23).
  const [warm, setWarm] = useState(false);
  useEffect(() => { if (!run) { setDrawn(false); setStood(false); setShown(false); setWarm(false); } else if (stood && run === 'live') setShown(true); }, [run, stood]);
  useEffect(() => { if (!run || !stood || warm || quiet) return; const t = window.setTimeout(() => setWarm(true), WARM_MS); return () => clearTimeout(t); }, [run, stood, warm, quiet]);
  const stands = run === 'held' && (quiet || shown || warm);
  // The page changed under its card (the kept Lounge gave way to the feed's, opened.ts): a new address loads, not yet drawn.
  const version = versionOf(p);
  useEffect(() => () => { setDrawn(false); setStood(false); setShown(false); setWarm(false); setLoaded(false); setGaveWay(false); }, [version]);
  // Taken into Focus (Pages.tsx): Focus pauses and answers it then; given back, it is held or plays as the card is.
  const held = useSyncExternalStore(onTake, takenFrame), mine = held !== null && held === frame.current;
  useEffect(() => { const f = run && (shown || (drawn && run === 'live') || mine) ? frame.current : null; if (!f) return; offer(p.id, f); return () => withdraw(p.id, f); }, [p.id, run, shown, drawn, mine]);
  // Read as the effect runs, not as the card was drawn: Focus takes the frame in its layout effect, in the same commit that
  // quiets this card, and a pause sent after that would hold the page Focus just set playing.
  useEffect(() => { if (takenFrame() !== frame.current) frame.current?.contentWindow?.postMessage({ tiffin: 'pause', on: stands }, '*'); }, [run, mine, stands]);
  useEffect(() => {
    if (!run) return;
    const on = (e: MessageEvent): void => {
      const w = frame.current?.contentWindow, m = e.data as { tiffin?: unknown; n?: unknown };
      if (!w || e.source !== w || !m || typeof m.tiffin !== 'string') return;
      if (m.tiffin === 'ready') setDrawn(true);
      else if (m.tiffin === 'settled') setStood(true);
      else if (m.tiffin === 'words') setOver({ at: (m as { at?: unknown }).at, named: (m as { named?: unknown }).named === true });
      else if (m.tiffin === 'ask' && takenFrame() !== frame.current && typeof m.n === 'number') w.postMessage({ tiffin: 'answer', n: m.n, ok: false, body: { error: 'OFF_STAGE' } }, '*');
    };
    addEventListener('message', on);
    return () => removeEventListener('message', on);
  }, [run, p.id, staged]);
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
    data-drawn={stood && (run === 'live' || shown || warm || mine) ? '' : undefined} data-focus={mine ? '' : undefined} onLoad={(e) => { setLoaded(true); if (takenFrame() !== e.currentTarget) e.currentTarget.contentWindow?.postMessage({ tiffin: 'pause', on: stands }, '*'); }} />;
}
