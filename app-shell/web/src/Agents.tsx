import { useEffect, useState, type CSSProperties, type JSX } from 'react';
import { api, type AgentRecord } from './api.js';
import { Grown } from './Grown.js';
import { nameOf } from './madeby.js';

/*
 * What each of a person's agents did (src/page/agents.ts), read in the way things move: what it took in, what it made, what others
 * made from that. Every picture plays; an agent that has made nothing for them has no row.
 */
const bg = (w: { color: string; cover?: string }): CSSProperties => ({ background: w.cover ? `${w.color} center / cover url("${w.cover}")` : w.color });

export function Agents({ onPlay, onLine }: { onPlay: (ids: string[], id: string) => void; onLine: (id: string) => void }): JSX.Element | null {
  const [list, setList] = useState<AgentRecord[]>([]);
  useEffect(() => { let is = true; void api.agents().then((l) => { if (is) setList(l); }); return () => { is = false; }; }, []);
  return list.length ? <AgentList list={list} onPlay={onPlay} onLine={onLine} /> : null;
}

/** Asks their AI to bring what another added into their own work: a new version of it, under the same link. Said once while it is open. */
function BringIn({ into, from, onPlay }: { into: AgentRecord['work']; from: AgentRecord['theirs'][number]; onPlay: (ids: string[], id: string) => void }): JSX.Element {
  const [is, setIs] = useState<'no' | 'asking' | 'asked' | 'failed'>(from.asked ? 'asked' : 'no');
  const ask = (): void => { setIs('asking'); void api.ask(into.id, `Bring what \u201c${from.title}\u201d added into \u201c${into.title}\u201d`, null, null, null, from.id).then((r) => setIs(r.ask ? 'asked' : 'failed'), () => setIs('failed')); };
  // Done: the press plays their own work as it is now.
  if (from.brought) return <button className="ag-in-btn tap" type="button" aria-label={`Brought in ${from.title}, play ${into.title}`} onClick={() => onPlay([into.id], into.id)}><i style={bg(from)} />Brought in</button>;
  return <button className="ag-in-btn tap" type="button" disabled={is === 'asking' || is === 'asked'} aria-label={`${is === 'asked' ? 'Asked to bring in' : 'Bring in'} ${from.title}, ${from.maker}`} onClick={ask}>
    <i style={bg(from)} />{is === 'asked' ? 'Asked' : is === 'failed' ? 'Try again' : 'Bring in'}</button>;
}

export function AgentList({ list, onPlay, onLine }: { list: AgentRecord[]; onPlay: (ids: string[], id: string) => void; onLine: (id: string) => void }): JSX.Element {
  return <div className="ag">{list.map((r) => {
    const from = r.branch?.from, name = nameOf(r.app);
    return <section key={r.app} className="ag-one" aria-label={`${name}, ${r.n} work${r.n === 1 ? '' : 's'}`}>
      <h3><b>{name}</b><span>{r.n}</span></h3>
      {(from || r.libs.length > 0) && <div className="ag-in">
        {from && <button className="ag-from tap" type="button" aria-label={`Play ${from.title}, ${from.maker}`} style={bg(from)} onClick={() => onPlay([from.id], from.id)} />}
        {r.libs.map((l) => <a key={l.url} className="ag-lib" href={l.url} target="_blank" rel="noreferrer">{l.name}</a>)}
      </div>}
      <button className="ag-work tap" type="button" aria-label={`Play ${r.work.title}`} style={bg(r.work)} onClick={() => onPlay([r.work.id], r.work.id)} />
      <b className="ag-title">{r.work.title}</b>
      {r.branch && r.branch.kids.length > 0 && <Grown of={r.work.title} branch={r.branch} onPlay={onPlay} onAll={() => onLine(r.work.id)} />}
      {r.theirs.length > 0 && <div className="ag-bring">{r.theirs.map((t) => <BringIn key={t.id} into={r.work} from={t} onPlay={onPlay} />)}</div>}
      {r.rest.length > 0 && <div className="ag-rest">{r.rest.map((w) => <button key={w.id} className="tap" type="button" aria-label={`Play ${w.title}`} style={bg(w)} onClick={() => onPlay([r.work.id, ...r.rest.map((x) => x.id)], w.id)} />)}</div>}
    </section>;
  })}</div>;
}
