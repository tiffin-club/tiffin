import { useEffect, useRef, useState, type CSSProperties, type JSX, type PointerEvent as Press } from 'react';
import { TURNS, layerOf, playedTurning, poseOf, turningOf, type Turning } from './turning.js';
import { clipOf, foldOf } from './fold.js';

/** Each turn's name, shown on its choice (owner 12-13: the name, never a sentence about it). */
const NAMES: Record<Turning, [string, string]> = { push: ['Push', '밀기'], paper: ['Paper', '종이'], cube: ['Cube', '큐브'], fade: ['Fade', '페이드'] };
export const turnName = (t: Turning, ko: boolean): string => NAMES[turningOf(t)][ko ? 1 : 0];

/** The word for the row and its page, in the talk's language. */
export const turnWord = (ko: boolean): string => (ko ? '넘김' : 'Page turn');

/**
 * The turn's own page in the settings (owner 12-13: the six tiles moving in the middle of the profile were too much).
 * The four names to pick from, and two sample cards the finger turns up and down with the turn picked; a pick plays it
 * once. Nothing moves until a finger or a pick moves it.
 */
export function TurnPicker({ on, ko, onPick }: { on: Turning; ko: boolean; onPick: (t: Turning) => void }): JSX.Element {
  return <>
    <div className="pf-seg turn-names" role="radiogroup" aria-label={turnWord(ko)}>
      {TURNS.map((t) => <button key={t} className="tap" type="button" role="radio" aria-checked={on === t} data-turn={t} onClick={() => onPick(t)}>{turnName(t, ko)}</button>)}
    </div>
    <TurnSample kind={on} />
  </>;
}

/** How far a sample turns under the finger past either card, as a page's end gives (swipe.ts). */
const GIVE = .24, SETTLE_MS = 360;
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** Two cards turned by the finger with one turn: p is where the turn stands, 0 the first card on stage, 1 the second. */
export function TurnSample({ kind }: { kind: Turning }): JSX.Element {
  const stage = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 200, h: 280 });
  const [p, setP] = useState(0);
  const [held, setHeld] = useState(false);
  const pRef = useRef(p); pRef.current = p;
  const from = useRef<{ y: number; p: number } | null>(null);
  const tween = useRef(0);
  const played = playedTurning(kind, typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => { const el = stage.current; if (el) setSize({ w: el.clientWidth, h: el.clientHeight }); }, []);
  useEffect(() => () => cancelAnimationFrame(tween.current), []);
  const settle = (to: number): void => {
    cancelAnimationFrame(tween.current);
    const a = pRef.current, t0 = performance.now();
    const step = (now: number): void => { const t = Math.min(1, (now - t0) / SETTLE_MS), e = t * t * (3 - 2 * t); setP(a + (to - a) * e); if (t < 1) tween.current = requestAnimationFrame(step); };
    tween.current = requestAnimationFrame(step);
  };
  // A pick plays the turn once, so the choice is seen.
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } settle(Math.round(pRef.current) === 0 ? 1 : 0); }, [kind]);
  const down = (e: Press<HTMLDivElement>): void => { cancelAnimationFrame(tween.current); from.current = { y: e.clientY, p: Math.round(pRef.current) }; setHeld(true); e.currentTarget.setPointerCapture?.(e.pointerId); };
  const move = (e: Press<HTMLDivElement>): void => { const f = from.current; if (f) setP(clamp(f.p - (e.clientY - f.y) / size.h, -GIVE, 1 + GIVE)); };
  const up = (e: Press<HTMLDivElement>): void => {
    const f = from.current; from.current = null; setHeld(false);
    if (!f) return;
    const d = (f.y - e.clientY) / size.h;
    settle(d > .2 ? 1 : d < -.2 ? 0 : f.p);
  };
  const { w, h } = size, rest = !held && Math.abs(p - Math.round(p)) < 1e-3;
  const cards = [0, 1].map((i) => {
    if (played === 'paper') {
      // The first card is the leaf: it folds away over the second, which lies flat under it.
      if (i === 1) return <div key={i} className="turn-card" data-i={i} style={{ zIndex: 1 }} />;
      const f = foldOf(w, h, clamp(p, 0, 1));
      return <div key={i} className="turn-card" data-i={i} style={{ zIndex: 2, clipPath: clipOf(f.visible) }} />;
    }
    const pose = poseOf(played, i - p, h, rest);
    const style: CSSProperties = { transform: pose.transform, opacity: pose.opacity, zIndex: layerOf(i - Math.round(p)) };
    return <div key={i} className="turn-card" data-i={i} style={style}>{played === 'cube' && <i className="turn-dim" style={{ opacity: pose.dim }} />}</div>;
  });
  const leaf = played === 'paper' && p > 0 && p < 1 ? foldOf(w, h, p) : null;
  return <div className="turn-sample" ref={stage} data-turn={played} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
    {cards}
    {leaf && <div className="turn-flap" style={{ zIndex: 3, clipPath: clipOf(leaf.flap) }} />}
  </div>;
}
