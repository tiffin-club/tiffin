import type { JSX } from 'react';
import type { Me } from './api.js';
import { Canopy, Person } from './icons.js';

/** Lounge: the pages people share. Mine: the person's own tiffin. Reading left to right, the shared room, then your own. */
export type Tab = 'lounge' | 'mine' | 'like' | 'favorite';

/** The mark, the two tabs truly in the middle, then the agent (a dot while it has something to say) and the person. */
export function Header({ tab, onTab, onAgent, onPerson, waiting, me }: { tab: Tab; onTab: (t: Tab) => void; onAgent: () => void; onPerson: () => void; waiting: boolean; me: Me | null }): JSX.Element {
  const p = me?.person;
  return <><i className="shade" aria-hidden="true" /><header className="header">
    <button className="mark tap" type="button" aria-label="tiffin" onClick={() => onTab('mine')}><img src="/wordmark.png" alt="" width="46" height="20" /></button>
    <div className="tabs" role="tablist" aria-label="Pages" data-tab={tab}>
      <i className="thumb" aria-hidden="true" />
      <button className="tap" type="button" role="tab" aria-selected={tab === 'lounge'} onClick={() => onTab('lounge')}>Lounge</button>
      <button className="tap" type="button" role="tab" aria-selected={tab === 'mine'} onClick={() => onTab('mine')}>Mine</button>
    </div>
    <div className="end">
      <button className="round tap" type="button" aria-label="Talk to your tiffin agent" onClick={onAgent}><Canopy />{waiting && <i className="dot" aria-hidden="true" />}</button>
      <button className="round tap" type="button" aria-label="You" onClick={onPerson}>{p ? (p.picture ? <img className="face-me" src={p.picture} alt="" referrerPolicy="no-referrer" /> : <span className="face-me" aria-hidden="true">{p.name.slice(0, 1)}</span>) : <Person />}</button>
    </div>
  </header></>;
}
