import { useEffect, useRef, useState, type JSX } from 'react';
import { Back, Camera, FromStart, PlayMark } from './icons.js';
import { backCloses } from './opener.js';

/*
 * The pause screen of a work over the screen (owner 12-23: Escape opens it, as in a game). The work stands behind a veil, on the
 * frame it was at (the bridge's `stand`), and goes on from there. Play, or a tap beside the words, goes on; Escape and back leave it for its own screen, as Back does (owner 01-02). More and the AI stand over
 * it as they stood (App.tsx).
 */

/** The button a key goes to, round and round; null, the key is not the menu's. */
export function stepOf(key: string, back: boolean, at: number, n: number): number | null {
  const by = key === 'ArrowDown' || (key === 'Tab' && !back) ? 1 : key === 'ArrowUp' || key === 'Tab' ? -1 : 0;
  return by ? (at + by + n) % n : null;
}

export function Pause({ under = false, onResume, onCamera, onRestart, onLeave }: { /** The camera is open over it. */ under?: boolean; onResume: () => void; /** The work can be looked round (Camera.tsx); where it cannot, no button says so. */ onCamera?: () => void; onRestart: () => void; onLeave: () => void }): JSX.Element {
  const rows: [string, string, JSX.Element, () => void][] = [['Play', 'play', <PlayMark />, onResume], ['From the start', 'again', <FromStart />, onRestart], ...(onCamera ? [['Camera', 'camera', <Camera />, onCamera] as [string, string, JSX.Element, () => void]] : []), ['Back', 'leave', <Back />, onLeave]];
  const [at, setAt] = useState(0), list = useRef<HTMLDivElement>(null);
  const now = useRef({ at, onLeave, n: rows.length, under }); now.current = { at, onLeave, n: rows.length, under };
  useEffect(() => backCloses(() => now.current.onLeave()), []);
  // The keyboard comes off the work to the row chosen: Enter is that button's own.
  useEffect(() => { list.current?.querySelectorAll('button')[at]?.focus({ preventScroll: true }); }, [at, under]);
  useEffect(() => {
    const on = (e: KeyboardEvent): void => {
      if (now.current.under) return;
      const to = stepOf(e.key, e.shiftKey, now.current.at, now.current.n), out = e.key === 'Escape';
      if (to === null && !out) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (to !== null) setAt(to); else if (!e.repeat) now.current.onLeave();
    };
    addEventListener('keydown', on, true);
    return () => removeEventListener('keydown', on, true);
  }, []);
  return <div className="pause" data-under={under ? '' : undefined} role="dialog" aria-modal="true" aria-label="Paused" onClick={(e) => { if (e.target === e.currentTarget) onResume(); }}>
    <div ref={list}>
      {rows.map(([word, as, icon, go], i) => <button key={word} className={`pause-${as} tap`} type="button" aria-label={word} title={word} data-at={i === at ? '' : undefined} onPointerMove={() => setAt(i)} onClick={go}><i aria-hidden="true">{icon}</i></button>)}
    </div>
  </div>;
}
