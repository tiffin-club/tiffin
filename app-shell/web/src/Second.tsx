import { useLayoutEffect, useRef, type CSSProperties, type JSX } from 'react';
import type { Second } from './asking.js';

/*
 * Another work put with the one that plays (src/ask/second.ts): offered as a row of cards over the line, and once one is pressed it lies
 * on the corner of the work, as one photo on another. Said, it goes into the work, and their AI has the two. A press on it takes it off.
 */
const look = (s: Second): CSSProperties => ({ background: s.color });
const Front = ({ s }: { s: Second }): JSX.Element => (s.cover ? <img src={s.cover} alt="" draggable={false} /> : <b>{s.title}</b>);

export const Seconds = ({ list, onPick }: { list: readonly Second[]; onPick: (s: Second, from: DOMRect) => void }): JSX.Element =>
  <div className="saying-more seconds" role="group" aria-label="Put with it">{list.map((s) => <button key={s.page} className="second-of tap" type="button" title={s.title} aria-label={`Put “${s.title}” with it`} style={look(s)} onMouseDown={(e) => e.preventDefault()} onClick={(e) => onPick(s, e.currentTarget.getBoundingClientRect())}><Front s={s} /></button>)}</div>;

/** On the corner of the work; it comes from where it was pressed, and `goes` into the work. */
export function OnIt({ s, from, goes, onOff }: { s: Second; from: DOMRect | null; goes: boolean; onOff: () => void }): JSX.Element {
  const card = useRef<HTMLButtonElement>(null);
  /** How far its middle is from the middle of that, and how much smaller that is. */
  const way = (to: DOMRect, x: string, y: string, k?: string): void => {
    const el = card.current!, at = el.getBoundingClientRect(), px = (n: number): string => n.toFixed(1) + 'px';
    el.style.setProperty(x, px(to.left + to.width / 2 - at.left - at.width / 2)); el.style.setProperty(y, px(to.top + to.height / 2 - at.top - at.height / 2)); if (k) el.style.setProperty(k, String(to.width / at.width));
  };
  useLayoutEffect(() => { if (!from) return; way(from, '--dx', '--dy', '--k'); card.current!.dataset.lands = ''; }, []);
  useLayoutEffect(() => { const stage = document.querySelector('.scene > .stage'); if (goes && stage) way(stage.getBoundingClientRect(), '--ix', '--iy'); }, [goes]);
  return <button ref={card} className="second tap" type="button" title={s.title} aria-label={`Take “${s.title}” off`} data-goes={goes ? '' : undefined} style={look(s)} onMouseDown={(e) => e.preventDefault()} onClick={onOff}><Front s={s} /></button>;
}
