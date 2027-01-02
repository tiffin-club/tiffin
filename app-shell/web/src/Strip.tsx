import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, useSyncExternalStore, type ComponentProps, type CSSProperties, type JSX, type ReactNode } from 'react';
import { leadGlass } from './leadglass.js';
import { tintOf } from './initial.js';
import type { PageInfo } from './api.js';
import { cardLook } from './badge.js';
import { isShot } from './ready.js';
import { Bubble, Dots, Heart, LeadMore, LeadPlay } from './icons.js';
import { type Held, shrinkOf } from './shield.js';
import { WAYS, goes, boundsOf, laidAt, type Bounds } from './sidework.js';
import { Staged } from './Leaves.js';
import { DeckFace } from './Deck.js';
import { InPlace, useNear } from './InPlace.js';
import { Sound } from './Sound.js';
import { drifts, endLent, follow, lend, lentNow, onLent } from './lent.js';
import { drawnIn, nearOf, rowAt, rowsOf, stagesOf, type Spot } from './feed.js';
import { GL } from './glass.js';
import { atEnds, endWide, isRowed, rowHigh } from './rowed.js';
import { deviceInsets } from './stage.js';
import { workOf, type Magazine } from './magazine.js';
import { cardOf, runIn } from './row.js';
import { Paid } from './Paid.js';
import { Reel } from './Reel.js';
import { stageKeys } from './stageKeys.js';
import { Pile, type Spread } from './Pile.js';
import { Named } from './Named.js';
import { Grown } from './Grown.js';
import { Ambient } from './Light.js';

/** Play has the bending glass under it. */
export const pressed = (el: HTMLButtonElement | null): (() => void) | void => (el ? leadGlass(el) : undefined);

/** The shelf a page stands on. */
export type Shelf = { id: 'lounge' | 'uploads' | 'saved' | 'shared' | 'read' | 'remembered'; label?: string; pages: PageInfo[] };

/** The header's place at the grid's top (styles.css). */
const headOf = (el: HTMLElement): number => parseFloat(getComputedStyle(el).scrollPaddingTop) || 0;
/** How many works are drawn at first, and how many more each time the end comes near. */
const FEW = 11, MORE = 10;
/** The scroll has come to rest: only then does another work play, so nothing heavy starts under the finger. */
const RESTS_MS = 140;
/** A page's way back into its card. */
const HOME_MS = 320, HOME = { duration: HOME_MS, easing: 'cubic-bezier(.32, .72, 0, 1)' };
/** Farther than any page is loaded (inplace.ts liveOf): behind the reel a card is its picture alone. */
const AWAY = 9;

/**
 * The Lounge (feed.ts): the works in rows under the header, up and down, without an end (magazine.ts). Each is its picture, with
 * its name and its maker under it and nothing over it; the one scrolled to plays, heard and untouched. A tap on one opens the
 * reel on it (Reel.tsx), out of its card and over the whole screen; left, the reel goes back into the card of the work it stood on.
 */
