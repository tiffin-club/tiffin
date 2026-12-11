import { useEffect, useLayoutEffect, useRef, type JSX, type ReactNode } from 'react';
import { boxOf } from './Gallery.js';
import { holdOf, IDENTITY, landOn, lets, poseCss, progressOf, type Hand, type Pose } from './stow.js';

/** How the page flies between its card and the whole stage, in ms: a wide, calm curve like the cube's. */
const FLY = 380, BACK = 300;
const EASE = 'cubic-bezier(.22, 1, .36, 1)';

/** What a page opened over the gallery is handed: the finger's fold back, as the bridge tells a drag (stow.ts). */
export type Stow = { drag: (m: Hand) => void; release: (m: Hand) => void };

/**
 * A page opened over Mine's gallery (stow.ts). It comes out of its card and covers the stage; folded back it follows the
 * finger, grows small and round, and lands in the card of the page then on stage (the person may have turned on since,
 * so that card is scrolled into view first). The gallery lies under it all the while and keeps its place. `leave` counts the
 * folds a key asks for. Where motion is reduced it simply is, then isn't.
 */
export function Opened({ from, pageId, leave, onFold, onGone, children }: { from: { x: number; y: number; w: number; h: number } | null; pageId: string; leave: number; /** The page has begun to shrink into its card (the gallery is the floor in view again), or has come back whole. */ onFold: (on: boolean) => void; onGone: () => void; children: (stow: Stow) => ReactNode }): JSX.Element {
  const el = useRef<HTMLDivElement>(null);
  const pose = useRef<Pose>(IDENTITY);
  const anim = useRef<Animation | null>(null);
  const leaving = useRef(false);
  const folding = useRef(false);
  const fold = (on: boolean): void => { if (folding.current !== on) { folding.current = on; onFold(on); } };
  const asked = useRef(leave);
  const still = useRef(matchMedia('(prefers-reduced-motion: reduce)').matches);
  const size = (): { w: number; h: number } => ({ w: el.current?.offsetWidth ?? innerWidth, h: el.current?.offsetHeight ?? innerHeight });
  const put = (p: Pose): void => { pose.current = p; const e = el.current; if (e) { const c = poseCss(p); e.style.transform = p === IDENTITY ? '' : c.transform; e.style.borderRadius = p === IDENTITY ? '' : c.borderRadius; } };
  /** Flies from where the page is to `to`, then `then`. */
  const fly = (to: Pose, ms: number, then: () => void): void => {
    const e = el.current;
    anim.current?.cancel(); anim.current = null;
    if (!e) return;
    if (still.current) { put(to); then(); return; }
    const a = e.animate([poseCss(pose.current), poseCss(to)], { duration: ms, easing: EASE, fill: 'forwards' });
    anim.current = a;
    a.finished.then(() => { if (anim.current !== a) return; anim.current = null; put(to); a.cancel(); then(); }, () => undefined);
  };
  /** Folds back into the card of the page on stage; where there is none to land in, it is simply gone. */
  const stow = (): void => {
    const e = el.current, face = e?.parentElement;
    if (!e || !face || leaving.current) return;
    leaving.current = true; e.style.pointerEvents = 'none'; fold(true);
    const card = face.querySelector(`.gallery [data-page="${CSS.escape(pageId)}"]`);
    card?.scrollIntoView({ block: 'nearest' });
    if (!card) { onGone(); return; }
    fly(landOn(boxOf(card, face), size()), FLY, onGone);
  };
  useLayoutEffect(() => {
    if (from) { put(landOn(from, size())); fly(IDENTITY, FLY, () => undefined); }
    return () => { anim.current?.cancel(); };
  }, []);
  useEffect(() => { if (leave !== asked.current) { asked.current = leave; stow(); } }, [leave]);
  const hand: Stow = {
    drag: (m) => { if (leaving.current) return; anim.current?.cancel(); anim.current = null; put(holdOf(m, size())); fold(progressOf(m, size()) > .15); },
    release: (m) => { if (leaving.current) return; if (lets(m, size()) === 'stow') stow(); else fly(IDENTITY, BACK, () => { put(IDENTITY); fold(false); }); },
  };
  return <div className="opened" ref={el}>{children(hand)}</div>;
}
