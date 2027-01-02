import { useEffect, useRef } from 'react';
import { HELD_MS } from './Door.js';
import { levels } from './Sound.js';
import { layDepth, laysDown, pinched, sweepOf, turnsTo, type Lie, type Point, type Two } from './gestures.js';

/** The two fingers over the work (gestures.ts). While both are down nothing else hears them, and what the first had begun lets go. */
export function useTwain(on: { may: () => boolean; lie: Lie; /** How far it is turned under the hand, and to which side; null once let go. */ onLean: (k: number, to: Lie) => void; onLet: (to: Lie | null) => void }): void {
  const now = useRef(on); now.current = on;
  useEffect(() => {
    const P = new Map<number, Point>(); let live: 'no' | 'on' | 'over' = 'no', from: Two | null = null, way: { to: Lie; sg: 1 | -1; axis: 0 | 1; at: number } | null = null, k = 0, trail: [number, number][] = [];
    const pair = (): Two => [...P.values()].slice(0, 2) as unknown as Two, mid = (axis: 0 | 1): number => { const [a, b] = pair(); return (a[axis] + b[axis]) / 2; };
    const stop = (ok: boolean): void => {
      if (live !== 'on') return; live = 'over';
      const q = way; way = null; if (!q) return;
      const a = trail[0], z = trail.at(-1), v = a && z ? (z[0] - a[0]) / Math.max(16, z[1] - a[1]) * 1000 * q.sg : 0;
      now.current.onLet(ok && laysDown(k, v) ? q.to : null);
    };
    let first: EventTarget | null = null;
    const down = (e: PointerEvent): void => {
      if (e.pointerType !== 'touch') return;
      if (e.isPrimary) { P.clear(); live = 'no'; first = e.target; }
      P.set(e.pointerId, [e.clientX, e.clientY]);
      if (live !== 'no') { e.stopPropagation(); stop(false); return; }
      if (P.size !== 2 || !now.current.may() || !(e.target instanceof Element) || e.target.closest('iframe')) return;
      e.stopPropagation(); live = 'on'; way = null; k = 0; trail = []; from = pair();
      const id = [...P.keys()][0]!; first?.dispatchEvent(new PointerEvent('pointercancel', { pointerId: id, isPrimary: true, bubbles: true, pointerType: 'touch' }));
    };
    const move = (e: PointerEvent): void => {
      if (!P.has(e.pointerId) || !e.isTrusted) return; P.set(e.pointerId, [e.clientX, e.clientY]);
      if (live === 'no') return; e.stopPropagation(); if (live !== 'on' || !from || P.size !== 2) return;
      if (!way) {
        const s = sweepOf(from, pair(), now.current.lie);
        if (s.is === 'no') { live = 'over'; return; } if (s.is === 'wait') return;
        way = { to: now.current.lie ? 0 : turnsTo(s.way, (from[0][1] + from[1][1]) / 2, innerHeight / 2), sg: s.way, axis: s.axis, at: s.at };
      }
      if (pinched(from, pair())) { stop(false); return; }
      const at = mid(way.axis); trail.push([at, e.timeStamp]); while (trail.length > 2 && e.timeStamp - trail[0]![1] > 90) trail.shift();
      k = layDepth((at - way.at) * way.sg, innerWidth); now.current.onLean(k, way.to);
    };
    const up = (e: PointerEvent): void => { if (!e.isTrusted || !P.delete(e.pointerId) || live === 'no') return; e.stopPropagation(); stop(e.type === 'pointerup'); if (!P.size) window.setTimeout(() => { if (!P.size) live = 'no'; }); };
    // A press that was the first of two is no press.
    const click = (e: MouseEvent): void => { if (live !== 'no' && e.detail) { e.stopPropagation(); e.preventDefault(); } };
    addEventListener('pointerdown', down, true); addEventListener('pointermove', move, true); addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true); addEventListener('click', click, true);
    return () => { removeEventListener('pointerdown', down, true); removeEventListener('pointermove', move, true); removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true); removeEventListener('click', click, true); };
  }, []);
}

/** Hands a finger that is down on this to the work's own turning, from where it came down. */
export function passTurn(el: Element, id: number, x: number, y: number): void {
  const leaves = document.querySelector<HTMLElement>('.reel .leaves'); if (!leaves) return;
  const as = { pointerId: id, isPrimary: true, bubbles: true, cancelable: true, pointerType: 'touch', button: 0 };
  el.dispatchEvent(new PointerEvent('pointercancel', as)); leaves.dispatchEvent(new PointerEvent('pointerdown', { ...as, clientX: x, clientY: y }));
  try { leaves.setPointerCapture(id); } catch { /* the finger is gone */ }
}

/** A swipe that begins on a name, on words, on a button over the work or on the bare ground beside it is the work's from ten pixels on: what was under the finger lets go, and the work turns. A finger that rested on the way to say what to change is speaking (Door.tsx), and stays that button's. */
export function usePassTurn(over: string | null): void {
  useEffect(() => {
    if (!over) return;
    let q: { el: Element; id: number; x: number; y: number; till: number; /** Not Sound's own (Sound.tsx `takes`). */ mine?: boolean } | null = null, taken = false;
    const down = (e: PointerEvent): void => { taken = false; const el = e.isPrimary && !e.button && e.pointerType === 'touch' && e.target instanceof Element ? e.target.closest(over) ?? (e.target.matches('.face') ? e.target : null) : null; q = el ? { el: e.target as Element, id: e.pointerId, x: e.clientX, y: e.clientY, till: el.matches('.focus-say') ? e.timeStamp + HELD_MS : Infinity } : null; };
    const move = (e: PointerEvent): void => {
      if (!q || e.pointerId !== q.id) return;
      if (!q.mine) { const l = levels(q.el, e.clientX - q.x, e.clientY - q.y); if (l === null) return; if (l) { q = null; return; } q.mine = true; }
      if (Math.hypot(e.clientX - q.x, e.clientY - q.y) <= 10) return;
      const p = q; q = null; if (e.timeStamp > p.till) return; taken = true; passTurn(p.el, p.id, p.x, p.y);
    };
    const end = (): void => { q = null; }, click = (e: MouseEvent): void => { if (taken && e.detail) { taken = false; e.stopPropagation(); e.preventDefault(); } };
    addEventListener('pointerdown', down, true); addEventListener('pointermove', move, true); addEventListener('pointerup', end, true); addEventListener('click', click, true);
    return () => { removeEventListener('pointerdown', down, true); removeEventListener('pointermove', move, true); removeEventListener('pointerup', end, true); removeEventListener('click', click, true); };
  }, [over]);
}
