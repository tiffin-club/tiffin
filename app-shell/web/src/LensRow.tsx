import { type JSX, type ReactNode, useEffect, useLayoutEffect, useRef } from 'react';
import { apart, frame, goesRound, held as heldAt, lands, LENS, rolls, tile, under } from './lens.js';
import type { Way } from './motion.js';

export interface Pick { id: string; name: string; /** What it is called to one who does not see it. */ said: string; on: boolean; cover: ReactNode; number?: ReactNode; pick: () => void }
const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * One way to ask, as pictures that go under a frame which stays where it is (lens.ts). The one in the frame is what is asked for: by a drag,
 * the wheel, the arrow keys, or a press on a picture; a press on the one that is there goes back to the first.
 */
export function LensRow({ picks }: { picks: Pick[] }): JSX.Element {
  // The row keeps the pictures it opened with: one whose works are gone stands there with none.
  const ids = useRef(picks.map((p) => p.id)), list = ids.current.map((id) => picks.find((p) => p.id === id) ?? null), n = list.length, now = useRef(list); now.current = list;
  const box = useRef<HTMLDivElement>(null), first = Math.max(0, list.findIndex((p) => p?.on)), st = useRef({ p: first, v: 0, to: first, at: first, set: first, hold: false, wait: 0, raf: 0, idle: 0, turn: 0 }), skip = useRef(false);
  const tiles = (): HTMLElement[] => [...box.current!.querySelectorAll<HTMLElement>('.tl')];
  const pick = (i: number): void => { const s = st.current; clearTimeout(s.wait); if (s.set === i) return; s.set = i; now.current[i]?.pick(); };
  const draw = (): void => {
    const s = st.current, f = frame(s.p); if (!box.current) return;
    tiles().forEach((e, i) => { const t = tile(apart(i, s.p, n), n); e.style.transform = `translateX(${t.x.toFixed(2)}px)`; e.style.opacity = t.seen.toFixed(3); e.style.visibility = t.seen ? '' : 'hidden'; e.style.setProperty('--k', t.scale.toFixed(4)); e.style.setProperty('--o', t.near.toFixed(3)); });
    (box.current.firstElementChild as HTMLElement).style.transform = `translateX(${f.x.toFixed(2)}px) scale(${f.w.toFixed(4)}, ${f.h.toFixed(4)})`;
    const i = under(s.p, n); if (i === s.at) return; s.at = i; navigator.vibrate?.(LENS.tick); if (s.hold) { clearTimeout(s.wait); s.wait = window.setTimeout(() => pick(i), LENS.hold); }
  };
  /** On to place `to`, with the speed the finger left it. */
  const go = (to: number, v = 0): void => {
    const s = st.current; cancelAnimationFrame(s.raf); s.hold = false; s.to = to; pick(under(to, n)); if (calm()) { s.p = to; s.v = 0; return draw(); }
    const way: Way = rolls(s.p, to, v || s.v), from = performance.now(), step = (t: number): void => { const ms = Math.max(0, t - from); if (ms >= LENS.ms) { s.p = goesRound(n) ? under(to, n) : to; s.to = s.p; s.v = 0; s.raf = 0; return draw(); } s.p = way.at(ms); s.v = way.speed(ms); draw(); s.raf = requestAnimationFrame(step); };
    s.raf = requestAnimationFrame(step);
  };
  const near = (i: number): number => { const s = st.current; return goesRound(n) ? Math.round(s.p + apart(i, s.p, n)) : i; };
  const take = (): void => { const s = st.current; cancelAnimationFrame(s.raf); s.raf = 0; s.hold = true; s.v = 0; };
  const move = (q: number): void => { st.current.p = heldAt(q, n); draw(); };
  useLayoutEffect(() => {
    draw(); if (calm()) return;
    tiles().forEach((e, i) => { const d = apart(i, st.current.p, n); e.firstElementChild!.animate([{ opacity: 0, translate: `${Math.sign(d) * 14}px 0` }, { opacity: 1, translate: '0 0' }], { duration: 260, delay: 60 + 26 * Math.min(5, Math.abs(d)), easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'backwards' }); });
  }, []);
  // Asked for from elsewhere (Clear): the row goes there by itself.
  const on = list.findIndex((p) => p?.on);
  useEffect(() => { const s = st.current; if (on >= 0 && on !== s.set && !s.hold) { s.set = on; go(near(on)); } }, [on]);
  useEffect(() => {
    const e = box.current!; let g: { id: number; x: number; q: number; now: number; on: boolean; s: [number, number][] } | null = null;
    const down = (v: PointerEvent): void => { if (!v.button) g = { id: v.pointerId, x: v.clientX, q: st.current.p, now: st.current.p, on: false, s: [[v.clientX, v.timeStamp]] }; };
    const drag = (v: PointerEvent): void => {
      if (!g || v.pointerId !== g.id) return;
      if (!g.on) { if (Math.abs(v.clientX - g.x) < 5) return; g.on = skip.current = true; g.x = v.clientX; g.q = st.current.p; e.setPointerCapture(g.id); }
      take(); g.s.push([v.clientX, v.timeStamp]); while (g.s.length > 2 && v.timeStamp - g.s[0]![1] > 80) g.s.shift(); g.now = g.q - (v.clientX - g.x) / LENS.pitch; move(g.now);
    };
    const up = (v: PointerEvent): void => {
      const q = g; if (q && v.pointerId !== q.id) return; g = null; if (!q?.on) return; setTimeout(() => { skip.current = false; }, 60);
      const a = q.s[0]!, z = q.s.at(-1)!, speed = v.type !== 'pointerup' || v.timeStamp - z[1] > 60 ? 0 : -(z[0] - a[0]) / Math.max(16, z[1] - a[1]) * 1000 / LENS.pitch; go(lands(q.now, speed, n), speed * .6);
    };
    const wheel = (v: WheelEvent): void => {
      if (v.ctrlKey) return; v.preventDefault(); v.stopPropagation(); const s = st.current; if (!s.hold) { take(); s.turn = s.p; }
      s.turn += (Math.abs(v.deltaX) > Math.abs(v.deltaY) ? v.deltaX : v.deltaY) / 110; if (!goesRound(n)) s.turn = Math.max(-.6, Math.min(n - .4, s.turn)); move(s.turn); clearTimeout(s.idle); s.idle = window.setTimeout(() => { if (s.hold) go(lands(s.turn, 0, n)); }, 110);
    };
    e.addEventListener('pointerdown', down); e.addEventListener('pointermove', drag); e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up); e.addEventListener('wheel', wheel, { passive: false });
    return () => { const s = st.current; cancelAnimationFrame(s.raf); clearTimeout(s.wait); clearTimeout(s.idle); if (s.hold) pick(s.at); e.removeEventListener('pointerdown', down); e.removeEventListener('pointermove', drag); e.removeEventListener('pointerup', up); e.removeEventListener('pointercancel', up); e.removeEventListener('wheel', wheel); };
  }, []);
  const press = (i: number): void => { if (skip.current) return; go(near(st.current.set === i && i && !ids.current[0]!.startsWith('size') ? 0 : i)); };
  return <div className="ts" role="group" ref={box} onKeyDown={(e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key], s = st.current; if (!d || s.hold) return; e.preventDefault(); const to = lands(s.to + d, 0, n); go(to); tiles()[under(to, n)]?.focus({ preventScroll: true }); }}>
    <i aria-hidden="true" />
    <div className="ts-row">{list.map((p, i) => <button key={ids.current[i]} className="tl" type="button" aria-pressed={!!p?.on} aria-label={p?.said} onClick={() => press(i)}>{p?.cover ?? <span className="tl-im" />}<b>{p?.name}</b><em>{p?.number}</em></button>)}</div>
  </div>;
}
