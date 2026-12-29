import { useLayoutEffect, useRef, type JSX } from 'react';
import { backIn, under as under0 } from './setback.js';
import { deviceInsets } from './stage.js';

/** How far along it a finger goes to turn to the next work. */
const TURNS = 48;

/**
 * The work itself, set back (setback.ts): a press on it gives it the screen again, a sweep along it turns to the next work, as ‹ and › do. The
 * page under it hears neither. Only a press begun on it is one: the click of the very tap that set the work back lands here too, and is none.
 * A mouse let go of past the work's side has swept it as a finger has: the press is held until it ends.
 */
export function BackTo({ title, down = false, onBack, onTurn }: { title: string; /** The works go down, as in the reel, not across. */ down?: boolean; onBack: () => void; onTurn: (step: 1 | -1) => void }): JSX.Element {
  const from = useRef<[number, number] | null>(null), press = useRef(false);
  return <button className="back-to" type="button" aria-label={`Back to ${title}`}
    onPointerDown={(e) => { from.current = [e.clientX, e.clientY]; press.current = true; e.currentTarget.setPointerCapture(e.pointerId); }}
    onPointerUp={(e) => { const f = from.current; from.current = null; if (!f) return; const x = e.clientX - f[0], y = e.clientY - f[1], [along, over] = down ? [y, x] : [x, y]; if (Math.abs(along) >= TURNS && Math.abs(along) > Math.abs(over)) { press.current = false; onTurn(along < 0 ? 1 : -1); } }}
    onPointerCancel={() => { from.current = null; press.current = false; }}
    onClick={(e) => { const own = press.current || e.detail === 0; press.current = false; if (own) onBack(); }} />;
}

/** Holds the stage back while `on`, clear of what stands under it (`under`, the first that is there) and beside it; `now` says when either may have changed. */
export function useSetBack(on: boolean, under: string, beside: string | null, now: string): void {
  useLayoutEffect(() => {
    const scene = document.querySelector<HTMLElement>('.scene'), stage = scene?.querySelector<HTMLElement>(':scope > .stage');
    if (!on || !scene || !stage) return;
    const inset = deviceInsets().top;
    const put = (): void => {
      const at = scene.getBoundingClientRect(), tops = [...document.querySelectorAll<HTMLElement>(under)].filter((e) => e.offsetHeight > 0).map((e) => topOf(e) - at.top);
      const rail = beside ? document.querySelector<HTMLElement>(beside) : null, w = stage.offsetWidth, row = stage.querySelector<HTMLElement>('.player-stage, .reel')?.offsetTop ?? 0, h = stage.offsetHeight - row;
      if (!w || !h) return;
      // Back stands in the top corner: the work set back begins under it.
      const head = [...document.querySelectorAll<HTMLElement>('.focus-exit')].filter((e) => e.offsetHeight > 0).map((e) => topOf(e) - at.top + e.offsetHeight + 8);
      const foot = Math.min(h, ...tops), side = rail ? rail.offsetLeft : w, b = under0(backIn({ w, h, top: row ? 0 : inset, foot, side }), Math.max(0, ...head), { w, h, foot, side });
      stage.style.setProperty('--back', `translate(${b.x.toFixed(1)}px, ${(b.y - row * b.s).toFixed(1)}px) scale(${b.s.toFixed(4)})`);
      stage.style.setProperty('--back-s', b.s.toFixed(4));
    };
    let next = 0;
    const soon = (): void => { cancelAnimationFrame(next); next = requestAnimationFrame(put); };
    put();
    const seen = new ResizeObserver(soon), vv = window.visualViewport;
    for (const e of [stage, ...document.querySelectorAll<HTMLElement>(under)]) seen.observe(e);
    addEventListener('resize', soon); vv?.addEventListener('resize', soon); vv?.addEventListener('scroll', soon);
    return () => { cancelAnimationFrame(next); seen.disconnect(); removeEventListener('resize', soon); vv?.removeEventListener('resize', soon); vv?.removeEventListener('scroll', soon); };
  }, [on, under, beside, now]);
}

/** Where it stands with nothing moving it: a box coming in by a transform is measured where it comes to. */
const topOf = (e: HTMLElement): number => { let y = 0, o: HTMLElement | null = e; for (; o; o = o.offsetParent as HTMLElement | null) { y += o.offsetTop; if (getComputedStyle(o).position === 'fixed') break; } return y; };
