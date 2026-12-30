import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import type { Lie } from './gestures.js';
import { useTwain } from './useTwain.js';

/** The page's own frame, in the reel or in Focus: it is turned where it stands, never put elsewhere, or it would load again. */
const frameOf = (): HTMLElement | null => document.querySelector('.reel .leaf[data-rel="0"] :is(.deck, .slot > .card-live)') ?? document.querySelector('.player-stage iframe[aria-hidden="false"]');

const onSize = (f: () => void): (() => void) => { addEventListener('resize', f); return () => removeEventListener('resize', f); };
/** The screen itself stands upright: only there is a work laid on its side. */
const stands = (): boolean => innerHeight >= innerWidth;

/**
 * A work on its side (gestures.ts): over a phone's or an upright tablet's whole screen, a quarter turn to either side. It follows
 * two fingers, and goes the rest of the way by itself. A phone that turns its own screen as it is turned has done it already: the work
 * stands up in that, or it would lie on its side again. Its frame is laid out as wide as the screen is high only once it lies.
 */
export function useLie({ full, card, may, onFull, onCard }: { /** The work has the whole screen. */ full: boolean; /** It stands in its card, and may go to the whole screen from there. */ card: boolean; /** Two fingers are heard. */ may: boolean; onFull: () => void; onCard: () => void }): { /** The screen lets it lie. */ can: boolean; lie: Lie; turn: (way?: 1 | -1) => void; stand: () => void } {
  const [lie, setLie] = useState<Lie>(0), low = useRef(false), busy = useRef(false), at = useRef(0), can = useSyncExternalStore(onSize, stands), laid = full && can ? lie : 0;
  useEffect(() => { if (!full || !can) { setLie(0); low.current = false; } }, [full, can]);
  // The screen as the app has it: on the home screen the window is reported shorter than it is.
  useEffect(() => { const a = document.querySelector<HTMLElement>('.app'); if (!a) return; const ro = new ResizeObserver(() => { a.style.setProperty('--sw', `${a.clientWidth}px`); a.style.setProperty('--sh', `${a.clientHeight}px`); }); ro.observe(a); return () => ro.disconnect(); }, []);
  const still = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches, small = (): number => innerWidth / innerHeight;
  const pose = (k: number, to: Lie): Keyframe => ({ rotate: `${(laid + (to - laid) * k) * 90}deg`, scale: String(1 - k * (1 - small())) });
  /** Out of its card, `k` of the way to the whole screen: the card grows, and the work turns inside it and always fills it. */
  const grown = (k: number, to: Lie, box: HTMLElement, f: HTMLElement): [Keyframe, Keyframe] => {
    // Laid out as the whole screen has it, it is seen from its top in its card (sidework.ts fromTop), and comes to its middle as it turns.
    const fw = f.offsetWidth, fh = f.offsetHeight, w = box.offsetWidth, h = box.offsetHeight, low = Math.max(0, fh * Math.max(w / fw, h / fh) - h) / 2 * (1 - k), x = box.offsetLeft + w / 2, y = box.offsetTop + h / 2, W = w + (innerWidth - w) * k, H = h + (innerHeight - h) * k, a = Math.PI / 2 * k, s = Math.max((W * Math.cos(a) + H * Math.sin(a)) / fw, (W * Math.sin(a) + H * Math.cos(a)) / fh);
    return [{ transform: `translate(${(innerWidth / 2 - x) * k}px, ${(innerHeight / 2 - y) * k}px) scale(${W / w}, ${H / h})` }, { transformOrigin: '0 0', transform: `translate(${w / 2}px, ${h / 2 + low}px) scale(${w / W}, ${h / H}) rotate(${to * 90 * k}deg) scale(${s}) translate(${-fw / 2}px, ${-fh / 2}px)` }];
  };
  const boxOf = (f: HTMLElement): HTMLElement | null => f.closest('.reel, .player-stage');
  const lean = (k: number, to: Lie): void => {
    at.current = k; const f = frameOf(), a = document.querySelector<HTMLElement>('.app'); if (!f || busy.current) return;
    a?.setAttribute('data-lean', ''); (f as HTMLElement & { leans?: Lie }).leans = to;
    const box = card ? boxOf(f) : null; if (box) { const [b, i] = grown(k, to, box, f); box.style.transform = String(b.transform); f.style.transformOrigin = '0 0'; f.style.transform = String(i.transform); return; }
    const p = pose(k, to); f.style.setProperty('rotate', String(p.rotate)); f.style.setProperty('scale', String(p.scale));
  };
  const settle = async (to: Lie | null): Promise<void> => {
    const f = frameOf() as (HTMLElement & { leans?: Lie }) | null, a = document.querySelector<HTMLElement>('.app'), k = at.current, go = to ?? f?.leans ?? 0; at.current = 0;
    const rests = (): void => { a?.removeAttribute('data-lean'); for (const e of [f, f && boxOf(f)]) for (const s of ['rotate', 'scale', 'transform', 'transform-origin']) e?.style.removeProperty(s); };
    const put = (): void => { if (to === null) return; const down = to !== 0, up = !down && low.current; flushSync(() => { setLie(to); if (down && card) { low.current = true; onFull(); } else if (down) low.current = false; if (up) { low.current = false; onCard(); } }); };
    if (busy.current) return; if (!f || still()) { rests(); put(); return; }
    busy.current = true; a?.setAttribute('data-lean', '');
    const far = low.current && !card && to === 0, ease = 'cubic-bezier(.32, .72, 0, 1)', both = (f1: HTMLElement, k0: number, k1: number, lean: Lie, ms: number): Animation[] => {
      const box = boxOf(f1); if (!box) return []; const steps = Array.from({ length: 13 }, (_, i) => grown(k0 + (k1 - k0) * i / 12, lean, box, f1)), how = { duration: ms, easing: ease, fill: 'forwards' } as const;
      return [box.animate(steps.map(([b]) => b), how), f1.animate(steps.map(([, i]) => i), how)];
    };
    try {
      if (card) { const all = both(f, k, to === null ? 0 : 1, go, to === null ? 240 : 480 * (1 - k * .5)); await Promise.all(all.map((x) => x.finished)); put(); rests(); all.forEach((x) => x.cancel()); return; }
      if (far) { const was = laid; put(); rests(); a?.setAttribute('data-lean', ''); const f1 = frameOf(), all = f1 ? both(f1, 1, 0, was, 480) : []; await Promise.all(all.map((x) => x.finished)); all.forEach((x) => x.cancel()); a?.removeAttribute('data-lean'); return; }
      await f.animate([pose(k, go), pose(to === null ? 0 : 1, go)], { duration: 200, easing: 'cubic-bezier(.3, 0, .6, 1)', fill: 'forwards' }).finished.then((x) => { put(); rests(); x.cancel(); });
      if (to !== null) frameOf()?.animate([{ scale: String(small()) }, { scale: '1' }], { duration: 240, easing: 'cubic-bezier(.32, .72, 0, 1)' });
    } catch { rests(); put(); } finally { busy.current = false; }
  };
  const turn = (way: 1 | -1 = 1): void => { if (can && (full || card)) void settle(laid ? 0 : way); };
  useTwain({ may: () => may && can && !busy.current && (full || card), lie: laid, onLean: lean, onLet: (to) => void settle(to) });
  return { can, lie: laid, turn, stand: () => void settle(0) };
}
