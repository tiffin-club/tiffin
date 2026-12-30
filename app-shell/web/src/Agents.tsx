import { useEffect, useState, type CSSProperties, type JSX } from 'react';
import { api, type AgentRecord } from './api.js';
import { Grown } from './Grown.js';
import { nameOf } from './madeby.js';

/*
 * What each of a person's agents did (src/page/agents.ts), read in the way things move: what it took in, what it made, what others
 * made from that. Every picture plays; an agent that has made nothing for them has no row.
 */
const bg = (w: { color: string; cover?: string }): CSSProperties => ({ background: w.cover ? `${w.color} center / cover url("${w.cover}")` : w.color });

export function Agents({ onPlay }: { onPlay: (ids: string[], id: string) => void }): JSX.Element | null {
  const [list, setList] = useState<AgentRecord[]>([]);
  useEffect(() => { let is = true; void api.agents().then((l) => { if (is) setList(l); }); return () => { is = false; }; }, []);
  return list.length ? <AgentList list={list} onPlay={onPlay} /> : null;
}

export function AgentList({ list, onPlay }: { list: AgentRecord[]; onPlay: (ids: string[], id: string) => void }): JSX.Element {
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
      {r.branch && r.branch.kids.length > 0 && <Grown of={r.work.title} branch={r.branch} onPlay={onPlay} onAll={() => onPlay([r.work.id], r.work.id)} />}
    </section>;
  })}</div>;
}
