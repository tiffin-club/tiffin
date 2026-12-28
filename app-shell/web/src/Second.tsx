import type { CSSProperties, JSX } from 'react';
import type { Second } from './asking.js';

/*
 * Another work put with the one that plays (src/ask/second.ts): offered as a row of cards over the field, and once one is pressed it lies
 * in the field with the words (Talk.tsx). Said, their AI has the two.
 */
const look = (s: Second): CSSProperties => ({ background: s.color });
const Front = ({ s }: { s: Second }): JSX.Element => (s.cover ? <img src={s.cover} alt="" draggable={false} /> : <b>{s.title}</b>);

export const Seconds = ({ list, onPick }: { list: readonly Second[]; onPick: (s: Second) => void }): JSX.Element =>
  <div className="seconds" role="group" aria-label="Put with it">{list.map((s) => <button key={s.page} className="second-of tap" type="button" title={s.title} aria-label={`Put “${s.title}” with it`} style={look(s)} onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(s)}><Front s={s} /></button>)}</div>;
