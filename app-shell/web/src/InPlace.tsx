import { useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type JSX } from 'react';
import type { PageInfo } from './api.js';
import { Staged } from './Leaves.js';
import { liveOf, offer, onTake, playSrc, takenNow, versionOf } from './inplace.js';
import { boxOf, safeQuery, type Mark } from './safe.js';
import { deviceInsets } from './stage.js';

/**
 * A Lounge card's page, in place (M1, inplace.ts): under the card's name and over its poster, untouchable (the card keeps
 * every press: a tap its rail, a slow press Focus), muted (no autoplay allowed), shown once its first frame is drawn. Held
 * while it waits as the next one, or while something covers the Lounge; gone, poster only, once it is far. Its asks for data
 * are refused as off stage, as a neighbour's are in Focus (Pages.tsx). Once it has played on screen it is offered to Focus,
 * which takes this same frame over (inplace.ts `take`): then Focus answers it, and it goes on where it was.
 */
export function InPlace({ p, quiet }: { p: PageInfo; quiet: boolean }): JSX.Element | null {
  const staged = useContext(Staged);
  const still = useRef(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const run = liveOf(staged, quiet, still.current);
  const frame = useRef<HTMLIFrameElement>(null);
  const [drawn, setDrawn] = useState(false);
  // Once it has played on screen it stays shown while held (covered), paused on the frame it was at; the next one, held but
  // never played, stays its poster until its turn.
  const [shown, setShown] = useState(false);
  useEffect(() => { if (!run) { setDrawn(false); setShown(false); } else if (drawn && run === 'live') setShown(true); }, [run, drawn]);
  // Taken into Focus (Pages.tsx): Focus pauses and answers it then; given back, it is held or plays as the card is.
  const mine = useSyncExternalStore(onTake, takenNow) === p.id;
  useEffect(() => { offer(p.id, run && shown ? frame.current : null); return () => offer(p.id, null); }, [p.id, run, shown]);
  useEffect(() => { if (!mine) frame.current?.contentWindow?.postMessage({ tiffin: 'pause', on: run !== 'live' }, '*'); }, [run, mine]);
  useEffect(() => {
    if (!run) return;
    const on = (e: MessageEvent): void => {
      const w = frame.current?.contentWindow, m = e.data as { tiffin?: unknown; n?: unknown };
      if (!w || e.source !== w || !m || typeof m.tiffin !== 'string') return;
      if (m.tiffin === 'ready') setDrawn(true);
      else if (m.tiffin === 'ask' && takenNow() !== p.id && typeof m.n === 'number') w.postMessage({ tiffin: 'answer', n: m.n, ok: false, body: { error: 'OFF_STAGE' } }, '*');
    };
    addEventListener('message', on);
    return () => removeEventListener('message', on);
  }, [run, p.id]);
  // M6 (review 12-21): the page is told the box the card's name, its maker and the header lie over (safe.ts), from its first
  // frame (?tfsafe=), so a page that keeps its words in the box keeps them clear of the name.
  const anchor = useRef<HTMLElement>(null);
  const [box, setBox] = useState<string | null>(null);
  useLayoutEffect(() => {
    if (!run || box) return;
    const slot = anchor.current?.parentElement; if (!slot) return;
    const at = slot.getBoundingClientRect(), marks: Mark[] = [];
    const add = (e: Element | null, edge: 'top' | 'bottom'): void => { if (!(e instanceof HTMLElement)) return; const r = e.getBoundingClientRect(); marks.push({ x: r.x - at.x, y: r.y - at.y, w: r.width, h: r.height, edge }); };
    add(slot.querySelector('.card-name'), 'bottom'); add(slot.querySelector('.card-maker'), 'bottom');
    document.querySelectorAll('.header > *').forEach((e) => add(e, 'top'));
    setBox(safeQuery(boxOf(marks, at.width, at.height, deviceInsets())));
  }, [run, box]);
  if (!run) return null;
  if (!box) return <i ref={anchor} hidden />;
  return <iframe ref={frame} className="card-live" src={playSrc(p.id, p.key, box, versionOf(p))} title={mine ? p.title : ''} aria-hidden={mine ? undefined : 'true'} tabIndex={mine ? 0 : -1} sandbox="allow-scripts allow-pointer-lock" allow="fullscreen" loading="eager"
    data-drawn={drawn && (run === 'live' || shown) ? '' : undefined} data-focus={mine ? '' : undefined} onLoad={(e) => { if (!mine) e.currentTarget.contentWindow?.postMessage({ tiffin: 'pause', on: run !== 'live' }, '*'); }} />;
}
