import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type JSX, type ReactNode } from 'react';
import type { PageInfo } from './api.js';
import { cornersOf, glide, heldAt, markAt, restsOn, roundOf, slideAt, smallAt, standOf, under, type How, type Stand } from './deck.js';
import { laidEdges, seen, type Lie } from './gestures.js';
import { lieNow } from './stage.js';
import { seatOf } from './sidework.js';
import { softOf } from './glass.js';
import { wheeler } from './turning.js';
import { passTurn } from './useTwain.js';

/*
 * A work of slides (src/page/slides.ts) where it plays: the slide in the middle is the page itself, its neighbours and the small ones
 * below are their pictures. Sideways is always the next slide; up and down stays the next work. How they stand: deck.ts.
 */
export type Slides = NonNullable<PageInfo['slides']>;
export const slideSrc = (p: Pick<PageInfo, 'id' | 'key'>, s: Slides, j: number): string => `/play/${p.id}/assets/tiffin-slide-${j + 1}.jpg?v=${s.v}${p.key ? `&k=${encodeURIComponent(p.key)}` : ''}`;
/** A wide one: on a phone it lies down to have the screen. */
export const broad = (p: { slides?: Slides } | null | undefined): boolean => Boolean(p?.slides && p.slides.w > p.slides.h);

// Which slide of each work stands in the middle: kept while the app is open, and read by what tells of it (Beside.tsx).
const at = new Map<string, number>(), hear = new Set<() => void>();
const onAt = (f: () => void): (() => void) => { hear.add(f); return () => hear.delete(f); };
export const useSlide = (id: string): number => useSyncExternalStore(onAt, () => at.get(id) ?? 0);
/** One slide on or back of the work on the screen; false where that has none. */
let turns: ((d: 1 | -1) => void) | null = null;
export const turnSlide = (d: 1 | -1): boolean => { if (!turns) return false; turns(d); return true; };

type Round = ReturnType<typeof roundOf>;
const readRound = (i: HTMLImageElement): Round => { const c = document.createElement('canvas'); c.width = c.height = 24; const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(i, 0, 0, 24, 24); const s = softOf(i, 0) as HTMLCanvasElement; return roundOf(x.getImageData(0, 0, 24, 24).data, 24, 24, s.getContext('2d')!.getImageData(0, 0, s.width, s.height).data); };
/** The colours round the slide in the middle, from a small copy of its picture. */
export function useRound(p: PageInfo, s: Slides | undefined): Round | null {
  const here = useSlide(p.id), [near, setNear] = useState<Round | null>(null);
  useEffect(() => { if (!s) { setNear(null); return; } const i = new Image(); let on = true; i.onload = () => { if (on) setNear(readRound(i)); }; i.src = slideSrc(p, s, here); return () => { on = false; }; }, [p.id, here, s?.v]);
  return near;
}

const PASS = '.held, .focus-say, .reel-name, .view button, .view-head, .view-said', HINT_MS = 2200;
const typing = (e: EventTarget | null): boolean => e instanceof Element && e.closest('input, textarea, [contenteditable="true"]') !== null;

