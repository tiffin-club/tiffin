import { useState, type JSX } from 'react';
import { api, type MadeFrom, type PageInfo } from './api.js';
import { faceOf } from './badge.js';
import { Who } from './Beside.js';
import { Chevron } from './CoverGrid.js';

/*
 * What of others stands in Mine, after the person's own: what was made from theirs, each to be brought into its own work, and what
 * they liked, saved or were sent. Each is one row; its name opens all of it as a grid.
 */
export interface OtherRow { key: string; name: string; works: PageInfo[]; /** Lays all of them out. */ go: () => void; onPlay: (p: PageInfo) => void }

export const Others = ({ rows, made, onYours }: { rows: readonly OtherRow[]; made: readonly MadeFrom[]; /** A work of theirs, by its id. */ onYours: (id: string) => void }): JSX.Element | null => {
  const on = rows.filter((r) => r.works.length > 0);
  return on.length ? <div className="oth">{on.map((r) => <section key={r.key} aria-label={r.name}>
    <h3><button className="mon-all tap" type="button" data-row={r.key} aria-label={`${r.name}, ${r.works.length}`} onClick={r.go}>{r.name}<span className="cover-n">{r.works.length}</span><Chevron /></button></h3>
    <div className="oth-row">{r.works.map((p) => { const from = made.find((m) => m.id === p.id), by = p.sent?.name ?? p.maker?.name; return <div className="oth-one" key={p.id}>
      <button className="oth-pic tap" type="button" data-key={p.id} aria-label={by ? `${p.title}, ${by}` : p.title} onClick={() => r.onPlay(p)}><i style={faceOf(p, p.title).look} />{p.sent?.fresh && <i className="cover-new" />}</button>
      <b>{p.title}</b>
      {by && <span className="oth-by"><Who name={by} picture={p.maker?.picture ?? ''} />{by}</span>}
      {from && <BringIn from={from} onYours={onYours} />}
    </div>; })}</div>
  </section>)}</div> : null;
};

/** Asks their AI to bring what another added into their own work: a new version of it, under the same link. Said once while it is open. */
function BringIn({ from, onYours }: { from: MadeFrom; onYours: (id: string) => void }): JSX.Element {
  const [is, setIs] = useState<'no' | 'asking' | 'asked' | 'failed'>(from.asked ? 'asked' : 'no'), into = from.of;
  const ask = (): void => { setIs('asking'); void api.ask(into.id, `Bring what \u201c${from.title}\u201d added into \u201c${into.title}\u201d`, null, null, null, from.id).then((r) => setIs(r.ask ? 'asked' : 'failed'), () => setIs('failed')); };
  // Done: the press plays their own work as it is now.
  if (from.brought) return <button className="oth-in tap" type="button" aria-label={`Brought in ${from.title}, play ${into.title}`} onClick={() => onYours(into.id)}>Brought in</button>;
  return <button className="oth-in tap" type="button" disabled={is === 'asking' || is === 'asked'} aria-label={`${is === 'asked' ? 'Asked to bring in' : 'Bring in'} ${from.title}, ${from.maker}`} onClick={ask}>{is === 'asked' ? 'Asked' : is === 'failed' ? 'Try again' : 'Bring in'}</button>;
}
