import { useEffect, useState, type JSX } from 'react';
import { api, type Starter } from './api.js';
import { initialOf } from './initial.js';

/*
 * Templates (P1-3, 2026-12-21): the starters tiffin picked (src/page/remix.ts), each one a tap from being the person's own
 * page in Mine, which their agent then changes (update_page). Only these; no other page is copied. The row taken fills
 * while its copy is made and every other row waits, as a change brought back does in Details.
 */
export function Templates({ onRemixed, onSay }: { /** The copy is in Mine: open it. */ onRemixed: (id: string) => void; onSay: (title: string) => void }): JSX.Element {
  const [list, setList] = useState<Starter[] | null>(null);
  const [going, setGoing] = useState<string | null>(null);
  useEffect(() => { void api.starters().then(setList, () => setList([])); }, []);
  if (list && !list.length) return <ul className="conns templates" aria-label="Templates"><li><span className="conn-name">No templates yet<small>Pages tiffin picks to start from show here</small></span></li></ul>;
  const remix = (s: Starter): void => {
    setGoing(s.id);
    void api.remix(s.id).then((r) => { if ('id' in r && r.id) onRemixed(r.id); else { setGoing(null); onSay('That did not go through'); } }, () => { setGoing(null); onSay('That did not go through'); });
  };
  return <ul className="conns templates" aria-busy={list === null || going !== null} aria-label="Templates">
    {(list ?? []).map((s) => <li key={s.id} data-going={going === s.id || undefined}>
      <span className="conn-face" aria-hidden="true">{s.cover ? <img className="trash-swatch" src={s.cover} alt="" /> : <i className="trash-swatch tpl-type" style={{ background: s.color }}>{initialOf(s.title)}</i>}</span>
      <span className="conn-name">{s.title}<small>{s.tiffin}</small></span>
      <button className="tap drop" type="button" disabled={going !== null} aria-label={`Make a spin-off of ${s.title}`} onClick={() => remix(s)}>{going === s.id ? 'Making it' : 'Spin-off'}</button>
    </li>)}
  </ul>;
}