export function Deck({ p, s, staged, quiet, frame, src, lit, taken, children }: { p: PageInfo; s: Slides; staged: number; quiet: boolean; frame: { current: HTMLIFrameElement | null }; /** The page's address with no number. */ src: string; /** It has drawn itself. */ lit: boolean; /** In the person's hands. */ taken: boolean; children: (src: string) => ReactNode }): JSX.Element {
  const box = useRef<HTMLDivElement>(null), holder = useRef<HTMLDivElement>(null), n = s.n, shape = useRef({ n, w: s.w, h: s.h }); shape.current = { n, w: s.w, h: s.h };
  const here = useSlide(p.id), v = useRef({ p: at.get(p.id) ?? 0, m: 0, e: 0, st: 1, r: [0, 0, 1, 1] as [number, number, number, number], w: 0, h: 0 }), live = useRef(0), shown = useRef(true), run = useRef(0), pose = useRef(0), F = useRef<Stand | null>(null);
  const [mode, setMode] = useState({ full: false, framed: false, side: false, lie: 0 as Lie, small: false }), [hint, setHint] = useState(false), near = useRound(p, s), [pointer] = useState(() => matchMedia('(hover: hover)').matches);
  // Loaded where it stood; from then on it goes by its number alone.
  const start = useMemo(() => at.get(p.id) ?? 0, [src]); useLayoutEffect(() => { live.current = start; shown.current = true; }, [start, src]);
  // How the work stands is the app's to say (App.tsx): read off it, as the frame reads it.
  useLayoutEffect(() => {
    const a = box.current?.closest<HTMLElement>('.app'); if (!a) return;
    const read = (): void => { const framed = a.hasAttribute('data-view'), next = { framed, full: a.hasAttribute('data-reel') && !framed, side: a.hasAttribute('data-side') || matchMedia('(min-width: 700px) and (min-aspect-ratio: 1001/1000)').matches, lie: lieNow(a), small: a.hasAttribute('data-small') }; setMode((m) => (Object.keys(next).every((k) => m[k as keyof typeof m] === next[k as keyof typeof next]) ? m : next)); };
    read(); const mo = new MutationObserver(read); mo.observe(a, { attributes: true, attributeFilter: ['data-reel', 'data-view', 'data-side', 'data-lie', 'data-small', 'data-focus'] }); addEventListener('resize', read);
    return () => { mo.disconnect(); removeEventListener('resize', read); };
  }, []);
  const wide = s.w > s.h, plays = mode.full && (mode.side || mode.lie !== 0 || !wide), sides = mode.side && mode.framed && pointer, unit = mode.side ? 56 : 40;
  const how = (): How => ({ m: v.current.m, e: v.current.e, r: v.current.r, u: 1, st: v.current.st, th: unit });
  /** Everything where it stands now: written straight onto it, every frame. */
  const paint = (): void => {
    const b = box.current, d = shape.current, q = v.current; if (!b || !q.w) return;
    const f = F.current = standOf(d, q.w, q.h, how()), put = (el: HTMLElement | null | undefined, x: number, y: number, k: number, o: number, rad: number): void => { if (!el) return; el.style.visibility = o < .01 ? 'hidden' : ''; if (o < .01) return; el.style.opacity = String(o); el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${k})`; el.style.borderRadius = `${rad}px`; };
    for (let j = 0; j < d.n; j++) {
      const a = slideAt(d, f, j, q.p), big = b.children[j] as HTMLImageElement; if (a.o > 0 && !big.src) big.src = big.dataset.src!; put(big, a.x, a.y, a.k, a.o, a.rad);
      const t = smallAt(d, f, j, q.p), little = b.children[d.n + j] as HTMLImageElement; if (t.o > 0 && !little.src) little.src = little.dataset.src!; put(little, t.x, t.y, t.k, t.o, 6 / t.k);
      const c = markAt(d, f, j, q.p), dot = b.children[2 * d.n + j] as HTMLElement; put(dot, c.x, c.y, c.k / 4, c.o, 4);
    }
    const a = slideAt(d, f, live.current, q.p); put(holder.current, a.x, a.y, a.k, shown.current ? a.o : 0, a.rad);
    b.style.setProperty('--m', String(q.m)); const gap = f.x - f.cw / 2, off = q.m > .5 ? gap - Math.min(gap / 2, 44) : gap - 28; b.style.setProperty('--ax', `${off}px`); b.style.setProperty('--bx', `${2 * f.x - off}px`); b.style.setProperty('--ay', `${f.y}px`);
  };
  const tween = (at: { current: number }, ms: number, step: (k: number) => void, end?: () => void): void => {
    cancelAnimationFrame(at.current); if (!ms || matchMedia('(prefers-reduced-motion: reduce)').matches) { step(1); paint(); end?.(); return; }
    const t0 = performance.now(), go = (t: number): void => { const k = Math.min(1, Math.max(0, (t - t0) / ms)); step(k); paint(); if (k < 1) at.current = requestAnimationFrame(go); else end?.(); }; at.current = requestAnimationFrame(go);
  };
  /** The page goes to the slide in the middle by its number, behind its picture, and comes up once it has drawn it. */
  const bring = (j: number): void => {
    const f = frame.current; if (live.current === j || !f) { live.current = j; paint(); return; }
    live.current = j; shown.current = false; paint();
    try { f.contentWindow?.location.replace(new URL(`${src}#${j + 1}`, location.href).href); } catch { /* it is gone */ }
    window.setTimeout(() => { if (live.current === j) { shown.current = true; paint(); } }, 220);
  };
  const go = (j: number, speed = 0): void => {
    const q = v.current, to = Math.max(0, Math.min(n - 1, j)), from = q.p, far = Math.abs(to - from) > 1.5;
    if (to !== j && Math.abs(from - to) < .001) { const d = Math.sign(j - to); tween(run, 260, (k) => { q.p = to + d * .02 * Math.sin(Math.PI * k); }); return; }
    if (at.get(p.id) !== to) { at.set(p.id, to); for (const f of hear) f(); }
    const run1 = glide(from, to, -speed / (F.current?.pitch || 1)), ms = far ? 420 : 560;
    tween(run, ms, (k) => { q.p = k === 1 ? to : far ? from + (to - from) * (1 - (1 - k) ** 4) : Math.max(0, Math.min(n - 1, run1(k * ms / 1000))); }, () => bring(to));
  };
  const leaf = (d: 1 | -1): void => { setHint(false); go(Math.round(at.get(p.id) ?? 0) + d); };
  // The part of its place it may use: clear of the buttons over it and of the words under it.
  const region = (w: number, h: number): [number, number, number, number] => {
    if (mode.side) { if (mode.full) return [0, 0, w, h]; const z = seatOf(innerWidth, innerHeight, true), a = 28 + z.b + 12; return [z.e, a, z.sheet, z.foot - 8 - a]; }
    const a = box.current?.closest('.app'), r = box.current?.closest('.reel')?.getBoundingClientRect(), top = a?.querySelector('.focus-exit')?.getBoundingClientRect(), foot = a?.querySelector(mode.full ? '.focus-pause' : '.view-play')?.getBoundingClientRect(); if (!r || mode.lie) return [0, 0, w, h];
    const safe = laidEdges({ top: 0, right: 0, bottom: 0, left: 0 }, 0), y = a?.hasAttribute('data-row') ? 0 : mode.full && top ? Math.max(0, 12 + 48 + 8 + (top.top > 12 ? top.top - 12 : 0)) : safe.top, low = foot?.height ? (mode.full ? h - 88 : foot.top - r.top - 4) : h;
    return [0, y, w, Math.max(h * .1, low - y)];
  };
  // The three things over it stand beside it, not on it (styles.css); on a phone held upright they are where they always are.
  useLayoutEffect(() => {
    const a = box.current?.closest<HTMLElement>('.app'); if (!a || !plays || staged !== 0) return; const lies = mode.lie !== 0; if (!lies && !mode.side) return;
    const [w, h] = lies ? [innerHeight, innerWidth] : [innerWidth, innerHeight], e = seatOf(innerWidth, innerHeight, true).e, big = cornersOf(s, w, h, false, lies, e), low = lies ? big : cornersOf(s, w, h, true, false, e), set = { '--dx': big[0], '--dy': big[1], '--lx': low[0], '--ly': low[1] };
    a.dataset.beside = ''; for (const [k, x] of Object.entries(set)) a.style.setProperty(k, `${x}px`);
    return () => { delete a.dataset.beside; for (const k of Object.keys(set)) a.style.removeProperty(k); };
  }, [plays, staged === 0, mode.side, mode.lie, s.w, s.h]);
  const ran = useRef(false);
  useLayoutEffect(() => {
    const b = box.current; if (!b) return;
    const size = (): void => { v.current.w = b.clientWidth; v.current.h = b.clientHeight; };
    const settle = (ms: number): void => {
      size(); const q = v.current, from = { ...q, r: [...q.r] }, to = { m: plays ? 1 : 0, e: plays && hint ? 1 : 0, st: mode.side || (wide && !plays) ? 1 : 0, r: region(q.w, q.h) };
      tween(pose, ms, (k) => { const e = 1 - (1 - k) ** 4, mix = (x: number, y: number): number => x + (y - x) * e; q.m = mix(from.m, to.m); q.e = mix(from.e, to.e); q.st = mix(from.st, to.st); q.r = to.r.map((x, i) => mix(from.r[i]!, x)) as typeof q.r; });
    };
    settle(ran.current ? (mode.lie !== 0 ? 0 : 420) : 0); ran.current = true;
    // What stands under it comes up a moment later than it.
    const late = window.setTimeout(() => { const [, y, , h] = region(b.clientWidth, b.clientHeight), [, a, , c] = v.current.r; if (Math.abs(y - a) + Math.abs(h - c) > 1) settle(240); }, 480);
    const ro = new ResizeObserver(() => settle(0)); ro.observe(b); return () => { clearTimeout(late); ro.disconnect(); };
  }, [plays, hint, mode.side, mode.full, mode.framed, mode.lie, wide, s.v]);
  useEffect(() => () => { cancelAnimationFrame(run.current); cancelAnimationFrame(pose.current); }, []);
  useEffect(() => { const j = at.get(p.id) ?? 0; if (lit && j !== live.current) bring(j); else paint(); }, [lit]);
  // The same work may stand beside itself, where there are few: each goes with the one that is turned.
  useEffect(() => { if (staged === 0 || at.get(p.id) === undefined || v.current.p === here) return; cancelAnimationFrame(run.current); v.current.p = here; if (lit) bring(here); else paint(); }, [here, staged]);
  // Alone on the screen it steps back for a moment, so that there being more is seen; and again as its controls come up.
  const alone = plays && staged === 0; useEffect(() => { setHint(alone); }, [alone, mode.lie]);
  useEffect(() => { if (alone && !mode.small) setHint(true); }, [mode.small]);
  useEffect(() => { if (!hint) return; const t = window.setTimeout(() => setHint(false), HINT_MS); return () => clearTimeout(t); }, [hint]);
  // Its colour, from a small copy of the picture in the middle.
  // The hand, the wheel and the keys, on the work that is on the screen.
  const now = useRef({ plays, mode, go, leaf }); now.current = { plays, mode, go, leaf };
  useEffect(() => {
    const b = box.current; if (!b || staged !== 0 || quiet || taken) return;
    const mine = (d: 1 | -1): void => now.current.leaf(d); turns = mine;
    type Hand = { id: number; el: Element; at: readonly [number, number]; x: number; y: number; way: 'none' | 'on'; tap: number | null; p0: number; trail: [number, number][] }; let q: Hand | null = null, took = false, own = false;
    const slot = b.closest('.slot')!, point = (e: PointerEvent): [number, number] => {
      const r = b.getBoundingClientRect(), l = lieNow(b), [x, y] = seen([e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2], l); return [x + v.current.w / 2, y + v.current.h / 2];
    };
    const down = (e: PointerEvent): void => {
      if (!e.isTrusted || !e.isPrimary || e.button || !(e.target instanceof Element)) return; took = false; q = null;
      const card = e.target.closest('.card') !== null && slot.contains(e.target); if (!card && !e.target.closest(PASS)) return; if (!card && e.pointerType !== 'touch') return;
      const [x, y] = point(e), { plays, mode } = now.current, o = at.get(p.id) ?? 0; let tap: number | null = null;
      if (card && F.current) { const hit = under(shape.current, F.current, v.current.p, x, y), part = x / v.current.w; if (plays && (part < .25 || part > .75)) tap = o + (part < .5 ? -1 : 1); else if (hit && (hit.j !== o || hit.small)) tap = hit.j; else if (plays && mode.side && e.pointerType === 'mouse') tap = null; }
      q = { id: e.pointerId, el: e.target, at: [e.clientX, e.clientY], x, y, way: 'none', tap, p0: 0, trail: [] }; if (tap !== null) { e.stopPropagation(); e.preventDefault(); }
    };
    const move = (e: PointerEvent): void => {
      if (!q || e.pointerId !== q.id || !e.isTrusted) return; const [x, y] = point(e), dx = x - q.x, dy = y - q.y;
      if (q.way === 'none') {
        if (Math.hypot(dx, dy) <= 10) return;
        if (Math.abs(dy) >= Math.abs(dx)) { const h = q; q = null; if (h.tap !== null) passTurn(h.el, h.id, ...h.at); return; }
        const off = { pointerId: q.id, isPrimary: true, bubbles: true, pointerType: e.pointerType }; own = true; q.el.dispatchEvent(new PointerEvent('pointercancel', off)); document.querySelector('.reel .leaves')?.dispatchEvent(new PointerEvent('pointercancel', off)); own = false;
        cancelAnimationFrame(run.current); q.way = 'on'; took = true; q.p0 = v.current.p; q.x = x; setHint(false); try { b.setPointerCapture(q.id); } catch { /* the finger is gone */ } return;
      }
      e.stopPropagation(); q.trail.push([x, e.timeStamp]); while (q.trail.length > 2 && e.timeStamp - q.trail[0]![1] > 90) q.trail.shift();
      v.current.p = heldAt(n, q.p0 - (x - q.x) / (F.current?.pitch || 1)); paint();
    };
    const up = (e: PointerEvent): void => {
      const h = q; if (own || !h || e.pointerId !== h.id || (e.type === 'pointercancel' && !e.isTrusted)) return; const ok = e.type === 'pointerup' && e.isTrusted; q = null;
      if (h.way === 'on') { const a = h.trail[0], z = h.trail.at(-1), speed = ok && a && z ? (z[0] - a[0]) / Math.max(16, z[1] - a[1]) * 1000 : 0; now.current.go(ok ? restsOn(n, h.p0, v.current.p, speed) : Math.round(h.p0), speed); return; }
      if (h.tap !== null && ok) { e.stopPropagation(); setHint(false); now.current.go(h.tap); }
    };
    const click = (e: MouseEvent): void => { if (took && e.detail) { took = false; e.stopPropagation(); e.preventDefault(); } };
    const roll = wheeler(), wheel = (e: WheelEvent): void => { if (e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY) || !(e.target instanceof Element) || !e.target.closest('.reel')) return; e.preventDefault(); e.stopPropagation(); const d = roll(e.deltaX, e.timeStamp); if (d) now.current.leaf(d); };
    const key = (e: KeyboardEvent): void => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d || e.metaKey || e.ctrlKey || e.altKey || typing(e.target) || (e.target instanceof Element && e.target.closest('[role="listbox"], [role="slider"], [role="dialog"], .bs-hand, .beside [tabindex]'))) return; e.preventDefault(); e.stopImmediatePropagation(); now.current.leaf(d); };
    const o = { capture: true, passive: false } as const;
    addEventListener('pointerdown', down, true); addEventListener('pointermove', move, true); addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true); addEventListener('click', click, true); addEventListener('wheel', wheel, o); addEventListener('keydown', key, true);
    return () => { if (turns === mine) turns = null; removeEventListener('pointerdown', down, true); removeEventListener('pointermove', move, true); removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true); removeEventListener('click', click, true); removeEventListener('wheel', wheel, o); removeEventListener('keydown', key, true); };
  }, [staged, quiet, taken, p.id, n]);
  const arrows = sides || (plays && (hint || (mode.side && !mode.small))), light = plays ? near?.fullInk : near?.ink;
  return <div className="deck" ref={box} data-plays={plays ? '' : undefined} data-broad={wide ? '' : undefined} style={{ '--tray': near?.tray, '--round': near?.full, '--dk': light, '--dw': `${s.w}px`, '--dh': `${s.h}px` } as CSSProperties}>
    {Array.from({ length: n }, (_, j) => <img key={`a${j}`} className="deck-one" data-src={slideSrc(p, s, j)} alt="" draggable={false} style={{ visibility: 'hidden' }} />)}
    {Array.from({ length: n }, (_, j) => <img key={`b${j}`} className="deck-one" data-src={slideSrc(p, s, j)} alt="" draggable={false} style={{ visibility: 'hidden' }} />)}
    {Array.from({ length: n }, (_, j) => <i key={`c${j}`} className="deck-dot" aria-hidden="true" style={{ visibility: 'hidden' }} />)}
    <div className="deck-live" ref={holder}>{children(`${src}#${start + 1}`)}</div>
    {staged === 0 && !quiet && arrows && ([-1, 1] as const).map((d) => (here + d >= 0 && here + d < n ? <button key={d} className="deck-arrow" type="button" data-d={d} aria-label={d < 0 ? 'Previous slide' : 'Next slide'} onClick={() => leaf(d)}><svg viewBox="0 0 24 48" aria-hidden="true"><path d={d < 0 ? 'M18 6 6 24l12 18' : 'm6 6 12 18L6 42'} /></svg></button> : null))}
    {staged === 0 && <span className="tk-sr" role="status">{`${here + 1} / ${n}`}</span>}
  </div>;
}

