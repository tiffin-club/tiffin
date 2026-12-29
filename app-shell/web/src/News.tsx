import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type JSX } from 'react';
import { createPortal } from 'react-dom';
import { Ai, Who } from './Beside.js';
import { cloth, lightOf, rub, screenNow, type Hung, type Light } from './cloth.js';
import { HEM, LIFT, reach, shows } from './cloth-shape.js';
import { Back, LeadPlay } from './icons.js';
import type { NewsItem } from './news.js';
import { backCloses } from './opener.js';

/*
 * What came back comes on the cloth (cloth.ts). It opens only a little and lets its light in; the light stays while there is something
 * behind it, and the light is what is pressed. Opened, the work that came back stands largest, and what else came lies under it.
 */
const bg = (x: NewsItem): CSSProperties => ({ background: x.cover ? `${x.color} center 30% / cover url("${x.cover}")` : x.color });
const writing = (): boolean => Boolean(document.activeElement?.matches('input, textarea, [contenteditable]'));
const mouse = (): boolean => matchMedia('(hover: hover) and (pointer: fine)').matches;

export function News({ list, calls, quiet, over, to, onLooked }: { list: NewsItem[]; /** One more each time it is asked for from the drawer. */ calls: number; /** A work fills the screen, or something is being said: only the light comes. */ quiet: boolean; /** A work fills the screen: it is pressed before the light is. */ over: boolean; /** The AI the next words go to. */ to?: string | undefined; onLooked: (works: string[]) => void }): JSX.Element | null {
  const [is, setIs] = useState<'peek' | 'lit' | null>(null), [open, setOpen] = useState(false);
  const hem = useRef<HTMLButtonElement>(null), now = useRef({ quiet, over, onLooked }); now.current = { quiet, over, onLooked };
  const x = list[0], key = x ? `${x.work} ${x.say} ${x.said}` : '', c = cloth();
  const light = useRef<Light | null>(null);
  /** The press reaches as far as the cloth, and never less than a thumb, or a mouse, needs. */
  const lays = (h: number): void => { const b = hem.current; if (!b) return; b.style.height = `${Math.max(reach(now.current.over, mouse() && screenNow() === 'side', c.safe), h)}px`; b.style.setProperty('--no', String(shows(h))); };
  useEffect(() => {
    if (!x) { c.leave(); light.current = null; setOpen(false); return; }
    if (open) return;
    let live = true;
    void lightOf(x.cover, x.color).then((l) => { if (!live) return; const u: Light = { ...l, on: setIs, lay: lays, held: () => Boolean(hem.current?.matches(':focus-visible') || (mouse() && hem.current?.matches(':hover'))) }; light.current = u; c.bring(u, now.current.quiet || writing()); });
    return () => { live = false; };
  }, [key, open]);
  useEffect(() => () => c.leave(1), []);
  useLayoutEffect(() => { if (is) lays(c.h); }, [is, over]);
  // Something is said, or a work fills the screen, while it hangs there: it is drawn back to its light.
  useEffect(() => { if (quiet && is === 'peek') c.lits(); }, [quiet, is]);

  /** Pulled down by its hem it opens; pushed up, only its light stays. */
  const pull = useRef<{ y: number; h: number; d: number; on: boolean } | null>(null), pulled = useRef(false);
  const opens = (): void => { if (!open && x) setOpen(true); };
  useEffect(() => { if (calls) opens(); }, [calls]);
  const press = (e: React.MouseEvent): void => {
    if (pulled.current) return;
    // The app's own buttons reach into the thumb's width of the edge: pressed there, they are what is meant.
    const b = hem.current, under = is === 'lit' && e.detail > 0 && document.elementsFromPoint(e.clientX, e.clientY).filter((q) => !b?.contains(q)).map((q) => q.closest<HTMLElement>('button, a, [role="button"], input')).find(Boolean);
    if (under) { under.focus({ preventScroll: true }); under.click(); } else opens();
  };
  const lets = (up: boolean): void => { const g = pull.current; pull.current = null; if (!g?.on) return; pulled.current = true; setTimeout(() => { pulled.current = false; }, 60); if (up && g.d > 36) opens(); else c.lits(240); };
  if (!x) return null;
  return <>
    <span className="nw-say" role="status">{is || open ? `${x.say}, ${x.title}` : ''}</span>
    {is && !open && createPortal(<button className="nw-hem" ref={hem} type="button" data-is={is} translate="no" aria-label={`${x.say}, ${x.title}. Open`} onClick={press}
      onPointerDown={(e) => { if (e.isPrimary && !e.button) { pull.current = { y: e.clientY, h: c.h, d: 0, on: false }; e.currentTarget.setPointerCapture(e.pointerId); } }}
      onPointerMove={(e) => { const g = pull.current; if (!g) return; const d = e.clientY - g.y; if (!g.on) { if (Math.abs(d) < 6) return; g.on = true; } g.d = d; c.tug(Math.max(0, d > 0 ? g.h + rub(d, 220) : g.h + d)); }}
      onPointerUp={() => lets(true)} onPointerCancel={() => lets(false)}>
      <span className="nw-pics">{list.slice(0, 3).map((q, j) => <i key={q.work} style={{ '--j': j, zIndex: 3 - j, ...bg(q) } as CSSProperties} />)}</span><span className="nw-words"><b>{x.say}</b><em>{x.title}</em></span>
    </button>, document.body)}
    {open && <Opened list={list} to={to} light={light.current} onClose={(works) => { setOpen(false); now.current.onLooked(works); }} />}
  </>;
}

