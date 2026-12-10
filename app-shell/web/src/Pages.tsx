import { headerBottom } from './stage.js';
import { keyStep, offsetOf, stepOf, type Axis } from './swipe.js';
import { useEffect, useRef, useState, type CSSProperties, type JSX } from 'react';
import type { PageInfo } from './api.js';
import { shadeOf, sweepOf, turnOf } from './turn.js';

/** The device's own place, rounded to about a kilometre, once the person has asked for the weather where they are. */
const HERE = 'tiffin.here';
/** How long a page that ended stands before the next comes on, when Play the next one is on. */
const NEXT_AFTER = 4000;

/** What a played page's bridge says (src/play/bridge.ts), and 'locate' from the weather page (src/weather/weather.ts). */
type Said = { tiffin: string; c?: string; t?: number; d?: number; dx?: number; dy?: number; v?: number; url?: string; key?: string; n?: number; op?: string; body?: unknown };

/** What a page may ask the app for (the bridge's tiffin.load / action / feedback), and how the app asks tiffin. */
const ASKS: Readonly<Record<string, 'GET' | 'POST'>> = { load: 'GET', action: 'POST', feedback: 'POST' };

/** Asks tiffin for a page, as the person, and answers the page that asked. Only a bundled page (pg_) has a runtime. */
async function answer(id: string, m: Said, to: Window): Promise<void> {
  const method = ASKS[m.op ?? ''];
  let ok = false, body: unknown = { error: 'NOT_HERE' };
  if (method && id.startsWith('pg_')) {
    try {
      const r = await fetch(`/api/pages/${id}/${m.op}`, { method, credentials: 'same-origin', headers: method === 'POST' ? { 'content-type': 'application/json', 'x-tiffin': '1' } : {}, ...(method === 'POST' ? { body: JSON.stringify(m.body ?? {}) } : {}) });
      ok = r.ok; body = await r.json();
    } catch { body = { error: 'OFFLINE' }; }
  }
  to.postMessage({ tiffin: 'answer', n: m.n, ok, body }, '*');
}

/**
 * The pages of a tiffin, side by side (the Lounge: one under the next): a drag along the tab's axis turns the page and
 * settles on the nearest page (swipe.ts). The page on stage and its two neighbours are loaded; the others wait. Only the page on stage is heard, and it
 * is held while something covers it.
 */
