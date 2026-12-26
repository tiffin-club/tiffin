import { useEffect, type CSSProperties, type JSX } from 'react';
import { api, type Line, type PageInfo, type Pile as Piled } from './api.js';

/*
 * A work of the Lounge with others in its line stands on them (docs/SPIN-OFF-LINE.md): their pictures come out from under it, and
 * a press spreads the line (LineView.tsx). The line is asked for before the press, so nothing is waited for at it.
 */
const KEPT_MS = 60_000, asked = new Map<string, { at: number; line: Promise<Line | null> }>();
/** Asked for now, whatever was had: a line opened from Mine is the person's own, and may just have grown. */
export function lineNow(id: string): Promise<Line | null> { asked.delete(id); return lineSoon(id); }
export function lineSoon(id: string, now = Date.now()): Promise<Line | null> {
  const had = asked.get(id);
  if (had && now - had.at < KEPT_MS) return had.line;
  const line = api.line(id);
  asked.set(id, { at: now, line });
  // One that did not come is asked for again at the next press.
  void line.then((l) => { if (!l) asked.delete(id); });
  return line;
}

/** Spreads the line of a work out of where its pile stands. */
export type Spread = (page: PageInfo, from: DOMRect) => void;

/** The others, the nearest first, each a picture or its colour. */
export const under = (pile: Piled): JSX.Element[] => pile.of.map((o, i) => <i key={i} style={{ '--k': i + 1, background: o.cover ? `${o.color} center / cover url("${o.cover}")` : o.color } as CSSProperties} />).reverse();

export function Pile({ page, pile, near, still, className, mine, onSpread }: { page: PageInfo; pile: Piled; /** The person's own work: its versions, asked for at the press. */ mine?: boolean; /** In sight, or next to it. */ near: boolean; /** Something lies over it: no key reaches it. */ still?: boolean; className: string; onSpread: Spread }): JSX.Element {
  useEffect(() => { if (near) void lineSoon(page.id); }, [near, page.id]);
  return <button className={`${className} tap`} type="button" tabIndex={still ? -1 : undefined} aria-haspopup="dialog" aria-label={mine ? 'Versions' : `${page.title} and ${pile.n} more of its line`} title={mine ? 'Versions' : 'Spin-offs'}
    onClick={(e) => onSpread(page, e.currentTarget.getBoundingClientRect())}>{under(pile)}</button>;
}
