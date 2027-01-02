/**
 * The versions of a work and what others made of it, on a screen of its own (family.ts), at three distances: the family, a stretch of the
 * line, and all of the line at once. A press on a version or on a work opens it, and Back from there comes back here as it was left.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type JSX, type PointerEvent } from 'react';
import { type LineNode, type PageInfo } from './api.js';
import { Ai } from './Beside.js';
import { familyOf, handsOf, hasFamily, layFar, layKin, layLine, layWall, roomOf, standsAt, swellOf, tileAt, under, type Arm, type Box, type Family, type Hand, type Room, type Work } from './family.js';
import { Back, Bubble, Closer, Halt, Heart, LeadPlay, Lock, Step, Whole } from './icons.js';
import { tintOf } from './initial.js';
import { nameOf } from './madeby.js';
import { madeBy } from './models.js';
import { useLine, withHeld } from './LineStrip.js';
import type { Kept } from './asking.js';
import { backCloses } from './opener.js';
import { titleParts } from './titleparts.js';

type Rect = [number, number, number, number];
interface Wall { /** The months' key, or the version whose spin-offs these are. */ key: string; name?: string; a: number; b: number; v?: number; by: 'loved' | 'new'; y: number }
interface At { kin?: boolean; far?: boolean; wall?: Wall }
const EASE = 'cubic-bezier(.22, 1, .36, 1)';
const still = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
const num = (n: number): string => (n < 10_000 ? n.toLocaleString('en-US') : n < 1e6 ? `${+(n / 1000).toFixed(1)}K` : `${+(n / 1e6).toFixed(1)}M`);
const day = (at: number | null): string => (at ? new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '');
const many = (n: number, one: string): string => `${num(n)} ${one}${n === 1 ? '' : 's'}`;
const rectOf = (e: Element): Rect => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; };
const put = (b: Box): CSSProperties => ({ left: b.x, top: b.y, width: b.w, height: b.h });
const appOf = (n: LineNode): string | undefined => (n.by && n.by !== 'person' ? n.by.replace(/^app:/, '') : undefined);
const read = (n: LineNode): ReturnType<typeof madeBy>[number] | undefined => { const app = appOf(n); return n.model || app ? madeBy(null, { ...(n.model ? { model: n.model } : {}), ...(n.thinking ? { thinking: n.thinking } : {}), ...(app ? { app } : {}) })[0] : undefined; };

/** A picture comes from another place to its own, or goes from its own to another. */
function fly(e: Element | null, o: Rect, ms: number, delay = 0, a = 0, out = false): void {
  if (!e || still()) return;
  const r = rectOf(e); if (!r[2]) return;
  const s = [{ transform: `translate(${o[0] + o[2] / 2 - r[0] - r[2] / 2}px, ${o[1] + o[3] / 2 - r[1] - r[3] / 2}px) rotate(${a}deg) scale(${o[2] / r[2]})`, zIndex: 3 }, { transform: 'none', zIndex: 3 }];
  e.animate(out ? s.reverse() : s, { duration: ms, delay, easing: out ? 'cubic-bezier(.5, 0, .2, 1)' : EASE, fill: out ? 'both' : 'backwards' });
}

const Face = ({ name, face }: { name: string; face?: string }): JSX.Element => (face ? <img className="who" src={face} alt="" referrerPolicy="no-referrer" /> : <i className="who" aria-hidden="true" style={{ background: tintOf(name) }}>{name.slice(0, 1).toUpperCase()}</i>);
export const Nums = ({ likes, said }: { likes: number; said: number }): JSX.Element => <span className="nums">{likes > 0 && <><Heart size={15} /><b>{num(likes)}</b></>}{said > 0 && <><Bubble size={17} /><b>{num(said)}</b></>}</span>;
const Arms = ({ arms, W, H, still: at }: { arms: readonly Arm[]; W: number; H: number; still?: boolean }): JSX.Element => <svg className="arms" width={W} height={H} aria-hidden="true" style={at ? { position: 'static', display: 'block' } : { left: 0, top: 0 }}>{arms.map((a, i) => <path key={i} d={a.d} pathLength={1} style={{ '--d': a.i } as CSSProperties} />)}</svg>;

/** The same, of a page: its line is asked for, and again as `news` changes. */
export function TreeOf({ page, viaKey, news, held, me, hidden, ...on }: { page: PageInfo; viaKey: string | null; news: string; /** A change of it that waits for its maker's word. */ held: Kept | null; me: { name: string; picture: string } | null; hidden: boolean; onBack: () => void; onVersion: (n: LineNode) => void; onWork: (id: string) => void; onPlay: (n: LineNode) => void; onMaker: (page: string) => void }): JSX.Element {
  const line = useLine(page.id, viaKey, news), id = line?.nodes.find((n) => n.handle === line.at)?.page_id ?? page.id, all = useMemo(() => ({ nodes: withHeld(line?.nodes ?? [], id, held), more: line?.more ?? 0 }), [line, id, held?.change]);
  return <Tree line={all} page={id} title={titleParts(page.title).name} words={page.subtitle} color={page.color} me={me} hidden={hidden} {...on} />;
}

