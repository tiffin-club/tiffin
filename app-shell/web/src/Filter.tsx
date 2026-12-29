import { type CSSProperties, type JSX, type PointerEvent as RPointer, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Cover, PageInfo } from './api.js';
import { faceOf } from './badge.js';
import { BEAD, beadAt, beadLook, beadShape, beadTo } from './bead.js';
import { Ai } from './Beside.js';
import { LENS, magnet } from './lens.js';
import { backCloses } from './opener.js';
import { askedFor, type By, CLEAR, type Fact as Known, factsOf, fits, type Group, KINDS, modelsIn, monthOf, nameOfWay, NAMES, only, ordered, type Sifted, works } from './sift.js';
import { LensRow, type Pick } from './LensRow.js';
import { TRAY, trayKeys } from './tray.js';

type Fact = Known<Cover>;
const Sign = ({ d }: { d: ReactNode }): JSX.Element => <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">{d}</svg>;
const SIGN: Record<string, ReactNode> = {
  loved: <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.500 15.400 12 20 12 20z" />,
  played: <><path d="M2.500 12S6 6 12 6s9.500 6 9.500 6S18 18 12 18s-9.500-6-9.500-6z" /><circle cx="12" cy="12" r="2.600" /></>,
  spun: <><circle cx="6" cy="7" r="2.500" /><circle cx="18" cy="7" r="2.500" /><circle cx="12" cy="18" r="2.500" /><path d="M8.500 7h7M7.300 9.200l3.500 6.600M16.700 9.200l-3.500 6.600" /></>,
  look: <><circle cx="12" cy="12" r="8" /><path d="M8.500 12.300l2.400 2.400 4.600-5" /></>,
  talk: <path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-4 4v-4H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" />,
  all: <><circle cx="12" cy="12" r="7.500" /><path d="M4.500 12h15M12 4.500c2.400 2.200 3.400 4.700 3.400 7.500s-1 5.300-3.400 7.500c-2.400-2.200-3.400-4.700-3.400-7.500s1-5.300 3.400-7.500z" /></>,
  link: <path d="M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1" />,
  me: <><rect x="6" y="11" width="12" height="8.500" rx="2" /><path d="M8.500 11V8.500a3.500 3.500 0 0 1 7 0V11" /></>,
  sound: <path d="M4 10v4M8 7v10M12 4.500v15M16 8v8M20 10.500v3" />,
  touch: <><circle cx="12" cy="12" r="2.400" fill="currentColor" /><circle cx="12" cy="12" r="7.500" /></>,
  film: <><rect x="4" y="5" width="16" height="14" rx="2.500" /><path d="M8.500 5v14M15.500 5v14M4 12h4.500M15.500 12H20" /></>,
  long: <><path d="M12 4l8 4-8 4-8-4z" /><path d="M4 12l8 4 8-4M4 16l8 4 8-4" /></>,
  solid: <><path d="M12 3.500l7.500 4.200v8.600L12 20.500l-7.500-4.200V7.700z" /><path d="M4.500 7.700L12 12l7.500-4.300M12 12v8.500" /></>,
  camera: <><path d="M4 8.500a2 2 0 0 1 2-2h2l1.500-2h5l1.500 2h2a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" /><circle cx="12" cy="12.700" r="3.300" /></>,
};
const ASKS = [['by', 'Order'], ['made', 'AI'], ['see', 'Status'], ['has', 'Kind'], ['size', 'Size']] as const;
type Way = (typeof ASKS)[number][0];
const face = (c: Cover): CSSProperties => faceOf(c, '').look;

/** What Mine is narrowed to, how large its small pictures stand, and the tray that asks. */
export interface Sift { f: Sifted; set: (f: Sifted) => void; size: 0 | 1 | 2; setSize: (s: 0 | 1 | 2) => void; facts: Fact[]; found: Fact[] | null }
export function useSift(covers: readonly Cover[], own: readonly PageInfo[]): Sift {
  const [f, set] = useState<Sifted>(CLEAR), [size, setSize] = useState<0 | 1 | 2>(1), facts = useMemo(() => factsOf(covers, own), [covers, own]);
  const found = useMemo(() => (askedFor(f).length ? ordered(facts.filter((x) => fits(x, f)), f.by) : null), [facts, f]);
  return { f, set, size, setSize, facts, found };
}

