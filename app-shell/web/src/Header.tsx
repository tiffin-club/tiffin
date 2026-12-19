import type { JSX } from 'react';
import type { Me } from './api.js';
import { Person } from './icons.js';
import { McpLogo } from './Connect.js';

/** Mine: the person's own tiffin. Lounge: the pages people share. Reading left to right, your own, then the shared room. */
export type Tab = 'lounge' | 'mine' | 'like' | 'favorite';

/** The mark, the pill truly in the middle (where on the strip you are, and a tap goes there), then the agents to connect (the curtain, PRODUCT.md "No agent of our own") and the person. */
export function Header({ tab, onTab, onMark, onAgents, onPerson, me }: { tab: Tab; onTab: (t: Tab) => void; /** The mark: what is new, else home, else the Lounge (logo.ts). */ onMark: () => void; onAgents: () => void; onPerson: () => void; me: Me | null }): JSX.Element {
  const p = me?.person;
  return <header className="header">
    <button className="mark tap" type="button" aria-label="tiffin" onClick={onMark}><img src="/wordmark.png" alt="" width="46" height="20" /></button>
    <nav className="tabs" aria-label="Where you are" data-tab={tab}>
      <i className="thumb" aria-hidden="true" />
      <button className="tap" type="button" aria-current={tab === 'mine' ? 'location' : undefined} onClick={() => onTab('mine')}>Mine</button>
      <button className="tap" type="button" aria-current={tab === 'lounge' ? 'location' : undefined} onClick={() => onTab('lounge')}>Lounge</button>
    </nav>
    <div className="end">
      <button className="round tap" type="button" aria-label="Connect your agents" data-sound="none" onClick={onAgents}><McpLogo size={20} /></button>
      <button className="round tap" type="button" aria-label="You" onClick={onPerson}>{p ? (p.picture ? <img className="face-me" src={p.picture} alt="" referrerPolicy="no-referrer" /> : <span className="face-me" aria-hidden="true">{p.name.slice(0, 1)}</span>) : <Person />}</button>
    </div>
  </header>;
}