export function Tree({ line, page, title, words, color, me, hidden = false, onBack, onVersion, onWork, onPlay, onMaker }: {
  line: { nodes: readonly LineNode[]; more: number }; /** The work it is of, as the line names it. */ page: string; title: string; /** What stands for a version nothing was said of. */ words?: string; color: string; me: { name: string; picture: string } | null; /** A work opened from here stands over it. */ hidden?: boolean;
  onBack: () => void; onVersion: (n: LineNode) => void; onWork: (id: string) => void; /** At once, over the whole screen. */ onPlay: (n: LineNode) => void; onMaker: (page: string) => void;
}): JSX.Element | null {
  const box = useRef<HTMLDivElement>(null), track = useRef<HTMLDivElement>(null), wall = useRef<HTMLDivElement>(null);
  const [z, setZ] = useState<Room | null>(null), [at, setAt] = useState<At>({}), [hand, setHand] = useState<Hand | true | null>(null), [ends, setEnds] = useState<[boolean, boolean]>([false, false]);
  const f = useMemo(() => familyOf({ nodes: [...line.nodes], more: line.more }, page), [line, page]);
  const lay = useMemo(() => (f && z ? layLine(f, z) : null), [f, z]), kin = useMemo(() => (f && z && hasFamily(f) ? layKin(f, z) : null), [f, z]);
  /** Where the next picture that moves comes from, once what it moves into is laid. */
  const flight = useRef<((el: HTMLElement) => void) | null>(null), seen = useRef<number | null>(null), left = useRef<number | null>(null), skip = useRef(false);
  const go = (to: At, moves?: (el: HTMLElement) => void): void => { left.current = track.current?.scrollLeft ?? left.current; flight.current = moves ?? null; setAt(to); };

  useLayoutEffect(() => {
    const e = box.current; if (!e) return;
    const fit = (): void => { const h = e.querySelector<HTMLElement>('.tree-back')!; setZ((was) => { const next = roomOf(e.clientWidth, e.clientHeight, h.offsetTop); return was && was.W === next.W && was.H === next.H && was.top === next.top ? was : next; }); };
    fit(); const o = new ResizeObserver(fit); o.observe(e); return () => o.disconnect();
  }, []);
  // A work with a family opens on it; one without, on its line.
  const opened = useRef(false);
  useEffect(() => { if (!opened.current && f) { opened.current = true; if (hasFamily(f)) setAt({ kin: true }); } }, [f]);

  const back = (): void => {
    if (hand) { setHand(hand === true ? null : true); return; }
    if (at.wall) { gather(); return; }
    if (at.kin === false && f) { const from = rectOf((at.far ? box.current!.querySelector('.fp') : box.current!.querySelector('.ver[data-now] .vp')) ?? box.current!); go({ kin: true }, (e) => fly(e.querySelector('.root .lie'), from, 420)); return; }
    onBack();
  };
  const now = useRef(back); now.current = back;
  useEffect(() => { if (hidden) return; return backCloses(() => now.current()); }, [hidden, at, hand]);
  useEffect(() => {
    if (hidden) return;
    const key = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); now.current(); }
      else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !hand) { e.preventDefault(); e.stopPropagation(); walk.current(e.key === 'ArrowRight' ? 1 : -1); }
    };
    addEventListener('keydown', key, true); return () => removeEventListener('keydown', key, true);
  }, [hidden, hand]);

  const ways = (): void => { const t = track.current; if (!t) return; const n: [boolean, boolean] = [t.scrollLeft > 4, t.scrollLeft < t.scrollWidth - t.clientWidth - 4]; setEnds((w) => (w[0] === n[0] && w[1] === n[1] ? w : n)); };
  useLayoutEffect(() => { const t = track.current; if (!t || !lay) return; t.scrollLeft = left.current ?? lay.last; ways(); }, [lay, at.kin, at.far]);
  useLayoutEffect(() => { const m = flight.current; flight.current = null; if (m && box.current) m(box.current); }, [at]);

  // Sideways by a finger, a wheel, a mouse that drags, the arrow keys and the two buttons; it rests on a version.
  const glide = useRef(0);
  const slide = (x: number): void => {
    const t = track.current; if (!t || !lay) return;
    const max = t.scrollWidth - t.clientWidth, to = lay.stops.map((q) => Math.min(max, q)).reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a)), from = t.scrollLeft, t0 = performance.now(); cancelAnimationFrame(glide.current);
    if (still()) { t.scrollLeft = to; return; }
    const step = (n: number): void => { const k = Math.min(1, (n - t0) / 420); t.scrollLeft = from + (to - from) * (1 - (1 - k) ** 4); if (k < 1) glide.current = requestAnimationFrame(step); }; glide.current = requestAnimationFrame(step);
  };
  const along = (d: 1 | -1): void => { const t = track.current; if (!t || !lay || at.wall) return; const max = t.scrollWidth - t.clientWidth, x = t.scrollLeft, s = lay.stops.map((q) => Math.min(max, q)), o = d > 0 ? s.filter((q) => q > x + 4) : s.filter((q) => q < x - 4).reverse(); if (o.length) slide(o[Math.min(z?.side ? 2 : 1, o.length) - 1]!); };
  const far = useRef<{ look: (d: number) => void } | null>(null), walk = useRef<(d: 1 | -1) => void>(along); walk.current = (d) => (at.far && !at.wall ? far.current?.look(d) : !at.kin ? along(d) : undefined);
  useEffect(() => {
    const t = track.current; if (!t) return;
    const wheel = (e: WheelEvent): void => { if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return; const to = t.scrollLeft + e.deltaY; if ((to < 0 && t.scrollLeft <= 0) || (to > t.scrollWidth - t.clientWidth && t.scrollLeft >= t.scrollWidth - t.clientWidth - 1)) return; e.preventDefault(); t.scrollLeft = to; };
    let g: { x: number; s: number; on: boolean; v: number; l: number; t: number } | null = null;
    const down = (e: globalThis.PointerEvent): void => { if (e.pointerType === 'mouse') g = { x: e.clientX, s: t.scrollLeft, on: false, v: 0, l: e.clientX, t: e.timeStamp }; };
    const move = (e: globalThis.PointerEvent): void => { if (!g || !e.buttons) return; const dx = e.clientX - g.x; if (!g.on) { if (Math.abs(dx) < 6) return; g.on = true; t.setPointerCapture(e.pointerId); cancelAnimationFrame(glide.current); } g.v = (e.clientX - g.l) / Math.max(1, e.timeStamp - g.t); g.l = e.clientX; g.t = e.timeStamp; t.scrollLeft = g.s - dx; };
    const up = (): void => { const q = g; g = null; if (!q?.on) return; skip.current = true; setTimeout(() => { skip.current = false; }, 60); slide(t.scrollLeft - q.v * 260); };
    t.addEventListener('wheel', wheel, { passive: false }); t.addEventListener('pointerdown', down); t.addEventListener('pointermove', move); t.addEventListener('pointerup', up); t.addEventListener('pointercancel', up);
    return () => { t.removeEventListener('wheel', wheel); t.removeEventListener('pointerdown', down); t.removeEventListener('pointermove', move); t.removeEventListener('pointerup', up); t.removeEventListener('pointercancel', up); };
  }, [lay, at.kin, at.far]);

  // Two fingers, or the round button: nearer or further.
  const pinch = useRef(new Map<number, [number, number]>()), spread0 = useRef(0);
  const zoom = (n: 1 | -1): void => {
    if (!f || !lay) return;
    if (at.wall) { if (n < 0) gather(); return; }
    if (at.kin) { if (n > 0) unkin(); return; }
    if (at.far) { if (n > 0) near(); else if (hasFamily(f)) { const from = rectOf(box.current!.querySelector('.fp')!); go({ kin: true }, (e) => fly(e.querySelector('.root .lie'), from, 420)); } return; }
    if (n < 0) { if (reach) afar(); return; }
    const mid = [(z?.W ?? 0) / 2, (z?.H ?? 0) * .4] as const, c = [...box.current!.querySelectorAll<HTMLElement>('.vp, .kid .kp')].map((e) => { const r = rectOf(e); return [e, Math.hypot(r[0] + r[2] / 2 - mid[0], r[1] + r[3] / 2 - mid[1])] as const; }).sort((a, b) => a[1] - b[1])[0]; c?.[0].closest('button')?.click();
  };
  const fingers = { onPointerDown: (e: PointerEvent) => { if (e.pointerType !== 'touch') return; pinch.current.set(e.pointerId, [e.clientX, e.clientY]); if (pinch.current.size === 2) { const [a, b] = [...pinch.current.values()] as [[number, number], [number, number]]; spread0.current = Math.hypot(a[0] - b[0], a[1] - b[1]); } },
    onPointerMove: (e: PointerEvent) => { if (!pinch.current.has(e.pointerId)) return; pinch.current.set(e.pointerId, [e.clientX, e.clientY]); if (pinch.current.size !== 2 || !spread0.current) return; const [a, b] = [...pinch.current.values()] as [[number, number], [number, number]], k = Math.hypot(a[0] - b[0], a[1] - b[1]) / spread0.current; if (k > 1.25 || k < .8) { spread0.current = 0; skip.current = true; setTimeout(() => { skip.current = false; }, 300); zoom(k > 1 ? 1 : -1); } },
    onPointerUp: (e: PointerEvent) => { pinch.current.delete(e.pointerId); }, onPointerCancel: (e: PointerEvent) => { pinch.current.delete(e.pointerId); } };

  const reach = Boolean(f && lay && z && (lay.W > z.W + 8 || f.of.vs.length > 4));
  /** Closer: the pile opens into the line of its versions, right where it lay. */
  const unkin = (): void => { const from = rectOf(box.current!.querySelector('.root .lie i:last-child')!); left.current = null; go({ kin: false }, (el) => { const e = [...el.querySelectorAll('.vp')], n = e.length; e.forEach((c, j) => { const d = Math.min(4, n - 1 - j), k = 1 - d * .03, a = 4.6 * d, r = from[3] * .8 * k, t = a * Math.PI / 180; fly(c, [from[0] + r * Math.sin(t), from[1] + from[3] * 1.3 - r * Math.cos(t) - from[3] / 2, from[2] * k, from[3] * k], 460, (n - 1 - j) * 10, a); }); el.dataset.land = ''; setTimeout(() => el.removeAttribute('data-land'), 900); }); track.current && (left.current = null); };
  const afar = (): void => {
    const was = new Map([...box.current!.querySelectorAll<HTMLElement>('.ver')].map((e) => [Number(e.dataset.v), rectOf(e.querySelector('.vp')!)])), W = z!.W, H = z!.H;
    for (const o of lay!.months) { const e = box.current!.querySelector(`[data-wall="${o.name}${o.a}"] .lie`); if (e) for (let i = o.a; i < o.b; i++) was.set(i, rectOf(e)); }
    go({ ...at, far: true }, (el) => { const c = [...el.querySelectorAll<HTMLElement>('.fx')]; c.forEach((e, j) => { const r = was.get(Number(e.dataset.v)) ?? [W / 2 - 20, H / 2, 40, 50] as Rect; fly(e, [Math.max(-r[2], Math.min(W, r[0])), r[1], r[2], r[3]], 400, Math.min(100, (c.length - 1 - j) * 2)); }); });
  };
  /** Back to the stretch of the line where the finger last was. */
  const near = (): void => {
    const cells = new Map([...box.current!.querySelectorAll<HTMLElement>('.fx')].map((e) => [Number(e.dataset.v), rectOf(e)])), off = f!.from ? 1 : 0, v = (seen.current ?? 0) - off, L = lay!, mo = L.months.findIndex((o) => v >= o.a && v < o.b);
    go({ ...at, far: false }, (el) => el.querySelectorAll<HTMLElement>('.ver').forEach((e) => { const p = e.querySelector('.vp')!, r = rectOf(p), from = cells.get(Number(e.dataset.v)); if (from && r[0] < z!.W && r[0] > -r[2]) fly(p, from, 520); }));
    left.current = L.stops[v < 0 ? 0 : mo >= 0 ? off + mo : off + L.months.length + v - L.cut] ?? L.last;
  };
  /** A pile opens where it lies. */
  const open = (w: Omit<Wall, 'by' | 'y'>, from: Element | null): void => { const r = from && rectOf(from); go({ ...at, wall: { ...w, by: 'loved', y: 0 } }, r ? (el) => [...el.querySelectorAll('.wp .kp')].slice(0, 35).forEach((c, i) => fly(c, r, 420, i * 8, Math.min(4, i) * 4.6)) : undefined); };
  /** All of it back into the pile it came from, and the line as it stood. */
  const gather = (): void => {
    const w = at.wall!, el = box.current!, p = el.querySelector(`${at.far ? '.far' : '.track'} [data-wall="${CSS.escape(w.key)}"] .lie`), to: Rect = p ? rectOf(p) : [(z?.W ?? 0) / 2 - 30, z?.H ?? 0, 60, 75], done = (): void => go({ ...at, wall: undefined });
    if (still()) { done(); return; }
    [...el.querySelectorAll('.wp .kp')].filter((c) => { const r = rectOf(c); return r[1] > -r[3] && r[1] < (z?.H ?? 0); }).forEach((c, i) => fly(c, to, 420, 0, Math.min(4, i) * 4.6, true)); wall.current?.setAttribute('data-out', ''); setTimeout(done, 400);
  };

  const hands = useMemo(() => (f ? handsOf(f, read, nameOf) : []), [f]);
  const press = (does: () => void) => (): void => { if (!skip.current) does(); };
  const pic = (n: LineNode | undefined): CSSProperties => ({ backgroundColor: color, ...(n?.picture ? { backgroundImage: `url("${n.picture}")` } : {}) });
  const whose = (w: Work): { name: string; face?: string } => (w.now.maker ? { name: w.now.maker, ...(w.now.face ? { face: w.now.face } : {}) } : { name: me?.name ?? 'You', ...(me?.picture ? { face: me.picture } : {}) });
  const says = (n: LineNode): string => n.words ?? n.changed ?? words ?? '';
  const Lie = ({ of }: { of: readonly LineNode[] }): JSX.Element => <span className="lie">{of.map((n, j) => <i key={n.handle} style={{ ...pic(n), '--j': of.length - 1 - j } as CSSProperties} />)}</span>;
  const nowOf = (id: string): LineNode => f!.works.get(id)!.now;
  const vs = f?.of.vs ?? [], under1 = at.wall ? 'wall' : at.far ? 'far' : at.kin ? 'kin' : 'line';

  return <div ref={box} className="tree" role="dialog" aria-label={`Versions of ${title}`} data-at={under1} data-hidden={hidden ? '' : undefined} data-side={z?.side ? '' : undefined} data-big={z?.big ? '' : undefined} data-small={z?.small ? '' : undefined} {...fingers} onClickCapture={(e) => { if (skip.current) { e.stopPropagation(); e.preventDefault(); } }}>
    {f && lay && z && <>
      <div className="track" ref={track} inert={at.kin || at.far || Boolean(at.wall) || undefined} onScroll={ways}><div className="track-in" style={{ width: lay.W }}><div style={{ position: 'absolute', left: lay.ox, top: 0 }}>
        <Arms arms={lay.arms} W={lay.total + 20} H={z.H} />
        {lay.org && f.from && (() => { const w = f.works.get(f.from.id)!, m = whose(w); return <button type="button" className="lay" data-kid={w.id} style={put(lay.org)} onClick={press(() => onWork(w.id))}><span className="vt"><p>{titleParts(w.now.title).name}</p><span className="st"><Face {...m} /><span>{m.name}</span></span></span><Lie of={[w.vs[f.from.v] ?? w.now]} /></button>; })()}
        {lay.months.map((o, i) => <button key={o.a} type="button" className="lay" data-wall={`${o.name}${o.a}`} style={{ ...put(o), '--d': i } as CSSProperties} onClick={press(() => open({ key: `${o.name}${o.a}`, name: o.name, a: o.a, b: o.b }, box.current!.querySelector(`.track [data-wall="${o.name}${o.a}"] .lie`)))}><span className="vt"><p>{o.name}</p><span className="st"><span>{many(o.b - o.a, 'version')}</span></span></span><Lie of={vs.slice(Math.max(o.a, o.b - 4), o.b)} /></button>)}
        {lay.vers.map((o) => { const n = vs[o.i]!, waits = n.version === null && !n.current, app = read(n)?.app; return <div key={n.handle} className="ver" data-v={o.i} data-now={n.current ? '' : undefined} data-wait={waits ? '' : undefined} style={{ left: o.x, top: o.y, width: o.slot, height: o.h }}>
          <div className="vt"><p>{says(n)}</p><div className="st">{app && <Ai app={app} />}{waits ? <span className="tag"><Lock />Only you</span> : n.current ? <Nums likes={f.of.likes} said={f.of.said} /> : <span>{day(n.at)}</span>}</div></div>
          <button type="button" className="vp" aria-label={`Version ${o.i + 1}`} style={{ width: o.w, height: o.h, ...pic(n) }} onClick={press(() => onVersion(n))} /></div>; })}
        {lay.kids.map((k) => { const w = f.works.get(k.id)!, m = whose(w); return <button key={k.id} type="button" className="kid" data-kid={k.id} style={{ left: k.x, top: k.y, width: k.w + 10 + k.tw, height: k.h, '--d': k.d } as CSSProperties} onClick={press(() => onWork(k.id))}><i className="kp" style={{ width: k.w, height: k.h, ...pic(w.now) }} /><span><b>{titleParts(w.now.title).name}</b><em><Face {...m} />{m.name}</em><Nums likes={w.likes} said={w.said} /></span></button>; })}
        {lay.piles.map((p) => <button key={p.v} type="button" className="lay sp" data-wall={String(p.v)} style={{ ...put(p), '--d': p.d } as CSSProperties} onClick={press(() => open({ key: String(p.v), v: p.v, a: 0, b: 0 }, box.current!.querySelector(`.track [data-wall="${p.v}"] .lie`)))}><Lie of={p.ids.map(nowOf)} /><span className="lt" style={{ left: p.at }}><b>{num(p.n)}</b>spin-offs</span></button>)}
      </div></div></div>
      {at.kin && kin && !at.wall && <div className="kin"><Arms arms={kin.arms} W={z.W} H={z.H} />
        {kin.nodes.map((k) => { const w = f.works.get(k.id)!, m = whose(w); return <button key={k.id} type="button" className="kn" data-beside={k.beside ? '' : undefined} data-kid={k.id} aria-label={w.now.title} style={{ left: k.x, top: k.y, width: k.beside ? k.w + 14 + k.tw : k.w, '--d': k.d } as CSSProperties} onClick={press(() => onWork(k.id))}><i className="kp" style={{ width: k.w, height: k.h, ...pic(k.org ? w.vs[f.from!.v] ?? w.now : w.now) }} /><span><b>{titleParts(w.now.title).name}</b><em><Face {...m} /><u>{m.name}</u><Nums likes={w.likes} said={0} /></em></span></button>; })}
        <button type="button" className="lay root" aria-label={`Versions of ${title}`} style={put(kin.root)} onClick={press(unkin)}><Lie of={vs.slice(-4)} /><span className="by">{many(vs.length, 'version')}{f.made > 0 ? `, ${many(f.made, 'spin-off')}` : ''}</span></button>
      </div>}
      {at.far && <Far key="far" f={f} z={z} at={seen} hand={far} hidden={Boolean(at.wall) || hidden} pic={pic} says={says} whose={whose} nowOf={nowOf} onPlay={(n, own) => press(() => (own ? onPlay(n) : onWork(n.page_id)))()} onPile={(v, e) => open({ key: String(v), v, a: 0, b: 0 }, e)} />}
      {at.wall && <WallOf key={`${at.wall.key} ${at.wall.by}`} el={wall} f={f} z={z} w={at.wall} pic={pic} says={says} whose={whose} onVersion={(n) => press(() => onVersion(n))()} onWork={(id) => press(() => onWork(id))()} onOrder={(by) => setAt({ ...at, wall: { ...at.wall!, by, y: 0 } })} />}
    </>}
    <button className="tree-back tap" type="button" aria-label="Back" onClick={back}><Back /></button>
    <h2>{title}</h2>
    {hands.length > 0 && <button type="button" className="with tap" aria-label="Made with" onClick={() => setHand(true)}>{hands.slice(0, 4).map((h) => (h.app ? <Ai key={h.key} app={h.app} /> : <Face key={h.key} name={h.who!.name} face={h.who!.face} />))}</button>}
    {(at.kin || at.far || reach) && !at.wall && <button className="tree-zoom tap" type="button" aria-label={at.kin || at.far ? 'Closer' : 'All of it'} onClick={() => zoom(at.kin || at.far ? 1 : -1)}>{at.kin || at.far ? <Closer /> : <Whole />}</button>}
    {z?.side && under1 === 'line' && <><button className="tree-step tap" data-to="back" type="button" aria-label="Earlier" hidden={!ends[0]} onClick={() => along(-1)}><Step back /></button><button className="tree-step tap" type="button" aria-label="Later" hidden={!ends[1]} onClick={() => along(1)}><Step /></button></>}
    {hand && <><div className="tree-veil" onClick={() => setHand(null)} /><div className="tree-with" role="dialog" aria-label="Made with">
      {hand === true ? <div className="wl">{hands.map((h) => <button key={h.key} type="button" onClick={() => { if (h.did) setHand(h); else { setHand(null); onMaker(h.who!.page); } }}>{h.app ? <Ai app={h.app} /> : <Face name={h.who!.name} face={h.who!.face} />}<span><b>{h.app ? nameOf(h.app) : h.who!.name}</b>{h.line && <span>{h.app ? h.line : titleParts(h.line).name}</span>}{h.app ? <span className="nums">{many(h.n, 'version')}</span> : <Nums likes={h.likes ?? 0} said={h.said ?? 0} />}</span><span className="tp">{h.pics.map((n, j) => <i key={n.handle} style={{ ...pic(n), '--j': h.pics.length - 1 - j } as CSSProperties} />)}</span></button>)}</div>
        : <><div className="with-who"><button type="button" className="tap" aria-label="Everyone" onClick={() => setHand(true)}><Back /></button><Ai app={hand.app!} /><div><b>{nameOf(hand.app!)}</b><p>{many(hand.n, 'version')}</p></div></div>
          <div className="did">{hand.did!.slice(0, 16).map(({ n }) => <button key={n.handle} type="button" onClick={() => { setHand(null); onVersion(n); }}><i style={pic(n)} /><span>{says(n)}</span></button>)}</div>
          <dl>{[...hand.did!.reduce((m, { model }) => m.set(model, (m.get(model) ?? 0) + 1), new Map<string, number>())].map(([m, n]) => <div key={m}><dt>{m}</dt><dd>{n}</dd></div>)}</dl></>}
    </div></>}
  </div>;
}

