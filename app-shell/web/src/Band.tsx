import { useRef, useState, type JSX } from 'react';
import { sweeper } from './swipe.js';
import { bandStep } from './band.js';

/**
 * The foot band in Focus (band.ts): it lies where the tiffins rail lies, over the page. A sweep along it leads out of Focus as
 * soon as it locks, and the same finger moves the rail that comes back under it; let go one disk or more along, it goes to the
 * tiffin beside. It stays under the finger until it is let go, though Focus has ended.
 */
export function Band({ on, onOut, onStep }: { on: boolean; onOut: () => void; onStep: (step: 1 | -1) => void }): JSX.Element {
  const sweep = useRef(sweeper());
  const [held, setHeld] = useState(false);
  const led = useRef(false), from = useRef(0);
  const disks = (): HTMLElement | null => document.querySelector<HTMLElement>('.face[data-on] .tiffins .disks');
  const done = (): void => { setHeld(false); led.current = false; };
  return <div className="focus-band" aria-hidden="true" data-on={on || held ? '' : undefined}
    onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); setHeld(true); led.current = false; sweep.current.start(e.clientX, e.clientY, e.timeStamp); }}
    onPointerMove={(e) => {
      const d = sweep.current.move(e.clientX, e.clientY, e.timeStamp);
      if (!d || typeof d.dx !== 'number') return;
      if (!led.current) { led.current = true; onOut(); from.current = disks()?.scrollLeft ?? 0; }
      const r = disks(); if (r) r.scrollLeft = from.current - d.dx;
    }}
    onPointerUp={(e) => { const d = sweep.current.end(e.timeStamp), s = led.current && d && typeof d.dx === 'number' ? bandStep(d.dx) : 0; done(); if (s) onStep(s); }}
    onPointerCancel={() => { sweep.current.cancel(); done(); }} />;
}
