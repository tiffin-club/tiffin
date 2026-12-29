import type { JSX } from 'react';
import { tintOf } from './initial.js';
import type { Me } from './api.js';
import { Back, Bubble, Menu, Person } from './icons.js';
import { KINDS, type Kind } from '../../src/page/kinds.js';
import { McpLogo } from './Connect.js';
import { WORD } from './opening/name.js';

/** Lounge: every page, its featured one first, and where the app opens. Mine: the person's uploads, saves, what was shared with them, and reads. The pill turns the cube between them (owner 2026-12-20). */
/** 'none': a link's page that does not open is on stage (Shut.tsx), which is neither the Lounge nor Mine, so no tab is lit. */
export type Tab = 'living' | 'lounge' | 'mine' | 'like' | 'favorite' | 'none';

/** The mark, the pill truly in the middle (the Lounge or Mine; a tap turns the cube, nothing else does), then the agents to connect (the curtain, PRODUCT.md "No agent of our own") and the person. */
export function Header({ living = false, fresh = 0, tab, onTab, kind, menu, onMenu, onLeave, onMark, onAgents, onPerson, me, say }: { /** The kind the Lounge is at: its name stands for the mark, with a way back beside it. */ kind?: Kind | null; /** The drawer is out. */ menu: boolean; onMenu: () => void; /** Out of the kind, to all of the Lounge. */ onLeave: () => void; /** What others showed them that they have not seen: Mine carries a mark. */ fresh?: number; /** Living stands before the Lounge (living.ts): hermes.tiffin.club alone. */ living?: boolean; /** What people say of the Lounge's work on stage: how much, whether it is open beside it, and the tap (from 720 px). */ say?: { count: number; on: boolean; onTap: () => void }; tab: Tab; onTab: (t: Tab) => void; /** The mark: what is new, else home, else the Lounge (logo.ts). */ onMark: () => void; onAgents: () => void; onPerson: () => void; me: Me | null }): JSX.Element {
  const p = me?.person;
  return <header className="header">
    <button className="menu tap" type="button" aria-label="Menu" aria-haspopup="dialog" aria-expanded={menu} data-kind={kind ? '' : undefined} onClick={onMenu}><Menu size={22} /></button>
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
      {say && <button className="round say-btn tap" type="button" aria-label="Comments" title="Comments" aria-expanded={say.on} onClick={say.onTap}><Bubble size={22} />{say.count > 0 && <span>{say.count.toLocaleString('en-US')}</span>}</button>}
      <button className="round tap" type="button" aria-label="Connect your agents" data-sound="none" onClick={onAgents}><McpLogo size={20} /></button>
      <button className="round tap" type="button" aria-label="You" onClick={onPerson}>{p ? (p.picture ? <img className="face-me" src={p.picture} alt="" referrerPolicy="no-referrer" /> : <span className="face-me" aria-hidden="true" style={{ background: tintOf(p.name) }}>{p.name.slice(0, 1)}</span>) : <Person />}</button>
    </div>
  </header>;
}
