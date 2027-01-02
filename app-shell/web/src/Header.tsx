import type { JSX } from 'react';
import { tintOf } from './initial.js';
import type { Me } from './api.js';
import { Back, GitHub, Menu, Person } from './icons.js';
import { KINDS, type Kind } from '../../src/page/kinds.js';
import { HOUSE } from './house.js';
import { WORD } from './opening/name.js';

/** Lounge: every page, its featured one first, and where the app opens. Mine: the person's uploads, saves, what was shared with them, and reads. The pill turns the cube between them (owner 2026-12-20). */
/** 'none': a link's page that does not open is on stage (Shut.tsx), which is neither the Lounge nor Mine, so no tab is lit. */
export type Tab = 'living' | 'lounge' | 'mine' | 'like' | 'favorite' | 'none';

/** The mark, the pill truly in the middle (the Lounge or Mine; a tap turns the cube, nothing else does), then the person, and at a desk where tiffin itself is made. An agent is connected by New in the drawer (Drawer.tsx). */
export function Header({ living = false, fresh = 0, tab, onTab, kind, news = false, menu, onMenu, onLeave, onMark, onPerson, me }: { /** The kind the Lounge is at: its name stands for the mark, with a way back beside it. */ kind?: Kind | null; /** News waits in the drawer. */ news?: boolean; /** The drawer is out. */ menu: boolean; onMenu: () => void; /** Out of the kind, to all of the Lounge. */ onLeave: () => void; /** What others showed them that they have not seen: Mine carries a mark. */ fresh?: number; /** Living stands before the Lounge (living.ts): hermes.tiffin.club alone. */ living?: boolean; tab: Tab; onTab: (t: Tab) => void; /** The mark: what is new, else home, else the Lounge (logo.ts). */ onMark: () => void; onPerson: () => void; me: Me | null }): JSX.Element {
  const p = me?.person;
  return <header className="header">
    <button className="menu tap" type="button" aria-label={news ? 'Menu, with news' : 'Menu'} aria-haspopup="dialog" aria-expanded={menu} data-news={news ? '' : undefined} data-kind={kind ? '' : undefined} onClick={onMenu}><Menu size={22} /></button>
    {kind ? <><button className="kind-back tap" type="button" aria-label="Back" onClick={onLeave}><Back /></button>
      <button className="kind-name tap" type="button" aria-label={`${KINDS[kind]}, others`} aria-haspopup="dialog" aria-expanded={menu} onClick={onMenu}>{KINDS[kind]}<Menu size={20} /></button></>
      : <button className="mark tap" type="button" aria-label="tiffin" onClick={onMark}><img src={WORD} alt="" width="46" height="20" /></button>}
    <nav className="tabs" aria-label="Where you are" data-tab={tab} data-living={living ? '' : undefined}>
      <i className="thumb" aria-hidden="true" />
      {living && <button className="tap" type="button" aria-current={tab === 'living' ? 'location' : undefined} onClick={() => onTab('living')}>Living</button>}
      <button className="tap" type="button" aria-current={tab === 'lounge' ? 'location' : undefined} onClick={() => onTab('lounge')}>Lounge</button>
      <button className="tap" type="button" aria-current={tab === 'mine' ? 'location' : undefined} aria-label={fresh ? `Mine, ${fresh} new` : undefined} data-fresh={fresh ? '' : undefined} onClick={() => onTab('mine')}>Mine</button>
    </nav>
    <div className="end">
      <a className="round house tap" href={HOUSE.github} target="_blank" rel="noopener noreferrer" aria-label="tiffin on GitHub"><GitHub /></a>
      <button className="round tap" type="button" aria-label="You" onClick={onPerson}>{p ? (p.picture ? <img className="face-me" src={p.picture} alt="" referrerPolicy="no-referrer" /> : <span className="face-me" aria-hidden="true" style={{ background: tintOf(p.name) }}>{p.name.slice(0, 1)}</span>) : <Person />}</button>
    </div>
  </header>;
}
