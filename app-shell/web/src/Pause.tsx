import { useEffect, useRef, useState, type JSX } from 'react';
import { backCloses } from './opener.js';

/*
 * The pause menu of a work in Focus (owner 12-23: Escape opens a menu, as in a game). The work stands whole behind it, on the
 * frame it was at (the bridge's `stand`), and goes on from there. Escape and back go on, as Resume does.
 */

/** The row a key goes to, round and round; null, the key is not the menu's. */
export function stepOf(key: string, back: boolean, at: number, n: number): number | null {
  const by = key === 'ArrowDown' || (key === 'Tab' && !back) ? 1 : key === 'ArrowUp' || key === 'Tab' ? -1 : 0;
  return by ? (at + by + n) % n : null;
}

export function Pause({ title, under = false, onResume, onCamera, onRestart, onLeave }: { title: string; /** The camera is open over it. */ under?: boolean; onResume: () => void; /** The work can be looked round (Camera.tsx); where it cannot, no row says so. */ onCamera?: () => void; onRestart: () => void; onLeave: () => void }): JSX.Element {
  const rows: [string, () => void][] = [['Resume', onResume], ...(onCamera ? [['Camera', onCamera] as [string, () => void]] : []), ['Restart', onRestart], ['Leave', onLeave]];
  const [at, setAt] = useState(0), list = useRef<HTMLDivElement>(null);
  const now = useRef({ at, onResume, n: rows.length, under }); now.current = { at, onResume, n: rows.length, under };
  useEffect(() => backCloses(() => now.current.onResume()), []);
  // The keyboard comes off the work to the row chosen: Enter is that button's own.
  useEffect(() => { list.current?.querySelectorAll('button')[at]?.focus({ preventScroll: true }); }, [at, under]);
  useEffect(() => {
    const on = (e: KeyboardEvent): void => {
      if (now.current.under) return;
      const to = stepOf(e.key, e.shiftKey, now.current.at, now.current.n), out = e.key === 'Escape';
      if (to === null && !out) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (to !== null) setAt(to); else if (!e.repeat) now.current.onResume();
    };
    addEventListener('keydown', on, true);
    return () => removeEventListener('keydown', on, true);
  }, []);
  return <div className="pause" data-under={under ? '' : undefined} role="dialog" aria-modal="true" aria-label="Paused" onClick={(e) => { if (e.target === e.currentTarget) onResume(); }}>
    <div className="pause-rows" ref={list}>
      <b>{title}</b>
      {rows.map(([word, go], i) => <button key={word} type="button" data-at={i === at ? '' : undefined} onPointerMove={() => setAt(i)} onClick={go}><i aria-hidden="true"></i>{word}</button>)}
    </div>
  </div>;
}
