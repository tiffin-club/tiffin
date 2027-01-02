import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type JSX, type PointerEvent as Press } from 'react';
import type { Drawer as Held } from '../../src/page/kinds.js';
import { KINDS, type Kind } from '../../src/page/kinds.js';
import type { PageInfo } from './api.js';
import { letsGo } from './drawer.js';
import { glide, moves, offOf, speedOf, still } from './glide.js';
import { HOUSE } from './house.js';
import { Bell, Chev, Find, GitHub, Lounge, Plus, Settings } from './icons.js';
import type { Which } from './Index.js';
import { SPRINGS } from './motion.js';
import { tintOf } from './initial.js';
import { titleParts } from './titleparts.js';
import { backCloses } from './opener.js';

type Pic = Pick<PageInfo, 'id' | 'title' | 'color' | 'cover' | 'slides'>;
/** A group shows this many, and the rest are asked for. */
const FEW = 3;
const look = (p: Pic): CSSProperties => ({ backgroundColor: p.color, ...(p.cover ? { backgroundImage: `url("${p.cover}")` } : {}) });
/**
 * The drawer, from the left over the Lounge or Mine: what came back to the person, the kinds the Lounge is gone into by, what they
 * played and saved, whose pages stand open, a new work, a way to find one and their settings. It follows the hand to the left and goes on from there; what was looked at stays where it was.
 */
