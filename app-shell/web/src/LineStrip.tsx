import { useEffect, useState, type JSX } from 'react';
import { api, type Line, type LineNode } from './api.js';
import type { Kept } from './asking.js';
import { before, layOf, wayOf } from './lineway.js';

/* The line of a work (docs/SPIN-OFF-LINE.md): asked for, with the change that waits for its maker's word in it, and at rest in Details. The whole of it is Tree.tsx. */

/** The change that waits for its maker's word: not a version yet, and the one they are shown. */
export const HELD = '+';
export const withHeld = (nodes: readonly LineNode[], page: string, held: Kept | null): readonly LineNode[] => {
  const now = held && nodes.find((n) => n.page_id === page && n.current);
  return now ? [...nodes, { ...now, version: null, handle: HELD, at: null, current: false, by: held.app && `app:${held.app}`, changed: held.said ?? 'Only you', words: undefined, picture: held.picture, model: held.model, thinking: held.thinking, made_from: null, col: now.col + 1 } as LineNode] : nodes;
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