/** On a list it is seen as what it is: a card, and the edges of the next. */
export function DeckFace({ p, s, on }: { p: Pick<PageInfo, 'id' | 'key' | 'color'>; s: Slides; /** Large, over what the work is: this one in the middle, and marks under it. */ on?: number }): JSX.Element {
  const box = useRef<HTMLSpanElement>(null), [size, setSize] = useState<[number, number]>([0, 0]), [near, setNear] = useState<Round>();
  useLayoutEffect(() => { const b = box.current; if (!b) return; const ro = new ResizeObserver(() => setSize([b.clientWidth, b.clientHeight])); ro.observe(b); setSize([b.clientWidth, b.clientHeight]); return () => ro.disconnect(); }, []);
  const [w, h] = size, wide = s.w > s.h, d = { n: s.n, w: s.w, h: s.h }, F = w ? standOf(d, w, h, { m: 0, e: 0, r: [0, 0, w, h], u: on === undefined ? 2.1 * w / 800 : 1, st: wide && on === undefined ? 1 : 0, th: 40 }) : null, m0 = on ?? 0, i0 = Math.max(0, Math.min(s.n - 10, m0 - 5));
  const one = (j: number, a: { x: number; y: number; k: number; o: number }, rad: number, key: string): JSX.Element | null => (a.o < .01 ? null : <img key={key} className="deck-one" src={slideSrc(p, s, j)} alt="" loading="lazy" draggable={false} onLoad={key !== `a${m0}` ? undefined : (e) => setNear(readRound(e.currentTarget))} style={{ opacity: a.o, transform: `translate(${a.x}px, ${a.y}px) translate(-50%, -50%) scale(${a.k})`, borderRadius: rad }} />);
  return <span className="deck" ref={box} aria-hidden="true" style={{ '--tray': near?.tray ?? p.color, '--dk': near?.ink, '--dw': `${s.w}px`, '--dh': `${s.h}px` } as CSSProperties}>
    {F && Array.from({ length: Math.min(s.n, 10) }, (_, i) => { const j = i0 + i, a = slideAt(d, F, j, m0), t = smallAt(d, F, j, m0), m = markAt(d, F, j, m0); return [Math.abs(j - m0) < 2 ? one(j, a, a.rad, `a${j}`) : null, one(j, t, 6 * F.u / t.k, `b${j}`), m.o > .01 ? <i key={`c${j}`} className="deck-dot" style={{ opacity: m.o, transform: `translate(${m.x}px, ${m.y}px) translate(-50%, -50%) scale(${m.k / 4})` }} /> : null]; })}
  </span>;
}