/** The button at the foot (beside the bar on a wide screen) and the tray it opens: the works stay in sight and answer at once. */
export function Filter({ sift: { f, set, size, setSize, facts, found }, away: gone = false }: { sift: Sift; /** A work stands over Mine: Escape and back are its own. */ away?: boolean }): JSX.Element | null {
  const [on, setOn] = useState(false), [way, setWay] = useState<Way>('by'), box = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null), asked = found !== null;
  // The tray is drawn out of its button, and goes back into it; asked for again on the way, it turns round where it is.
  const runs = useRef<Animation[]>([]), stood = useRef(on);
  useLayoutEffect(() => {
    const b = button.current, t = box.current; if (stood.current === on || !b || !t) return; stood.current = on;
    const was = runs.current[0], at = was ? Number(was.currentTime) : on ? 0 : TRAY.ms; runs.current.forEach((r) => r.cancel()); runs.current = []; t.removeAttribute('data-goes');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !t.animate) return;
    const of = (e: Element): { x: number; y: number; w: number; h: number } => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }, keys = trayKeys(of(t), of(b));
    t.setAttribute('data-goes', on ? 'in' : 'out');
    const all = ([[t, keys.box], [t.children[0]!, keys.glass], [t.children[1]!, keys.words]] as [Element, Keyframe[]][]).map(([e, k]) => { const r = e.animate(k, { duration: TRAY.ms, fill: 'both' }); r.currentTime = at; r.playbackRate = on ? 1 : -TRAY.ms / TRAY.back; return r; });
    runs.current = all; all[0]!.onfinish = () => { all.forEach((r) => r.cancel()); if (runs.current === all) runs.current = []; t.removeAttribute('data-goes'); };
  }, [on]);
  useEffect(() => () => runs.current.forEach((r) => r.cancel()), []);
  // Escape and back put away the tray first, then what it found.
  useEffect(() => (on ? backCloses(() => setOn(false)) : undefined), [on]);
  useEffect(() => (asked ? backCloses(() => set(CLEAR)) : undefined), [asked]);
  useEffect(() => {
    if (gone || (!on && !asked)) return;
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopPropagation(); if (on) { setOn(false); button.current?.focus(); } else set(CLEAR); } };
    const away = (e: PointerEvent): void => { if (on && !box.current?.contains(e.target as Node) && !button.current?.contains(e.target as Node)) setOn(false); };
    addEventListener('keydown', key, true); addEventListener('pointerdown', away, true);
    return () => { removeEventListener('keydown', key, true); removeEventListener('pointerdown', away, true); };
  }, [on, asked, gone]);
  // The bead goes over to the way that was pressed, or along with a finger that runs over the ways and gives a little at each.
  const row = useRef<HTMLDivElement>(null), drop = useRef<HTMLElement>(null), bead = useRef(beadAt(0)), place = ASKS.findIndex(([w]) => w === way), frame = useRef(0), slid = useRef(false);
  const goes = (to: number): void => {
    const e = drop.current; if (!e || bead.current.to === to) return; const still = matchMedia('(prefers-reduced-motion: reduce)').matches; bead.current = still ? beadAt(to) : beadTo(to, bead.current, performance.now()); cancelAnimationFrame(frame.current);
    const draw = (now: number): void => { const b = bead.current, ms = now - b.from, ends = still || ms >= BEAD.ms; Object.assign(e.style, beadLook(ends ? { x: b.to, wide: 1, tall: 1 } : beadShape(b, ms), ASKS.length)); if (ends) bead.current = beadAt(b.to); else frame.current = requestAnimationFrame(draw); };
    draw(performance.now());
  };
  useLayoutEffect(() => { if (!held.current?.on) goes(place); }, [place]);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  const held = useRef<{ id: number; x: number; on: boolean } | null>(null);
  const slide = (e: RPointer<HTMLDivElement>): void => {
    const h = held.current, r = row.current?.getBoundingClientRect(); if (!h || !r || e.pointerId !== h.id) return;
    if (!h.on) { if (Math.abs(e.clientX - h.x) < 6) return; h.on = slid.current = true; row.current!.setPointerCapture(h.id); }
    const q = Math.max(0, Math.min(ASKS.length - 1, (e.clientX - r.left - 4) / ((r.width - 8) / ASKS.length) - .5)), next = ASKS[Math.round(q)]![0]; goes(magnet(q)); if (next !== way) { navigator.vibrate?.(LENS.tick); setWay(next); }
  };
  const lets = (): void => { const h = held.current; held.current = null; if (h?.on) { goes(place); setTimeout(() => { slid.current = false; }, 60); } };
  if (facts.length < 2) return null;
  const left = facts.filter((x) => fits(x, f)), first = ordered(left, f.by), num = (n: number): string => n.toLocaleString('en');
  const one = (x: Fact | undefined, sign?: ReactNode): JSX.Element => <span className="tl-im">{x && <i style={face(x.c)} />}{sign && <u>{sign}</u>}</span>;
  /** What stands under the frame for one way to ask, the first of them being all there is. */
  const kinds = (): Pick[] => {
    if (way === 'size') return ([0, 1, 2] as const).map((v) => { const c = [4, 2, 1][v]!, name = ['Small', 'Medium', 'Large'][v]!; return { id: `size:${v}`, name, said: name, on: size === v, pick: () => setSize(v), cover: <span className="tl-im gz" style={{ '--c': c } as CSSProperties}>{Array.from({ length: c * c }, (_, i) => first[i]).map((x, i) => <i key={x?.c.tr ?? i} style={x && face(x.c)} />)}</span> }; });
    if (way === 'by') return (['new', 'loved', 'played', 'spun', 'long'] as const).map((v) => { const top = ordered(left, v)[0]; return { id: `by:${v}`, name: NAMES[v]!, said: NAMES[v]!, on: f.by === v, pick: () => set({ ...f, by: v }), cover: one(top), number: v === 'new' || !top ? num(left.length) : <><Sign d={SIGN[v]} />{num(top[v])}</> }; });
    const own: Group[] = way === 'see' ? ['need', 'see'] : [way], rest = ordered(facts.filter((x) => fits(x, f, ...own)), f.by), all = way === 'made' ? modelsIn(facts).map((v) => ['made', v] as const) : way === 'has' ? KINDS.map((v) => ['has', v] as const) : ([['need', 'look'], ['need', 'talk'], ['see', 'all'], ['see', 'link'], ['see', 'me']] as const);
    return [{ id: `${way}:`, name: 'All', said: `All, ${rest.length}`, on: own.every((g) => !f[g].length), pick: () => set(only(f, own)), cover: one(rest[0]), number: num(rest.length) },
      ...all.flatMap(([g, v]) => { const l = rest.filter((x) => x[g].includes(v)), on = f[g].includes(v); return [{ id: `${g}:${v}`, name: nameOfWay(v), said: `${nameOfWay(v)}, ${l.length}`, on, pick: () => set(only(f, own, g, v)), cover: one(l[0], g === 'made' ? <Ai app={v.split(/[\s-]/)[0]!} /> : <Sign d={SIGN[v]} />), number: num(l.length) }].filter(() => l.length > 0 || on); })];
  };
  const has: Record<Way, boolean> = { by: f.by !== 'new', made: f.made.length > 0, see: f.need.length + f.see.length > 0, has: f.has.length > 0, size: false };
  return <>
    <div className="finder" role="dialog" aria-label="Filter" data-on={on ? '' : undefined} inert={!on} ref={box}>
      <i className="finder-glass" aria-hidden="true" />
      <div className="finder-in"><div className="tn"><b role="status">{works(left.length)}</b>{asked && <button className="clr tap" type="button" onClick={() => set(CLEAR)}>Clear</button>}</div>
      {on && <LensRow key={way} picks={kinds()} />}
      <div className="tb" role="group" aria-label="Find by" ref={row} onPointerDown={(e) => { if (!e.button) held.current = { id: e.pointerId, x: e.clientX, on: false }; }} onPointerMove={slide} onPointerUp={lets} onPointerCancel={lets} onKeyDown={(e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key], n = d && ASKS[place + d]; if (!n) return; e.preventDefault(); setWay(n[0]); (row.current!.children[place + d + 1] as HTMLElement).focus({ preventScroll: true }); }}>
        <i className="tb-bead" aria-hidden="true" ref={drop} />{ASKS.map(([w, name]) => <button key={w} className="tap" type="button" aria-pressed={way === w} data-has={has[w] ? '' : undefined} onClick={() => { if (!slid.current) setWay(w); }}>{name}</button>)}</div></div>
    </div>
    <button className="filter-button tap" ref={button} type="button" aria-label="Filter" aria-expanded={on} data-asked={asked ? '' : undefined} onClick={() => setOn((v) => !v)}>
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">{on ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M7 12h10M10 17h4" />}</svg>
    </button>
  </>;
}