/** All of the line at once: the one under the finger stands large, with what was said for it and who made it. */
function Far({ f, z, at, hand, hidden, pic, says, whose, nowOf, onPlay, onPile }: { f: Family; z: Room; /** The one it stood at, kept while it is away. */ at: { current: number | null }; hand: { current: { look: (d: number) => void } | null }; hidden: boolean; pic: (n: LineNode | undefined) => CSSProperties; says: (n: LineNode) => string; whose: (w: Work) => { name: string; face?: string }; nowOf: (id: string) => LineNode; onPlay: (n: LineNode, own: boolean) => void; onPile: (v: number, from: Element | null) => void }): JSX.Element {
  const src = f.from ? f.works.get(f.from.id)! : null, off = src ? 1 : 0, tiles = [...(src ? [src.vs[f.from!.v] ?? src.now] : []), ...f.of.vs], n = tiles.length, lay = useMemo(() => layFar(n, z), [n, z]);
  const made = f.of.kids.map((_, v) => under(f.works, f.of.id, v).length), of = (i: number): number => (i < off ? 0 : made[i - off]!), loud = Math.log(1 + Math.max(1, ...made));
  const [i, setI] = useState(() => Math.min(n - 1, at.current ?? f.of.vs.findIndex((v) => v.current) + off)), [on, setOn] = useState(false), [told, setTold] = useState(i), timer = useRef(0), map = useRef<HTMLDivElement>(null);
  const look = (j: number, pass = false): void => { at.current = j; setI(j); if (!pass) setTold(j); };
  const halt = (): void => { clearTimeout(timer.current); setOn(false); setTold(at.current ?? i); };
  useEffect(() => () => clearTimeout(timer.current), []); useEffect(() => { if (hidden) halt(); }, [hidden]);
  hand.current = { look: (d) => { halt(); look(Math.max(0, Math.min(n - 1, (at.current ?? i) + d))); } };
  /** From the first to the one that plays: the many go by, and the ones others built on stand long enough to be read. */
  const run = (): void => { if (on) { halt(); return; } const stands = standsAt(tiles.map((_, j) => of(j))); let j = 0; setOn(true); const go = (): void => { const s = stands.has(j); look(j, !s); timer.current = window.setTimeout(() => { if (j < n - 1) { j++; go(); } else halt(); }, j < n - 1 ? (s ? 1100 : 110) : 200); }; go(); };
  const point = (e: PointerEvent): void => { const r = map.current!.getBoundingClientRect(), j = tileAt(lay, n, e.clientX - r.left, e.clientY - r.top); if (j !== at.current) { look(j); if (e.pointerType === 'touch') navigator.vibrate?.(4); } };
  const cur = tiles[i]!, tell = tiles[told]!, org = told < off, m = read(tell), who = org ? whose(src!) : null, waits = tell.version === null && !tell.current && !org, p = lay.pic, pile = useRef<HTMLButtonElement>(null);
  return <div className="far" inert={hidden || undefined}>
    <button type="button" className="fp" aria-label="Play" style={{ ...put(p), ...pic(cur) }} onClick={() => { halt(); onPlay(cur, i >= off); }}><span className="tree-play"><LeadPlay />Play</span></button>
    <div className="fw" style={{ left: p.x, top: p.y + p.h + 14, width: p.w, height: lay.cap - 14 }}><div><p>{org ? titleParts(tell.title).name : says(tell)}</p><div className="st">{org ? <><Face {...who!} /><span>{who!.name}</span><span>Original</span></> : <>{m && <Ai app={m.app} />}{m && <span>{[m.name, ...m.levels].join(', ')}</span>}<span>{day(tell.at)}</span></>}</div></div>
      {of(told) > 0 ? <button ref={pile} type="button" className="lay fl" data-wall={String(told - off)} onClick={() => { halt(); onPile(told - off, pile.current!.querySelector('.lie')); }}><span className="lie">{under(f.works, f.of.id, told - off).slice(0, 3).reverse().map((id, j, l) => <i key={id} style={{ ...pic(nowOf(id)), '--j': l.length - 1 - j } as CSSProperties} />)}</span><span className="lt"><b>{num(of(told))}</b>{of(told) === 1 ? 'spin-off' : 'spin-offs'}</span></button> : waits ? <span className="tag"><Lock />Only you</span> : null}</div>
    <div ref={map} className="fm" role="slider" tabIndex={0} aria-label="Versions" aria-valuemin={1} aria-valuemax={n} aria-valuenow={i + 1} style={put(lay.map)} onPointerDown={(e) => { if (!e.isPrimary) return; e.currentTarget.setPointerCapture(e.pointerId); halt(); point(e); }} onPointerMove={(e) => { if (!e.isPrimary || !(e.buttons || e.pointerType === 'mouse')) return; if (on) { if (!e.buttons) return; halt(); } point(e); }}>
      {tiles.map((t, j) => <i key={t.handle} className="fx" data-v={j - off} data-now={j >= off && t.current ? '' : undefined} data-wait={j >= off && t.version === null && !t.current ? '' : undefined} data-src={j < off ? '' : undefined} data-on={j === i ? '' : undefined} style={{ left: (j % lay.c) * (lay.cw + lay.gx), top: Math.floor(j / lay.c) * (lay.cw * 1.25 + lay.gy), width: lay.cw, height: lay.cw * 1.25, scale: swellOf(lay, j, i), ...pic(t) }}>{of(j) > 0 && <b style={{ width: `${Math.round(18 + 82 * Math.log(1 + of(j)) / loud)}%` }} />}</i>)}
    </div>
    <button type="button" className="tree-run tap" onClick={run}>{on ? <Halt /> : <LeadPlay />}<span>From the start</span></button>
  </div>;
}