export function Pages({ axis, pages, at, onAt, covered, onFirst, flip, autoNext, book = false, rail, onTone }: { /** Which way the tab turns its pages (swipe.ts). */ axis: Axis; pages: PageInfo[]; at: number; onAt: (i: number) => void; covered: boolean; onFirst: () => void; flip: number; autoNext: boolean; /** Turn the pages like a book (Mine, sideways), not slide them (Lounge, one under the next). */ book?: boolean; /** Mine only: a sweep along the screen moves along the rail of tiffins (+1 on, -1 back); can says whether there is a place to go. */ rail?: { can: (step: 1 | -1) => boolean; go: (step: 1 | -1) => void }; /** The colour at the top of the page playing, as it says. */ onTone?: (c: string) => void }): JSX.Element {
  const frames = useRef<Record<string, HTMLIFrameElement | null>>({});
  const line = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState(0);
  const [settle, setSettle] = useState(false);
  /** How far a sweep along the screen has carried the stage, and which way the tiffin that came in is from (n alternates so each one plays). */
  const [side, setSide] = useState(0);
  const [enter, setEnter] = useState<{ dir: 1 | -1; n: number } | null>(null);
  const railRef = useRef(rail); railRef.current = rail;
  const paused = useRef(false);
  /** The page playing keeps its own time (it said 'time'), so it has a front and a back a tap can turn between. */
  const timed = useRef(false);
  const next = useRef(0);
  const coveredRef = useRef(covered); coveredRef.current = covered;
  const current = pages[at];
  const win = (): Window | null => (current ? frames.current[current.id]?.contentWindow ?? null : null);
  const tell = (m: object): void => { win()?.postMessage(m, '*'); };

  const go = (i: number): void => { setSettle(true); setDrag(0); if (i >= 0 && i < pages.length && i !== at) onAt(i); };
  // Where the person is, for the weather, once they have said so on the weather page: kept on this device, roughly.
  const [here, setHere] = useState<string | null>(() => localStorage.getItem(HERE));
  const locate = (): void => navigator.geolocation?.getCurrentPosition((p) => {
    const at = `${p.coords.latitude.toFixed(2)},${p.coords.longitude.toFixed(2)}`;
    localStorage.setItem(HERE, at); setHere(at);
  }, () => undefined, { maximumAge: 30 * 60_000, timeout: 15_000 });
  // How far down the header reaches: the page runs to the top edge and starts its content below it (bridge: --tf-top).
  const [top] = useState(headerBottom);
  const srcOf = (p: PageInfo): string => `/play/${p.id}?tftop=${top}${p.id === 'weather' && here ? `&at=${here}` : ''}`;

  useEffect(() => { if (flip) tell({ tiffin: 'flip' }); }, [flip]);
  // Once the person moves on from a page, or leaves the app, what it held is what they saw: the next time, what came in
  // since is marked fresh for them (src/page/fresh.ts). Not when it comes on stage: it is still being served then.
  useEffect(() => {
    const id = current?.id;
    if (!id?.startsWith('pg_')) return;
    const saw = (): void => { void fetch(`/api/pages/${id}/seen`, { method: 'POST', keepalive: true, credentials: 'same-origin', headers: { 'x-tiffin': '1' } }).catch(() => undefined); };
    addEventListener('pagehide', saw);
    return () => { removeEventListener('pagehide', saw); saw(); };
  }, [current?.id]);
  // A page comes on stage from its start; the neighbours waiting beside it hold.
  useEffect(() => {
    paused.current = false;
    timed.current = false;
    if (line.current) line.current.style.transform = 'scaleX(0)';
    for (const p of pages) if (p.id !== current?.id) frames.current[p.id]?.contentWindow?.postMessage({ tiffin: 'pause', on: true }, '*');
    tell({ tiffin: 'seek', t: 0 });
  }, [at]);
  // Covered by the curtain or a sheet: the page holds; uncovered, it goes on unless the person paused it. (After the
  // seek above: a page let go on before it is back at its start would be judged stuck and sent to its end.)
  useEffect(() => { tell({ tiffin: 'pause', on: covered || paused.current }); }, [covered, at]);
  // The band under the status bar starts from the page's own colour, so it reads as the page running to the top; the bridge's tone refines it.
  useEffect(() => { if (current?.color) onTone?.(current.color); }, [current?.id]);

  useEffect(() => {
    const on = (e: MessageEvent): void => {
      const m = e.data as Said;
      if (!m || typeof m.tiffin !== 'string' || e.source !== win()) return;
      const w = innerWidth;
      if (m.tiffin === 'ask' && current && typeof m.n === 'number') { void answer(current.id, m, e.source as Window); return; }
      if (m.tiffin === 'tone' && typeof m.c === 'string' && /^rgba?\([\d.,\s]+\)$/.test(m.c)) { onTone?.(m.c); return; }
      if (m.tiffin === 'time' && m.d && m.d > 0) timed.current = true;
      if (m.tiffin === 'time' && m.d && m.d > 0 && line.current) {
        line.current.style.transform = `scaleX(${Math.min(1, (m.t ?? 0) / m.d)})`;
        // Play the next one (Profile): a page that played to its end stands a moment, then the next comes on.
        if (autoNext && (m.t ?? 0) >= m.d && at < pages.length - 1 && !next.current) next.current = window.setTimeout(() => { next.current = 0; if (!paused.current && !coveredRef.current) go(at + 1); }, NEXT_AFTER);
      }
      else if (m.tiffin === 'locate') locate();
      // A tap on what the page does not use turns it (owner 12-09): front to back, back to the front playing again.
      // A hand held on the page still holds its story (the bridge). A page with no front and back pauses instead.
      else if (m.tiffin === 'tap' && timed.current) { paused.current = false; tell({ tiffin: 'flip' }); }
      else if (m.tiffin === 'tap') { paused.current = !paused.current; tell({ tiffin: 'pause', on: paused.current }); }
      else if (book && axis === 'y' && m.tiffin === 'drag' && typeof m.dx === 'number') {
        const none = !railRef.current?.can(m.dx < 0 ? 1 : -1);
        setSettle(false); setSide(none ? m.dx * .24 : m.dx);
      } else if (book && axis === 'y' && m.tiffin === 'release' && typeof m.dx === 'number') {
        const st = stepOf('x', m, w);
        setSettle(true); setSide(0);
        if (st && railRef.current?.can(st)) { railRef.current.go(st); setEnter((e) => ({ dir: st, n: (e?.n ?? 0) + 1 })); }
      } else if (m.tiffin === 'drag') {
        const o = offsetOf(axis, m, at, pages.length);
        if (o !== null) { setSettle(false); setDrag(o); }
      } else if (m.tiffin === 'release') {
        const s = stepOf(axis, m, axis === 'y' ? innerHeight : w);
        if (s !== null) go(at + s);
      } else if (m.tiffin === 'key' && typeof m.key === 'string' && keyStep(axis, m.key)) go(at + keyStep(axis, m.key));
    };
    addEventListener('message', on);
    return () => removeEventListener('message', on);
  }, [at, pages, autoNext, axis]);
  useEffect(() => () => { clearTimeout(next.current); next.current = 0; }, [at]);

  useEffect(() => {
    const on = (e: KeyboardEvent): void => {
      if (covered || e.target instanceof HTMLInputElement) return;
      const s = keyStep(axis, e.key);
      if (s) go(at + s);
    };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, [at, pages, covered, axis]);

  const edge = (drag > 0 && at === 0) || (drag < 0 && at === pages.length - 1);
  const w = innerWidth;
  // Mine turns its leaf to a sweep up or down: that sweep, in the sideways measure the turn is drawn from (turn.ts).
  const sweep = book && axis === 'y' ? sweepOf(drag, w, innerHeight) : drag;
  return <div className="pages" data-settle={settle ? '' : undefined} data-book={book ? '' : undefined}
    style={book ? ({ translate: `${side}px`, transition: settle ? 'translate 360ms var(--ease)' : 'none', ...(enter ? { '--from': `${enter.dir * 30}%`, animation: `rail-in-${enter.n % 2 ? 'a' : 'b'} 420ms var(--ease)` } : {}) } as CSSProperties) : undefined}>
    {pages.map((p, i) => {
      if (Math.abs(i - at) > 1) return null;
      const t = book ? turnOf(i, at, sweep, w, edge) : null;
      return <iframe key={p.id} ref={(el) => { frames.current[p.id] = el; }} src={srcOf(p)} title={p.title}
        sandbox="allow-scripts allow-pointer-lock" allow="autoplay; fullscreen" tabIndex={i === at ? 0 : -1} aria-hidden={i !== at}
        onLoad={(e) => { if (p.id === current?.id) onFirst(); else e.currentTarget.contentWindow?.postMessage({ tiffin: 'pause', on: true }, '*'); }}
        style={{ transform: t ? `rotateY(${t.angle}deg)` : `translate${axis.toUpperCase()}(calc(${(i - at) * 100}% + ${drag}px))`, zIndex: t?.z, background: p.color || undefined }} />;
    })}
    {book && <div className="fold" aria-hidden="true" style={{ opacity: edge ? 0 : shadeOf(sweep, w), zIndex: drag > 0 ? 4 : 2 }} />}
    <div className="line" ref={line} />
  </div>;
}
