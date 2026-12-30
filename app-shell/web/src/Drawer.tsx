import { createContext, Fragment, useContext, useEffect, useRef, useState, type JSX, type PointerEvent as Press } from 'react';
import type { Drawer as Held } from '../../src/page/kinds.js';
import { KINDS, type Kind } from '../../src/page/kinds.js';
import type { PageInfo } from './api.js';
import { cardLook } from './badge.js';
import { ROW } from './begins.js';
import { DeckFace } from './Deck.js';
import { afterFirst } from './ahead.js';
import { letsGo } from './drawer.js';
import { HOUSE } from './house.js';
import { Find, GitHub, Plus, Settings } from './icons.js';
import type { Which } from './Index.js';
import { tintOf } from './initial.js';
import { WORD } from './opening/name.js';
import { backCloses } from './opener.js';

type Pic = Pick<PageInfo, 'id' | 'title' | 'color' | 'cover' | 'slides'>;
/** Whether its pictures are asked for yet. */
const Pictured = createContext(false);
const Face = ({ p }: { p: Pic }): JSX.Element => { const on = useContext(Pictured); return <i style={cardLook(p, on)}>{on && p.slides && <DeckFace p={p} s={p.slides} />}</i>; };
const Fan = ({ of }: { of: Pic[] }): JSX.Element => <span className="drawer-fan" data-n={of.length}>{of.map((p) => <Face key={p.id} p={p} />)}</span>;

/**
 * The drawer, from the left over the Lounge or Mine: what came back to the person, the kinds the Lounge is gone into by, what they
 * played and saved, whose pages stand open, a new work, a way to find one and their settings. It follows the hand to the left and goes on from there; what was looked at stays where it was.
 */