/** What was asked for, in Mine's own place: the works by month, or in one row after another where they are ordered by a number. */
export function Found({ sift: { f, set }, found, old }: { sift: Sift; found: Fact[]; old: (c: Cover) => JSX.Element }): JSX.Element {
  const by = f.by, newest = Math.max(0, ...found.map((x) => x.c.latest)), months = new Map<string, Fact[]>();
  if (by === 'new') for (const x of found) { const m = monthOf(x.c.latest, newest); months.set(m, [...(months.get(m) ?? []), x]); }
  const cell = (x: Fact): JSX.Element => <div className="cl" key={x.c.tr} data-val={by === 'new' ? undefined : ''}>{old(x.c)}<span className="cn"><b>{x.c.subject}</b>{by !== 'new' && x[by] > 0 && <em>{SIGN[by] && <Sign d={SIGN[by]} />}{x[by].toLocaleString('en')}{by === 'long' && ` version${x.long > 1 ? 's' : ''}`}</em>}</span></div>;
  return <section className="found" aria-label="Found">
    <header className="hits"><div><h2>{askedFor(f).map(nameOfWay).join(', ')}</h2><p>{works(found.length)}</p></div><button className="clr tap" type="button" onClick={() => set(CLEAR)}>Clear</button></header>
    {by === 'new' ? [...months].map(([m, l]) => <div className="prt" key={m}><h4>{m}</h4><div className="olds">{l.map(cell)}</div></div>) : <div className="prt"><div className="olds">{found.map(cell)}</div></div>}
  </section>;
}
