import { useEffect, useRef, useState, type JSX } from 'react';
import { badgeOf } from './badge.js';
import { ISLAND, REEL, landed, reelOf, tapped } from './island.js';
import { Wheel } from './Wheels.js';

/** A row of the reel; the capsule shows three. */
const ROW = 36;

/*
 * The tiffin at the curtain's top (spec 12-13), as the Dynamic Island's capsule: a pill of the island's width under it.
 * A tap swells it down, the same width, into three rows of a reel of the person's tiffins, rolled on the birth-date
 * wheel's ratchet (a tick for every row, muted with the app). Where a roll comes to rest Mine turns to that tiffin; a
 * tap on a row picks it and shrinks the capsule back, as a tap anywhere outside it does. The last row starts a new one.
 */
export function Island({ shown, names, ko, onPick, onFresh }: { shown: string; names: string[]; ko: boolean; onPick: (tiffin: string) => void; onFresh: () => void }): JSX.Element {
  const [open, setOpen] = useState(false);
  const [going, setGoing] = useState(false);
  const cap = useRef<HTMLDivElement>(null);
  const close = (): void => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setOpen(false); return; }
    setGoing(true);
  };
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent): void => { if (!cap.current?.contains(e.target as Node)) close(); };
    const esc = (e: KeyboardEvent): void => { if (e.key === 'Escape') close(); };
    document.addEventListener('pointerdown', away, true);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away, true); document.removeEventListener('keydown', esc); };
  }, [open]);
  const reel = reelOf(names, shown, ko);
  return <span className="island" data-open={open ? '' : undefined} style={{ width: open ? REEL : ISLAND }}>
    <button className="scope tap" type="button" aria-label={shown} aria-expanded={open} onClick={() => { setGoing(false); setOpen(true); }}>
      <b>{badgeOf(shown)}</b><span>{shown}</span>
    </button>
    {open && <div ref={cap} className="island-reel" data-going={going ? '' : undefined} style={{ height: ROW * 3 }}
      onAnimationEnd={() => { if (going) { setOpen(false); setGoing(false); } }}>
      <Wheel name={ko ? '티핀' : 'Tiffin'} items={reel.items} start={reel.start} row={ROW} className="wheel island-wheel"
        onPick={(i, hand) => { const t = landed(i, names, hand); if (t && t !== shown) onPick(t); }}
        onTap={(i) => { const t = tapped(i, names); if ('fresh' in t) onFresh(); else if (t.tiffin !== shown) onPick(t.tiffin); close(); }} />
    </div>}
  </span>;
}