export function Drawer({ open, held, kind, news, played, saved, wide, onKind, onNews, onList, onOpen, onLib, onPerson, onNew, onFind, onSettings, onClose }: {
  open: boolean; held: Held; /** The kind the Lounge is at. */ kind: Kind | null; /** The works something came back to, not looked at yet. */ news: Pic[]; /** Works of others, the last played first. */ played: PageInfo[]; saved: PageInfo[]; /** The top right has tiffin's own places there. */ wide: boolean;
  onKind: (k: Kind | null) => void; onNews: () => void; /** All of what they played, or saved. */ onList: (at: Which) => void; onOpen: (at: Which, id: string) => void; onLib: (l: Held['libs'][number]) => void; onPerson: (page: string) => void; onNew: () => void; onFind: () => void; onSettings: () => void; onClose: () => void;
}): JSX.Element {
  const box = useRef<HTMLElement>(null), veil = useRef<HTMLButtonElement>(null), scroll = useRef<HTMLDivElement>(null), shut = useRef(onClose); shut.current = onClose;
  const hand = useRef<{ id: number; x: number; y: number; on: boolean; d: number; pts: [number, number][] } | null>(null), moved = useRef(false);
  const [pictured, setPictured] = useState(false);
  useEffect(() => { if (pictured) return; if (open) { setPictured(true); return; } return afterFirst(() => setPictured(true), () => document.querySelector('.card-live[data-drawn]:not(.card-hole)') !== null); }, [open, pictured]);
  useEffect(() => {
    if (!open) return;
    scroll.current!.scrollTop = 0;
    const was = document.activeElement, el = box.current!, key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopImmediatePropagation(); shut.current(); } };
    if (was instanceof HTMLElement && was.matches(':focus-visible')) el.querySelector<HTMLElement>('.drawer-all')!.focus({ preventScroll: true });
    addEventListener('keydown', key, true); const back = backCloses(() => shut.current());
    return () => { removeEventListener('keydown', key, true); back(); if (el.contains(document.activeElement) && was instanceof HTMLElement) was.focus({ preventScroll: true }); };
  }, [open]);
  const down = (e: Press): void => { moved.current = false; if (e.isPrimary && !e.button) hand.current = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false, d: 0, pts: [[e.timeStamp, e.clientX]] }; };
  const move = (e: Press): void => {
    const h = hand.current; if (!h || h.id !== e.pointerId) return;
    const dx = e.clientX - h.x, dy = e.clientY - h.y;
    if (!h.on) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { hand.current = null; return; }
      if (dx > -10) return;
      h.on = true; moved.current = true; box.current!.setPointerCapture(h.id); box.current!.dataset.held = veil.current!.dataset.held = '';
    }
    h.pts.push([e.timeStamp, e.clientX]); if (h.pts.length > 6) h.pts.shift();
    h.d = Math.min(0, dx); box.current!.style.transform = `translateX(${h.d}px)`; veil.current!.style.opacity = String(Math.max(0, 1 + h.d / box.current!.offsetWidth));
  };
  const up = (e: Press): void => {
    const h = hand.current, el = box.current!; if (!h || h.id !== e.pointerId) return; hand.current = null; if (!h.on) return;
    delete el.dataset.held; delete veil.current!.dataset.held; void el.offsetWidth; el.style.transform = veil.current!.style.opacity = '';
    if (e.type === 'pointerup' && letsGo(h.d, el.offsetWidth, h.pts)) shut.current();
  };
  return <Pictured.Provider value={pictured}>
    <button className="drawer-veil" type="button" tabIndex={-1} aria-hidden="true" data-sound="none" data-on={open ? '' : undefined} ref={veil} onClick={onClose} />
    <aside className="drawer" role="dialog" aria-label="Menu" data-on={open ? '' : undefined} inert={!open} ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClickCapture={(e) => { if (moved.current) { e.preventDefault(); e.stopPropagation(); moved.current = false; } }}>
      <div className="drawer-scroll" ref={scroll}>
        <button className="drawer-all" type="button" aria-label="All of the Lounge" aria-current={kind ? undefined : 'true'} onClick={() => onKind(null)}><img src={WORD} alt="" width="65" height="28" /></button>
        <div className="drawer-kinds">{news.length > 0 && <button type="button" data-news="" aria-label={`News, ${news.length}`} onClick={onNews}>
          <Fan of={news.slice(0, 3)} /><b>News</b>
        </button>}{held.kinds.map(({ id, of }, i) => <button key={id} type="button" data-kind={id} aria-current={kind === id ? 'true' : undefined} style={{ animationDelay: `${80 + i * 40}ms` }} onClick={() => onKind(id)}>
          <Fan of={of} /><b>{KINDS[id]}</b>
        </button>)}</div>
        {([['played', 'Played', played.slice(0, ROW)], ['saved', 'Saved', saved]] as const).map(([at, name, of]) => of.length > 0 && <Fragment key={at}><h4><button type="button" onClick={() => onList(at)}>{name}</button></h4>
          <div className="drawer-saved">{of.map((p) => <button key={p.id} type="button" data-page={p.id} aria-label={p.title} onClick={() => onOpen(at, p.id)}><Face p={p} /></button>)}</div></Fragment>)}
        {held.libs.length + held.people.length > 0 && <><h4>Channels</h4>
          <div className="drawer-channels">
            {held.libs.map((l) => <button key={l.url} type="button" onClick={() => onLib(l)}><GitHub /><b>{l.name}</b></button>)}
            {held.people.map((p) => <button key={p.page} type="button" onClick={() => onPerson(p.page)}>{p.picture ? <img src={p.picture} alt="" referrerPolicy="no-referrer" /> : <span aria-hidden="true" style={{ background: tintOf(p.name) }}>{p.name.slice(0, 1)}</span>}<b>{p.name}</b></button>)}
          </div></>}
        {!wide && <a className="drawer-house" href={HOUSE.github} target="_blank" rel="noopener noreferrer" aria-label="tiffin on GitHub"><GitHub /></a>}
      </div>
      <div className="drawer-foot">
        <button className="drawer-new tap" type="button" data-sound="none" onClick={onNew}><Plus size={20} />New</button>
        <div className="drawer-tools"><button className="drawer-find tap" type="button" aria-label="Search" onClick={onFind}><Find /></button><button className="drawer-set tap" type="button" aria-label="Settings" onClick={onSettings}><Settings /></button></div>
      </div>
    </aside>
  </Pictured.Provider>;
}
