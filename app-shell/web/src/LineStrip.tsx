import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type JSX, type Ref } from 'react';
import { api, type Line, type LineNode } from './api.js';
import { isQuiet, short, type Ask, type Kept } from './asking.js';
import { Face } from './AskTalk.js';
import { copySoon } from './copy-soon.js';
import { Check, Copy, Keep } from './icons.js';
import { before, goes, growsOf, layOf, stands, stripOf, wayOf } from './lineway.js';
import { nameOf } from './madeby.js';

/*
 * The line of the work on stage (docs/SPIN-OFF-LINE.md), under it as it stands back: a card for every version of it, for the work it was made
 * from and for each made from either, along the way each came. A press on a card plays that one where the work is, and under the cards is said
 * what came with it; what is typed next is said over it. What an AI is making now has its place in the line already. No window of its own.
 */

/** The change that waits for its maker's word: not a version yet, and the one they are shown. */
export const HELD = '+';
export const withHeld = (nodes: readonly LineNode[], page: string, held: Kept | null): readonly LineNode[] => {
  const now = held && nodes.find((n) => n.page_id === page && n.current);
  return now ? [...nodes, { ...now, version: null, handle: HELD, at: null, current: false, by: held.app && `app:${held.app}`, changed: held.said ?? 'Not kept yet', words: undefined, picture: undefined, made_from: null, col: now.col + 1 } as LineNode] : nodes;
};

/** The line of a page, asked for while it is wanted, and again as `news` changes; the one it stands in stays as they go along it. */
export function useLine(page: string | null, key: string | null, news: string): Line | null {
  const [had, setHad] = useState<{ of: string; line: Line } | null>(null);
  useEffect(() => {
    if (!page) return;
    let is = true;
    void api.line(page, key).then((l) => { if (is && l) setHad({ of: page, line: l }); });
    return () => { is = false; };
  }, [page, key, news]);
  return had && page && (had.of === page || had.line.nodes.some((n) => n.page_id === page)) ? had.line : null;
}

const byOf = (n: LineNode): string | null => n.maker ?? (n.by === 'person' ? 'You' : n.by === 'tiffin' ? 'tiffin' : n.by ? nameOf(n.by.replace(/^app:/, '')) : null);
const dayOf = (at: number | null): string => (at ? new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '');
const saysOf = (n: LineNode): string => n.words ?? n.changed ?? (n.gone ? 'Kept no longer' : stands(n) === 'Original' || n.made_from ? stands(n) : `Version ${stands(n)}`);

export interface LineHand { /** One step along it, or back. */ go: (step: 1 | -1) => void }