export function Drawer({ open, held, kind, news, played, saved, wide, onKind, onNews, onList, onOpen, onLib, onPerson, onNew, onFind, onSettings, onClose }: {
  open: boolean; held: Held; /** The kind the Lounge is at. */ kind: Kind | null; /** The works something came back to, not looked at yet. */ news: Pic[]; /** Works of others, the last played first. */ played: PageInfo[]; saved: PageInfo[]; /** The top right has tiffin's own places there. */ wide: boolean;
  onKind: (k: Kind | null) => void; onNews: () => void; /** All of what they played, or saved. */ onList: (at: Which) => void; onOpen: (at: Which, id: string) => void; onLib: (l: Held['libs'][number]) => void; onPerson: (page: string) => void; onNew: () => void; onFind: () => void; onSettings: () => void; onClose: () => void;
}): JSX.Element {
  const box = useRef<HTMLElement>(null), veil = useRef<HTMLButtonElement>(null), scroll = useRef<HTMLDivElement>(null), shut = useRef(onClose); shut.current = onClose;
  const hand = useRef<{ id: number; x: number; y: number; on: boolean; d: number; /** Where it was caught, on its way. */ from: number; pts: [number, number][] } | null>(null), moved = useRef(false);
  const [every, setEvery] = useState(false), channels = [...held.libs, ...held.people];
  useEffect(() => { if (!open) setEvery(false); }, [open]);
  useEffect(() => {
    if (!open) return;
    scroll.current!.scrollTop = 0;
    const was = document.activeElement, el = box.current!, key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopImmediatePropagation(); shut.current(); } };
    if (was instanceof HTMLElement && was.matches(':focus-visible')) el.querySelector<HTMLElement>('.drawer-all')!.focus({ preventScroll: true });
    addEventListener('keydown', key, true); const back = backCloses(() => shut.current());
    return () => { removeEventListener('keydown', key, true); back(); if (el.contains(document.activeElement) && was instanceof HTMLElement) was.focus({ preventScroll: true }); };
  }, [open]);
  const first = useRef(true), calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** To its place, or off the left, from where it is and at the speed it has. */
  const goes = (v = speedOf(box.current!), from = moves(box.current!) ? offOf(box.current!)[0] : open ? -box.current!.offsetWidth * 1.02 : 0): void => { const el = box.current!; el.style.translate = ''; if (!calm()) glide(el, 'x', from, open ? 0 : -el.offsetWidth * 1.02, SPRINGS.cube, v, (x) => Math.min(0, x)); };
  useLayoutEffect(() => { if (first.current) { first.current = false; return; } const h = hand.current; hand.current = null; if (h) letLoose(); goes(away.current?.v, away.current?.d ?? (h && (h.on || h.from) ? h.d : undefined)); away.current = null; }, [open]);
  /** Let go on its way out: how far it was and how fast. */
  const away = useRef<{ d: number; v: number } | null>(null);
  const letLoose = (): void => { delete box.current!.dataset.held; delete veil.current!.dataset.held; void box.current!.offsetWidth; veil.current!.style.opacity = ''; };
  const put = (d: number): void => { box.current!.style.translate = `${d}px 0`; veil.current!.style.opacity = String(Math.max(0, 1 + d / box.current!.offsetWidth)); };
  const down = (e: Press): void => {
    moved.current = false; if (!e.isPrimary || e.button) return; const d = Math.min(0, offOf(box.current!)[0]);
    if (d < -1) { still(box.current!); put(d); box.current!.dataset.held = veil.current!.dataset.held = ''; }
    hand.current = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false, d, from: d < -1 ? d : 0, pts: [[e.timeStamp, e.clientX]] };
  };
  const move = (e: Press): void => {
    const h = hand.current; if (!h || h.id !== e.pointerId) return;
    const dx = e.clientX - h.x, dy = e.clientY - h.y;
    if (!h.on) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { hand.current = null; if (h.from) { letLoose(); goes(0, h.from); } return; }
      if (dx > -10 && !(h.from && dx > 10)) return;
      h.on = true; moved.current = true; box.current!.setPointerCapture(h.id); box.current!.dataset.held = veil.current!.dataset.held = '';
    }
    h.pts.push([e.timeStamp, e.clientX]); if (h.pts.length > 6) h.pts.shift();
    h.d = Math.min(0, h.from + dx); put(h.d);
  };
  const up = (e: Press): void => {
    const h = hand.current, el = box.current!; if (!h || h.id !== e.pointerId) return; hand.current = null; if (!h.on) { if (h.from) { letLoose(); goes(0, h.from); } return; }
    const a = h.pts[0]!, b = h.pts.at(-1)!, v = e.timeStamp - b[0] > 100 ? 0 : (b[1] - a[1]) / Math.max(16, b[0] - a[0]) * 1000; letLoose();
    if (e.type === 'pointerup' && letsGo(h.d, el.offsetWidth, h.pts)) { away.current = { d: h.d, v }; shut.current(); } else goes(v, h.d);
  };
  return <>
    <button className="drawer-veil" type="button" tabIndex={-1} aria-hidden="true" data-sound="none" data-on={open ? '' : undefined} ref={veil} onClick={onClose} />
    <aside className="drawer" role="dialog" aria-label="Menu" data-on={open ? '' : undefined} inert={!open} ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClickCapture={(e) => { if (moved.current) { e.preventDefault(); e.stopPropagation(); moved.current = false; } }}>
      <div className="drawer-scroll" ref={scroll}>
        <nav className="drawer-places" aria-label="Places">
          <button className="drawer-place drawer-all" type="button" aria-label="All of the Lounge" aria-current={kind ? undefined : 'true'} onClick={() => onKind(null)}><Lounge /><b>Lounge</b></button>
          {news.length > 0 && <button className="drawer-place" type="button" data-news="" aria-label={`News, ${news.length}`} onClick={onNews}><Bell /><b>News</b><em>{news.slice(0, 3).map((p) => <i key={p.id} style={look(p)} />)}<small>{news.length}</small></em></button>}
        </nav>
        {held.kinds.length > 0 && <div className="drawer-group drawer-kinds">{held.kinds.map(({ id }) => <button key={id} className="drawer-row" type="button" data-kind={id} aria-current={kind === id ? 'true' : undefined} onClick={() => onKind(id)}><b>{KINDS[id]}</b></button>)}</div>}
        {([['played', 'Played', played], ['saved', 'Saved', saved]] as const).map(([at, name, of]) => of.length > 0 && <Fragment key={at}><h3>{name}</h3>
          <div className="drawer-group">{of.slice(0, FEW).map((p) => <button key={p.id} className="drawer-row" type="button" data-page={p.id} onClick={() => onOpen(at, p.id)}><i aria-hidden="true" style={look(p)} /><b>{titleParts(p.title).name}</b></button>)}
            {of.length > FEW && <button className="drawer-row drawer-more" type="button" aria-label={`Show all ${name}`} onClick={() => onList(at)}><Chev /><b>Show all</b></button>}</div></Fragment>)}
        {channels.length > 0 && <><h3>Channels</h3>
          <div className="drawer-group drawer-channels">
            {(every ? channels : channels.slice(0, FEW)).map((c) => ('url' in c ? <button key={c.url} className="drawer-row" type="button" onClick={() => onLib(c)}><GitHub /><b>{c.name}</b></button>
              : <button key={c.page} className="drawer-row" type="button" onClick={() => onPerson(c.page)}>{c.picture ? <img src={c.picture} alt="" referrerPolicy="no-referrer" /> : <span aria-hidden="true" style={{ background: tintOf(c.name) }}>{c.name.slice(0, 1)}</span>}<b>{c.name}</b></button>))}
            {channels.length > FEW && <button className="drawer-row drawer-more" type="button" aria-expanded={every} onClick={() => setEvery((v) => !v)}><Chev /><b>{every ? 'Show less' : 'Show all'}</b></button>}
          </div></>}
        {!wide && <a className="drawer-house" href={HOUSE.github} target="_blank" rel="noopener noreferrer" aria-label="tiffin on GitHub"><GitHub /></a>}
      </div>
      <div className="drawer-foot">
        <button className="drawer-new tap" type="button" data-sound="none" onClick={onNew}><Plus size={20} />New</button>
        <div className="drawer-tools"><button className="drawer-find tap" type="button" aria-label="Search" onClick={onFind}><Find /></button><button className="drawer-set tap" type="button" aria-label="Settings" onClick={onSettings}><Settings /></button></div>
      </div>
    </aside>
  </>;
}