/** A pile laid out: the versions of a month, or what others made of one version, under it. */
function WallOf({ el, f, z, w, pic, says, whose, onVersion, onWork, onOrder }: { el: { current: HTMLDivElement | null }; f: Family; z: Room; w: Wall; pic: (n: LineNode | undefined) => CSSProperties; says: (n: LineNode) => string; whose: (w: Work) => { name: string; face?: string }; onVersion: (n: LineNode) => void; onWork: (id: string) => void; onOrder: (by: 'loved' | 'new') => void }): JSX.Element {
  const v = w.v === undefined ? undefined : f.of.vs[w.v], ids = useMemo(() => { const l = w.v === undefined ? [] : under(f.works, f.of.id, w.v).map((id) => f.works.get(id)!); return w.by === 'new' ? l.sort((a, b) => (b.now.at ?? 0) - (a.now.at ?? 0)) : l.sort((a, b) => b.likes - a.likes); }, [f, w.v, w.by]);
  const lay = layWall(v ? ids.length : w.b - w.a, z), [n, setN] = useState(lay.cols * 6), all = v ? ids.length : w.b - w.a;
  useLayoutEffect(() => { if (el.current && w.y) el.current.scrollTop = w.y; }, []);
  return <div ref={el} className="wall" style={{ padding: `0 ${lay.pad}px`, '--cols': lay.cols, '--gap': `${lay.gap}px`, '--ch': `${lay.ch}px` } as CSSProperties} onScroll={(e) => { const t = e.currentTarget; w.y = t.scrollTop; if (n < all && t.scrollTop + t.clientHeight * 2 > t.scrollHeight) setN(n + lay.cols * 3); }}>
    {!v ? <div className="wh" data-month=""><h3>{w.name}</h3><span className="by">{many(all, 'version')}</span></div>
      : <><div className="wh" style={{ height: lay.hh }}><button type="button" className="wv" aria-label={`Version ${w.v! + 1}`} style={{ width: Math.round(lay.hh * .8), height: lay.hh }} onClick={() => onVersion(v)}><i className="kp" style={pic(v)} /></button><div><p>{says(v)}</p><h3>{many(all, 'spin-off')}</h3><div className="seg" role="group" aria-label="Order"><button type="button" aria-pressed={w.by !== 'new'} onClick={() => onOrder('loved')}>Loved</button><button type="button" aria-pressed={w.by === 'new'} onClick={() => onOrder('new')}>New</button></div></div></div>
        <Arms arms={lay.arms.map((d) => ({ d, i: 1 }))} W={lay.W} H={36} still /></>}
    <div className="wg" data-seq={v ? undefined : ''}>{v ? ids.slice(0, n).map((o) => { const m = whose(o); return <button key={o.id} type="button" className="wp" data-kid={o.id} onClick={() => onWork(o.id)}><i className="kp" style={pic(o.now)} /><b>{titleParts(o.now.title).name}</b>{!z.small && <em><Face {...m} />{m.name}</em>}<span className="nums"><Heart size={15} /><b>{num(o.likes)}</b></span></button>; })
      : f.of.vs.slice(w.a, Math.min(w.b, w.a + n)).map((o) => <button key={o.handle} type="button" className="wp" onClick={() => onVersion(o)}><i className="kp" style={pic(o)} /><b>{says(o)}</b><span className="by">{day(o.at)}</span></button>)}</div>
  </div>;
}