export const Strip = forwardRef<HTMLDivElement, {
  /** Someone else played this page of the person's since they last opened it (strip.ts isNews): its card is lit. */
  news: (p: PageInfo) => boolean;
  /** What the Lounge shows while it holds nothing (First.tsx). */
  empty?: ReactNode;
  /** The first card's own row (the lead): its heart and its comments, as the person has them. */
  lead?: { liked: (p: PageInfo) => boolean; onLike: (p: PageInfo) => void; comments: (p: PageInfo) => number; onComments: (p: PageInfo) => void };
  /** The dots by a name: what can be done with the work. */
  onMenu: (id: string) => void;
  /** A press on a work's picture: it opens in its own frame (WorkView.tsx). Play goes straight to the whole screen. */
  /** A press on a picture: the work's screen, by the card's key (a work stands once a round). */
  onView?: (key: string) => void; /** Where the work that has the reel stood until now. */ seat?: () => Bounds | undefined;
  /** The work the reel stands on, by its key; none, the grid. */
  reel: string | null;
  onReel: (key: string) => void;
  /** What the reel needs of its own (Reel.tsx). */
  reeling: Pick<ComponentProps<typeof Reel>, 'turn' | 'playing' | 'onOpen' | 'onMove' | 'onTone' | 'onFace' | 'hand'> & { onRail: ComponentProps<typeof Reel>['onMenu'] };
  /** A work changed since the person last looked breathes once in a while (living pages design: one slow cycle). */
  since?: number;
  /** A tap on a work's maker: their page (Maker.tsx). */
  onMaker?: (id: string) => void;
  /** A press on what a work stands on: its line, spread. */
  onSpread: Spread;
  /** A press on a work of the branch under one: it plays at once. */
  onPlay: (ids: string[], id: string) => void;
  /** Something covers the Lounge (Focus, the curtain, a sheet): what plays is held (inplace.ts). */
  quiet?: boolean;
  /** The app has just opened: the first work comes up from its own colour (opened.ts). */
  opening?: boolean;
  /** The page in Focus, opened from no reel: when it is left, the Lounge has it in sight. */
  playing?: string;
  /** The work that plays now. */
  onStage: (id: string) => void;
  /** What the reel goes along (row.ts): the Lounge's works, a series opened out among them. */ row: Magazine<PageInfo>[];
  /** The Lounge's works, in the person's order and without an end: one of each tiffin a round. */
  magazines: Magazine<PageInfo>[];
}>(function Strip({ news, empty, lead, onMenu, onView, seat, reel, onReel, reeling: { onRail, ...reeling }, since, onMaker, onSpread, onPlay, magazines, row, quiet = false, opening = false, playing, onStage }, ref): JSX.Element {
  const box = useRef<HTMLDivElement>(null);
  const still = useRef(matchMedia('(prefers-reduced-motion: reduce)').matches);
  useImperativeHandle(ref, () => box.current!);
  const [upTo, said] = useNear();
  const [count, setCount] = useState(FEW), shown = magazines.slice(0, count);
  /** How far each work is from playing, by its key; the first plays until the rows have been measured. */
  const [stages, setStages] = useState<ReadonlyMap<string, number> | null>(null);
  /** How many have their picture asked for: those in sight and a screen on, and never fewer again. */
  const [near, setNear] = useState(1);
  const pictures = (): HTMLElement[] => [...(box.current?.querySelectorAll<HTMLElement>('.slot') ?? [])];
  /** Laid out, not as it is seen: the face may still be turning with the cube. */
  const spots = (): Spot[] => pictures().map((e) => ({ top: e.offsetTop, height: e.offsetHeight }));
  /** Where a page stands in its card, and how far its card is from the stage's corner, for Focus to lay it over the whole stage. */
  const place = (): void => {
    const el = box.current; if (!el?.clientWidth) return;
    const stage = { w: el.clientWidth, h: el.clientHeight };
    el.style.setProperty('--w', `${stage.w}px`); el.style.setProperty('--h', `${stage.h}px`); el.style.setProperty('--shape', String(stage.w / stage.h));
    // Over the whole screen the work ends under the row of the app's buttons (rowed.ts): in its card it is laid out as large as that, so that nothing in it moves as it opens.
    const on = atEnds(innerWidth, innerHeight) ? { w: stage.w - 2 * endWide(deviceInsets()), h: stage.h } : isRowed(innerWidth, innerHeight) ? { w: stage.w, h: stage.h - rowHigh(deviceInsets().top, GL.q) } : stage;
    // Read all, then write all.
    const all = pictures().map((e, i) => ({ e, x: e.offsetLeft, y: e.offsetTop - el.scrollTop, w: e.offsetWidth, h: e.offsetHeight, lead: i === 0 }));
    for (const c of all) {
      const d = drawnIn(c, on, c.lead);
      for (const [k, v] of Object.entries({ '--fw': `${d.w}px`, '--fh': `${d.h}px`, '--s': String(d.s), '--fx': `${d.x}px`, '--x': `${c.x}px`, '--y': `${c.y}px` })) c.e.style.setProperty(k, v);
    }
  };
  /** A card as Focus's way in and out measures it. */
  const heldOf = (e: HTMLElement): Held => { const n = (k: string): number => parseFloat(e.style.getPropertyValue(k)) || 0; return { x: e.offsetLeft, y: e.offsetTop - box.current!.scrollTop, w: e.offsetWidth, h: e.offsetHeight, s: n('--s') || 1, fx: n('--fx'), round: parseFloat(getComputedStyle(e).borderRadius) || 0 }; };
  /** Left, the page goes back into its card. */
  const goBack = (slot: HTMLElement | undefined): void => {
    const page = slot?.querySelector<HTMLElement>('.card-live'); if (!slot || !page || still.current) return;
    slot.setAttribute('data-back', '');
    page.animate(shrinkOf(heldOf(slot), box.current!.clientWidth, page.offsetWidth), HOME).finished.catch(() => undefined).then(() => slot.removeAttribute('data-back'));
  };
  const keys = shown.map((m) => m.key).join(' '), now = useRef(shown); now.current = shown;
  /** What plays, once the scroll rests; and more works drawn before the end comes into sight. */
  const rest = (): void => {
    const el = box.current; if (!el?.clientHeight || !now.current.length) return;
    const at = spots(), rows = rowsOf(at), r = rowAt(at, rows, el.scrollTop, el.scrollTop + el.clientHeight, el.scrollTop < 8);
    const next = new Map([...stagesOf(rows, r)].map(([i, far]) => [now.current[i]!.key, far] as const));
    setStages((was) => (was && was.size === next.size && [...next].every(([k, v]) => was.get(k) === v) ? was : next));
  };
  const grow = (): void => { const el = box.current; if (el?.clientHeight) { const n = nearOf(spots(), el.scrollTop + el.clientHeight * 2); setNear((was) => Math.max(was, n)); } if (el && el.clientHeight && el.scrollHeight - el.scrollTop - el.clientHeight * 2 < 0) setCount((c) => (c < magazines.length ? c + MORE : c)); };
  useLayoutEffect(() => { place(); rest(); grow(); }, [keys, magazines.length]);
  useEffect(() => {
    const el = box.current; if (!el) return;
    let t = 0;
    // The mark and the face go up with the works; the bar stays.
    // Said to the header alone: on the page's root every element would be styled anew at each step of the scroll.
    const bar = el.closest('.app')?.querySelector<HTMLElement>('.header:not([data-rides])'); let up = -1;
    const head = (): void => { const y = Math.min(200, Math.max(0, el.scrollTop)); if (y !== up) bar?.style.setProperty('--lounge-y', `${-(up = y)}px`); };
    head();
    const scrolled = (): void => { grow(); head(); clearTimeout(t); t = window.setTimeout(rest, RESTS_MS); };
    el.addEventListener('scroll', scrolled, { passive: true });
    const ro = new ResizeObserver(() => { place(); rest(); grow(); }); ro.observe(el);
    return () => { clearTimeout(t); bar?.style.removeProperty('--lounge-y'); el.removeEventListener('scroll', scrolled); ro.disconnect(); };
  }, [magazines.length]);
  // Focus lays the page's own frame over the whole stage from where its card stands now, and leaving it has the work just left in sight.
  const was = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    if (playing) { if (!was.current) place(); was.current = playing; return; }
    const id = was.current, el = box.current; was.current = undefined;
    if (!id || !el) return;
    const i = magazines.findIndex((m) => workOf(m).id === id), on = pictures().filter((e) => e.firstElementChild?.getAttribute('data-page') === id);
    if (on.some((e) => e.offsetTop < el.scrollTop + el.clientHeight && e.offsetTop + e.offsetHeight > el.scrollTop)) { goBack(on.find((e) => e.querySelector('.card-live'))); return; }
    if (i < 0) return;
    if (i >= count) setCount(i + MORE);
    requestAnimationFrame(() => pictures()[i]?.scrollIntoView({ block: 'center' }));
  }, [playing]);
  // The reel over the grid, and, left, on its way back into the card of the work it stood on.
  const sheet = useRef<HTMLDivElement>(null), out = useRef<Bounds | null>(null), [last, setLast] = useState(reel), [home, setHome] = useState<string | null>(null);
  if (last !== reel) { setLast(reel); setHome(reel ? null : last); }
  const over = reel ?? home, held = quiet || over !== null;
  const lent = useSyncExternalStore(onLent, lentNow);
  /** Its frame goes along into the reel as it plays (lent.ts), where works are pushed on; paper, a cube and a fade draw a work through another. */
  const gives = (m: Magazine<PageInfo>, slot: HTMLElement): void => { if (reeling.turn === 'push' && !still.current && !workOf(m).slides) lend(m.key, workOf(m).id, slot); };
  const open = (key: string, slot: HTMLElement, to = onReel): void => { out.current = boundsOf(slot); to(key); };
  useLayoutEffect(() => {
    if (!lent) return;
    if (over === null) { endLent(); return; }
    let on = 0; const go = (): void => { follow(); on = requestAnimationFrame(go); }; go();
    return () => cancelAnimationFrame(on);
  }, [over, lent?.key]);
  useEffect(() => endLent, []);
  const going = useRef<string | null>(null), left = useRef<Bounds | null>(null); if (reel) left.current = null;
  useLayoutEffect(() => {
    if (!home) {
      // The keyboard is back on the card the reel went into.
      const i = magazines.findIndex((m) => m.key === (going.current && cardOf(going.current))); going.current = null;
      if (i >= 0 && !reel) pictures()[i]?.querySelector<HTMLElement>('.card')?.focus({ preventScroll: true });
      return;
    }
    if (going.current === home) return;
    left.current ??= seat?.() ?? null;
    const el = box.current!, i = magazines.findIndex((m) => m.key === cardOf(home)), done = (): void => setHome((h) => (h === home ? null : h));
    if (i >= count) { setCount(i + MORE); return; }
    const slot = pictures()[i];
    if (!slot) { done(); return; }
    going.current = home;
    if (slot.offsetTop < el.scrollTop + headOf(el) || slot.offsetTop + slot.offsetHeight > el.scrollTop + el.clientHeight) slot.scrollIntoView({ block: 'center' });
    if (still.current || !sheet.current) { done(); return; }
    const at = laidAt(sheet.current), way = goes(sheet.current, left.current ?? at, boundsOf(slot), at, 'back', 'forwards'); drifts(way, (t) => 1 - WAYS.back.on(t), true); void way.finished.catch(() => undefined).then(done);
  }, [home, count]);
  useEffect(() => (held ? undefined : stageKeys()), [held]);
  const grownAt = magazines.slice(0, FEW).reduce((at, m, i, all) => ((workOf(m).branch?.kids.length ? workOf(m).branch!.n : 0) > (at < 0 ? 0 : workOf(all[at]!).branch!.n) ? i : at), -1);
  const work = (m: Magazine<PageInfo>, i: number): JSX.Element => {
    const p = workOf(m), grown = i === grownAt ? p.branch : undefined, lit = news(p), breath = since !== undefined && (p.changed ?? 0) > since;
    const far = stages ? stages.get(m.key) ?? 2 : i ? 2 : 0;
    const run = runIn(m.chapters), nth = run.findIndex((c) => c.id === p.id), next = run.length ? [2, 1].map((n) => run[nth + n] ?? run[nth - n]).flatMap((c, i) => (c ? [{ c, n: 2 - i }] : [])) : [], name = run.length ? p.tiffin : p.title;
    const slot = <div className="slot" data-lead={i === 0 ? '' : undefined} data-breath={breath ? '' : undefined} data-bare={p.cover ? undefined : ''} data-shot={isShot(p.cover) ? '' : undefined} style={{ '--tint': p.color } as CSSProperties}>
      <button className="card tap" type="button" tabIndex={quiet ? -1 : undefined} data-page={p.id} data-news={lit ? '' : undefined} aria-label={lit ? `${p.title}, played since you last looked` : p.title} style={cardLook(p, i < near)}
        onClick={(e) => { gives(m, e.currentTarget.parentElement!); open(m.key, e.currentTarget.parentElement!, onView); }}>{p.slides && <DeckFace p={p} s={p.slides} />}</button>
      {i === 0 && <button className="lead-play" type="button" tabIndex={quiet ? -1 : undefined} aria-label={`Play ${p.title}`} ref={pressed} onClick={(e) => { gives(m, e.currentTarget.parentElement!); open(m.key, e.currentTarget.parentElement!); }}><LeadPlay />Play</button>}
      {!p.slides && <Staged.Provider value={over ? (lent?.key === m.key ? lent.far : AWAY) : far}><InPlace p={p} quiet={quiet} upTo={upTo} onNear={said} onStage={onStage} lends={lent?.key === m.key} onTone={lent?.key === m.key ? reeling.onTone : undefined} onFace={reeling.onFace} voice /></Staged.Provider>}
      {far === 0 && !p.slides && <Sound className="card-sound" />}
    </div>;
    return <article key={m.key} className="work" data-lends={lent?.key === m.key ? '' : undefined} data-plays={far === 0 ? '' : undefined} data-pile={run.length || grown ? undefined : p.pile?.of.length} data-grown={grown ? '' : undefined} data-run={run.length ? '' : undefined}>
      {next.length ? <div className="work-run">{next.map(({ c, n }) => <i key={c.id} aria-hidden="true" style={{ '--n': n, backgroundColor: c.color, ...(c.cover ? { backgroundImage: `url("${c.cover}")` } : {}) } as CSSProperties} />)}{slot}</div> : slot}
      {p.pile && !run.length && !grown && <Pile className="work-pile" page={p} pile={p.pile} still={quiet} onSpread={onSpread} />}
      <div className="work-say">
        <div className="work-words"><b><Named t={name} /></b><Paid by={p.paid} />{p.subtitle && <p className="work-line">{p.subtitle}</p>}{p.maker && onMaker && <button className="work-maker tap" type="button" tabIndex={quiet ? -1 : undefined} onClick={() => onMaker(p.id)}><span>{p.maker.name}</span>{(p.maker.picture ? <img className="work-face" src={p.maker.picture} alt="" referrerPolicy="no-referrer" /> : <span className="work-face" aria-hidden="true" style={{ background: tintOf(p.maker.name) }}>{p.maker.name.slice(0, 1)}</span>)}</button>}</div>
        <button className="work-more tap" type="button" tabIndex={quiet ? -1 : undefined} aria-label={i === 0 ? `About ${p.title}` : `Actions for ${p.title}`} aria-haspopup="dialog" onClick={() => onMenu(p.id)}><LeadMore /></button>
        {lead && <div className="work-counts">
          <button className="tap" type="button" tabIndex={quiet ? -1 : undefined} aria-label="Like" aria-pressed={lead.liked(p)} onClick={() => lead.onLike(p)}><Heart on={lead.liked(p)} size={22} />{(p.likes + (lead.liked(p) ? 1 : 0)) > 0 && <b>{p.likes + (lead.liked(p) ? 1 : 0)}</b>}</button>
          <button className="tap" type="button" tabIndex={quiet ? -1 : undefined} aria-label="Comments" onClick={() => lead.onComments(p)}><Bubble size={22} />{lead.comments(p) > 0 && <b>{lead.comments(p)}</b>}</button>
        </div>}
        {lead && p.said && <button className="work-said tap" type="button" tabIndex={quiet ? -1 : undefined} aria-label={`${p.said.name}: ${p.said.text}`} onClick={() => lead.onComments(p)}>
          {p.said.picture ? <img src={p.said.picture} alt="" referrerPolicy="no-referrer" /> : <i aria-hidden="true" style={{ background: tintOf(p.said.name) }}>{p.said.name.slice(0, 1).toUpperCase()}</i>}<span dir="auto"><b>{p.said.name}</b>{p.said.text}</span></button>}
      </div>
      {grown && <div className="grown-from" onClickCapture={(e) => { const at = (e.target as Element).closest('button'); if (at) out.current = boundsOf(at); }}><Grown of={p.title} branch={grown} still={quiet} onPlay={onPlay} onAll={() => onSpread(p)} /></div>}
    </article>;
  };
  const stood = magazines.find((m) => stages?.get(m.key) === 0) ?? magazines[0], beheld = stood && workOf(stood);
  return <>
    <Ambient of={beheld && { id: beheld.id, picture: beheld.cover, color: beheld.color }} light={document.documentElement.dataset['look'] === 'light'} />
    <div className="strip" ref={box} data-opening={opening ? '' : undefined} data-lends={lent && reel ? '' : undefined} data-homes={lent && over && !reel ? '' : undefined} inert={over !== null && !lent}>
      {shown.length ? <section className="feed" aria-label="Lounge">{shown.map(work)}</section> : empty}
    </div>
    {over !== null && magazines.length > 0 && <Reel {...reeling} magazines={row} start={over} from={out.current} quiet={quiet || !reel} news={news} onAt={(key) => { if (reel) onReel(key); }} onMenu={onRail} onStage={onStage} box={sheet} />}
  </>;
});
