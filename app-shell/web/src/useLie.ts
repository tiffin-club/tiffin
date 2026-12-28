import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Lie } from './gestures.js';
import { useTwain } from './useTwain.js';

/** The page's own frame, in the reel or in Focus: it is turned where it stands, never put elsewhere, or it would load again. */
const frameOf = (): HTMLElement | null => document.querySelector('.reel .leaf[data-rel="0"] :is(.deck, .slot > .card-live)') ?? document.querySelector('.player-stage iframe[aria-hidden="false"]');

/**
 * A work on its side (gestures.ts): over a phone's or an upright tablet's whole screen, a quarter turn to either side. It follows
 * two fingers, and goes the rest of the way by itself. Its frame is laid out as wide as the screen is high only once it lies.
 */
export function useLie({ full, card, may, onFull, onCard }: { /** The work has the whole screen. */ full: boolean; /** It stands in its card, and may go to the whole screen from there. */ card: boolean; /** Two fingers are heard. */ may: boolean; onFull: () => void; onCard: () => void }): { lie: Lie; turn: (way?: 1 | -1) => void; stand: () => void } {
  const [lie, setLie] = useState<Lie>(0), low = useRef(false), busy = useRef(false), at = useRef(0), laid = full ? lie : 0;
  useEffect(() => { if (!full) { setLie(0); low.current = false; } }, [full]);
  // The screen as the app has it: on the home screen the window is reported shorter than it is.
  useEffect(() => { const a = document.querySelector<HTMLElement>('.app'); if (!a) return; const ro = new ResizeObserver(() => { a.style.setProperty('--sw', `${a.clientWidth}px`); a.style.setProperty('--sh', `${a.clientHeight}px`); }); ro.observe(a); return () => ro.disconnect(); }, []);
  const still = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches, small = (): number => innerWidth / innerHeight;
  const pose = (k: number, to: Lie): Keyframe => ({ rotate: `${(laid + (to - laid) * k) * 90}deg`, scale: String(1 - k * (1 - small())) });
  const lean = (k: number, to: Lie): void => {
    at.current = k; const f = frameOf(), a = document.querySelector<HTMLElement>('.app'); if (!f || busy.current) return;
    a?.setAttribute('data-lean', ''); const p = pose(k, to); f.style.setProperty('rotate', String(p.rotate)); f.style.setProperty('scale', String(p.scale)); (f as HTMLElement & { leans?: Lie }).leans = to;
  };
  const settle = async (to: Lie | null): Promise<void> => {
    const f = frameOf() as (HTMLElement & { leans?: Lie }) | null, a = document.querySelector<HTMLElement>('.app'), k = at.current, go = to ?? f?.leans ?? 0; at.current = 0;
    const rests = (): void => { a?.removeAttribute('data-lean'); f?.style.removeProperty('rotate'); f?.style.removeProperty('scale'); };
    const put = (): void => { if (to === null) return; const down = to !== 0, up = !down && low.current; flushSync(() => { setLie(to); if (down && card) { low.current = true; onFull(); } else if (down) low.current = false; if (up) { low.current = false; onCard(); } }); };
    if (busy.current) return; if (!f || still()) { rests(); put(); return; }
    busy.current = true; a?.setAttribute('data-lean', '');
    try {
      await f.animate([pose(k, go), pose(to === null ? 0 : 1, go)], { duration: 200, easing: 'cubic-bezier(.3, 0, .6, 1)', fill: 'forwards' }).finished.then((x) => { put(); rests(); x.cancel(); });
      if (to !== null) frameOf()?.animate([{ scale: String(small()) }, { scale: '1' }], { duration: 240, easing: 'cubic-bezier(.32, .72, 0, 1)' });
    } catch { rests(); put(); } finally { busy.current = false; }
  };
  const turn = (way: 1 | -1 = 1): void => { if (full || card) void settle(laid ? 0 : way); };
  useTwain({ may: () => may && !busy.current && (full || card), lie: laid, onLean: lean, onLet: (to) => void settle(to) });
  return { lie: laid, turn, stand: () => void settle(0) };
}