function Opened({ list, to, light, onClose }: { list: NewsItem[]; to?: string | undefined; light: Light | null; onClose: (works: string[]) => void }): JSX.Element {
  // What comes while it is read waits for the next time.
  const [all] = useState(list), x = all[0]!, box = useRef<HTMLDivElement>(null), gone = useRef(false), hung = useRef<Hung | null>(null), close = useRef(() => {}); close.current = () => onClose(all.map((q) => q.work));
  const c = cloth(), still = (on: boolean): void => { document.querySelector('.app')?.toggleAttribute('inert', on); };
  /** Up. What was looked at is no longer behind it; the one gone to says so of itself on the stage. */
  const up = (then?: { x: NewsItem; change: boolean }, ms = LIFT): void => {
    if (gone.current) return; gone.current = true; still(false);
    for (const q of all) if (q !== then?.x) q.seen();
    if (hung.current) c.drop(hung.current, ms, () => close.current()); then?.x.go(then.change);
  };
  useLayoutEffect(() => {
    const was = document.activeElement as HTMLElement | null, lays = (): number => Math.min(box.current?.offsetHeight ?? 0, innerHeight - 72);
    const u: Hung = { kind: 'news', height: lays, away: (why) => { if (why === 'taken') { gone.current = true; still(false); for (const q of all) q.seen(); close.current(); } else up(undefined, 320); } };
    hung.current = u; still(true); c.take(u, () => box.current?.querySelector<HTMLElement>('.nw-pic')?.focus({ preventScroll: true }), light, HEM.open);
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); up(); } };
    addEventListener('keydown', key, true); const back = backCloses(() => up());
    return () => { removeEventListener('keydown', key, true); back(); if (!gone.current) { still(false); c.drop(u, 1); } if (was?.isConnected && !was.matches('.nw-hem')) was.focus({ preventScroll: true }); };
  }, []);
  const asks = x.kind === 'asks';
  return createPortal(<>
    <button className="cloth-veil" type="button" aria-hidden="true" tabIndex={-1} onClick={() => up()} />
    {createPortal(<div className="nw" role="dialog" aria-label="What came back" translate="no" ref={box}>
      <button className="nw-pic" type="button" aria-label={`${asks ? 'Answer' : 'Play'} ${x.title}`} onClick={() => up({ x, change: false })}><i style={bg(x)} /><span data-t={asks || undefined}>{asks ? 'Answer' : <><LeadPlay />Play</>}</span></button>
      <div className="nw-on"><p className="nw-who">{x.who ? <Who {...x.who} /> : <Ai app={x.app ?? ''} />}<b>{x.say}</b></p><h2>{x.title}</h2><p>{x.said}</p>
        {!asks && <button className="nw-change" type="button" onClick={() => up({ x, change: true })}><Ai app={to ?? x.app ?? ''} />Change it</button>}
        {all.length > 1 && <div className="nw-more">{all.slice(1, 4).map((q) => <button key={q.work} type="button" onClick={() => up({ x: q, change: false })}><i style={bg(q)} /><span><b>{q.say}</b><em>{q.title}</em></span></button>)}</div>}
      </div>
      <button className="tap cl-back" type="button" aria-label="Back" onClick={() => up()}><Back /></button>
    </div>, c.inner)}
  </>, document.body);
}
