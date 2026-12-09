import { useEffect, useRef, useState, type JSX } from 'react';
import type { PageInfo } from './api.js';

/** What a played page's bridge says (src/play/bridge.ts). */
type Said = { tiffin: string; t?: number; d?: number; dx?: number; dy?: number; v?: number; url?: string; key?: string; n?: number; op?: string; body?: unknown };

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
 * The pages of a tiffin, side by side: a sideways drag on a page turns it, like a magazine, and settles on the nearest
 * page. The page on stage and its two neighbours are loaded; the others wait. Only the page on stage is heard, and it
 * is held while something covers it.
 */
export function Pages({ pages, at, onAt, covered, onFirst, flip }: { pages: PageInfo[]; at: number; onAt: (i: number) => void; covered: boolean; onFirst: () => void; flip: number }): JSX.Element {
  const frames = useRef<Record<string, HTMLIFrameElement | null>>({});
  const line = useRef<HTMLDivElement>(null);
  const [dx, setDx] = useState(0);
  const [settle, setSettle] = useState(false);
  const paused = useRef(false);
  const current = pages[at];
  const win = (): Window | null => (current ? frames.current[current.id]?.contentWindow ?? null : null);
  const tell = (m: object): void => { win()?.postMessage(m, '*'); };

  const go = (i: number): void => { setSettle(true); setDx(0); if (i >= 0 && i < pages.length && i !== at) onAt(i); };

  useEffect(() => { if (flip) tell({ tiffin: 'flip' }); }, [flip]);
  // A page comes on stage from its start; the neighbours waiting beside it hold.
  useEffect(() => {
    paused.current = false;
    if (line.current) line.current.style.transform = 'scaleX(0)';
    for (const p of pages) if (p.id !== current?.id) frames.current[p.id]?.contentWindow?.postMessage({ tiffin: 'pause', on: true }, '*');
    tell({ tiffin: 'seek', t: 0 });
  }, [at]);
  // Covered by the curtain or a sheet: the page holds; uncovered, it goes on unless the person paused it. (After the
  // seek above: a page let go on before it is back at its start would be judged stuck and sent to its end.)
  useEffect(() => { tell({ tiffin: 'pause', on: covered || paused.current }); }, [covered, at]);

  useEffect(() => {
    const on = (e: MessageEvent): void => {
      const m = e.data as Said;
      if (!m || typeof m.tiffin !== 'string' || e.source !== win()) return;
      const w = innerWidth;
      if (m.tiffin === 'ask' && current && typeof m.n === 'number') { void answer(current.id, m, e.source as Window); return; }
      if (m.tiffin === 'time' && m.d && m.d > 0 && line.current) line.current.style.transform = `scaleX(${Math.min(1, (m.t ?? 0) / m.d)})`;
      else if (m.tiffin === 'tap') { paused.current = !paused.current; tell({ tiffin: 'pause', on: paused.current }); }
      else if (m.tiffin === 'drag' && typeof m.dx === 'number') {
        // At the first or last page the drag gives a little, then stops.
        const edge = (m.dx > 0 && at === 0) || (m.dx < 0 && at === pages.length - 1);
        setSettle(false); setDx(edge ? m.dx * .24 : m.dx);
      } else if (m.tiffin === 'release' && typeof m.dx === 'number') {
        const v = m.v ?? 0;
        go(m.dx < -w * .2 || v < -.45 ? at + 1 : m.dx > w * .2 || v > .45 ? at - 1 : at);
      } else if (m.tiffin === 'key' && m.key === 'ArrowRight') go(at + 1);
      else if (m.tiffin === 'key' && m.key === 'ArrowLeft') go(at - 1);
    };
    addEventListener('message', on);
    return () => removeEventListener('message', on);
  }, [at, pages]);

  useEffect(() => {
    const on = (e: KeyboardEvent): void => {
      if (covered || e.target instanceof HTMLInputElement) return;
      if (e.key === 'ArrowRight') go(at + 1);
      else if (e.key === 'ArrowLeft') go(at - 1);
    };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, [at, pages, covered]);

  return <div className="pages" data-settle={settle ? '' : undefined}>
    {pages.map((p, i) => Math.abs(i - at) > 1 ? null : <iframe key={p.id} ref={(el) => { frames.current[p.id] = el; }} src={`/play/${p.id}`} title={p.title}
      sandbox="allow-scripts allow-pointer-lock" allow="autoplay; fullscreen" tabIndex={i === at ? 0 : -1} aria-hidden={i !== at}
      onLoad={(e) => { if (p.id === current?.id) onFirst(); else e.currentTarget.contentWindow?.postMessage({ tiffin: 'pause', on: true }, '*'); }}
      style={{ transform: `translateX(calc(${(i - at) * 100}% + ${dx}px))`, background: p.color }} />)}
    <div className="line" ref={line} />
  </div>;
}