export function LineStrip({ line, at, asks, own, hand, onStep, onRestore, onKept }: {
  line: { nodes: readonly LineNode[] }; /** The step on stage. */ at: string; /** What waits, or is being made, of the work on stage. */ asks: readonly Ask[]; /** Its maker's: a version is the page's next, no page of its own. */ own: boolean; hand?: Ref<LineHand>;
  onStep: (n: LineNode, step: 1 | -1) => void; /** Makes an earlier version the page again. */ onRestore: (n: LineNode) => void; /** Kept past the clock, or not. */ onKept: (n: LineNode, on: boolean) => void;
}): JSX.Element {
  const { nodes } = line, now = nodes.find((n) => n.handle === at) ?? nodes[0]!, map = useRef<HTMLDivElement>(null);
  const next = growsOf(nodes, now, asks.length, own), lay = stripOf([...nodes, ...next]);
  const [copied, setCopied] = useState(''); useEffect(() => setCopied(''), [at]);
  const step = (n: LineNode | undefined, focus = false): void => {
    if (!n || n.gone || n.handle === now.handle) return;
    onStep(n, n.col > now.col || (n.col === now.col && n.row > now.row) ? 1 : -1);
    if (focus) map.current?.querySelector<HTMLElement>(`[data-at="${n.handle}"]`)?.focus({ preventScroll: true });
  };
  useImperativeHandle(hand, () => ({ go: (by) => step(goes(nodes, now, by > 0 ? 'ArrowRight' : 'ArrowLeft')) }));
  // The one on stage is in sight, in the middle where there is more to either side, and so is a place just made for what was said; at once as it opens.
  const had = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = map.current; if (!el) return;
    const to = had.current !== null && next.length > had.current ? next.at(-1)! : now, calm = had.current === null || matchMedia('(prefers-reduced-motion: reduce)').matches; had.current = next.length;
    el.scrollTo({ left: lay.x(to.col) + lay.w / 2 - el.clientWidth / 2, top: lay.y(to.row) + lay.h / 2 - el.clientHeight / 2, behavior: calm ? 'instant' : 'smooth' });
  }, [now.handle, nodes.length, next.length]);
  const way = new Set<string>();
  for (let n: LineNode | undefined = now; n && !way.has(n.handle); n = before(nodes, n)) way.add(n.handle);
  const mine = now.version !== null && !now.maker && !now.gone, who = byOf(now);
  return <section className="vers" aria-label="Versions">
    <div ref={map} className="vers-map" role="radiogroup" aria-label="Every version, and what was made from it" onKeyDown={(e) => { if (!e.key.startsWith('Arrow') || e.metaKey || e.ctrlKey || e.altKey) return; e.stopPropagation(); e.preventDefault(); step(goes(nodes, now, e.key), true); }}>
      <div className="vers-in" style={{ width: lay.wide, height: lay.deep }}>
        <svg aria-hidden="true">
          {[...nodes].sort((a, b) => Number(way.has(a.handle)) - Number(way.has(b.handle))).map((n) => { const p = before(nodes, n); return p && <path key={n.handle} data-way={way.has(n.handle) || undefined} d={wayOf(lay, p, n)} />; })}
          {next.map((n, i) => <path key={i} data-next="" d={wayOf(lay, own ? { col: n.col - 1, row: n.row } : now, n)} />)}
        </svg>
        {nodes.map((n) => <button key={n.handle} data-at={n.handle} className="vers-card" type="button" role="radio" aria-checked={n === now} tabIndex={n === now ? 0 : -1} disabled={n.gone} data-held={n.handle === HELD || undefined}
          aria-label={`${n.title}, ${n.maker ? `by ${n.maker}` : n.handle === HELD ? 'not kept yet' : stands(n)}${n.words || n.changed ? `: ${n.words ?? n.changed}` : ''}`} onClick={() => step(n)}
          style={{ width: lay.w, height: lay.h, transform: `translate(${lay.x(n.col)}px, ${lay.y(n.row)}px)` }}>
          {n.picture ? <img src={n.picture} alt="" draggable={false} loading="lazy" /> : <b>{n.version ?? n.title.trim().charAt(0).toUpperCase()}</b>}</button>)}
        {next.map((n, i) => { const a = asks[i]!, app = a.app ?? a.for ?? a.told?.app; return <span key={a.id} className="vers-next" data-on={a.state === 'taken' && !isQuiet(a) ? '' : undefined} role="img" aria-label={`${short(a.words)}: ${a.state === 'taken' && app ? `${nameOf(app)} is on it` : 'waiting'}`} style={{ width: lay.w, height: lay.h, transform: `translate(${lay.x(n.col)}px, ${lay.y(n.row)}px)` }}>{app && <Face app={app} />}</span>; })}
      </div>
    </div>
    <div className="vers-says" aria-live="polite"><p><b>{saysOf(now)}</b>{now.words && now.changed && <span>{now.changed}</span>}</p>
      <div><small>{[who, dayOf(now.at)].filter(Boolean).join(' · ')}</small>
        {mine && <button className="tap" type="button" data-done={copied === now.handle || undefined} aria-label={copied === now.handle ? 'Copied' : 'Copy this version for an agent'} title="Copy for an agent" onClick={() => { const h = now.handle; void copySoon(Promise.resolve(`tiffin ${h}`)).then((ok) => { if (ok) setCopied(h); }); }}>{copied === now.handle ? <Check /> : <Copy />}</button>}
        {mine && !now.current && <button className="tap" type="button" aria-pressed={Boolean(now.kept)} aria-label="Keep this version" title="Keep this version" onClick={() => onKept(now, !now.kept)}><Keep on={Boolean(now.kept)} /></button>}
        {mine && !now.current && <button className="vers-back tap" type="button" onClick={() => onRestore(now)}><span>Bring back</span></button>}
      </div>
    </div>
  </section>;
}

/** The line at rest, in Details: only seen, and the whole of it a button that opens it under the work. */
export function LineRow({ line, onOpen }: { line: Line; onOpen: () => void }): JSX.Element {
  const lay = layOf(line.nodes, 248, 136, { say: 8, least: 24, gap: 12 });
  return <button className="ln-row tap" type="button" aria-label={`The line of this work, ${line.nodes.length} steps`} onClick={onOpen}>
    <span className="ln-in" style={{ width: lay.wide, height: Math.min(lay.deep, 240) }}>
      <svg aria-hidden="true">{line.nodes.map((n) => { const from = before(line.nodes, n); return from && <path key={n.handle} d={wayOf(lay, from, n)} />; })}</svg>
      {line.nodes.map((n) => <span key={n.handle} className="ln-node" data-now={n.handle === line.at || undefined} data-gone={n.gone} style={{ width: lay.w, height: lay.h, transform: `translate(${lay.x(n.col)}px, ${lay.y(n.row)}px)` }}>{n.picture && <img src={n.picture} alt="" loading="lazy" />}</span>)}
    </span>
  </button>;
}
