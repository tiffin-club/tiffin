import { useEffect, useRef, useState, useSyncExternalStore, type JSX, type RefObject } from 'react';
import { Lock } from './icons.js';
import { layOver } from './inplace.js';
import { nameOf } from './madeby.js';
import { modelsOf } from './models.js';
import { Ai } from './Beside.js';
import { Where } from './Where.js';
import type { Does, Stand } from './stands.js';

/*
 * A work that has just changed: what it was, one press away and laid over it while it is looked at, what was done and by whom, and who can
 * see it. It stands in the place of what is otherwise done with the work, for as long as they stay with it.
 */
export interface Came {
  /** The change, by its ask or its name. */ of: string; /** What was, where there is a picture of it. */ picture?: string | undefined; said?: string | undefined; app?: string | undefined; model?: string | undefined; thinking?: string | undefined; at?: number | undefined;
  /** Whether everyone has it; none for a new work, which says where it stands to the Lounge instead. */ up?: boolean; stand?: { at: Stand; onDo: (does: Does) => void }; onUp: (up: boolean) => Promise<boolean>;
}

/** How long it is only theirs, said by the lock alone, before the two are there to choose from. */
export const LOCKED_MS = 1500;
/** Held, it goes as the finger does; a press alone leaves it there till the next. */
const HELD_MS = 300;
const seen = new Set<string>(), left = new Set<string>(), hears = new Set<() => void>(), onLeft = (f: () => void): (() => void) => { hears.add(f); return () => { hears.delete(f); }; };

/** What it was, small at the corner of the work: pressed, it lies over the work. */
export function Was({ picture, className, on, onOn, over }: { picture: string; className: string; on: boolean; onOn: (on: boolean) => void; /** It lies on the work itself, over this change: it goes with the switch. */ over?: string }): JSX.Element | null {
  const [none, setNone] = useState(false), at = useRef(0), was = useRef(false), gone = useSyncExternalStore(onLeft, () => over !== undefined && left.has(over));
  if (none || gone) return null;
  return <button className={`${className} came-was`} type="button" aria-label="Before" aria-pressed={on} onPointerDown={(e) => { if (e.button) return; at.current = Date.now(); was.current = on; onOn(true); }} onPointerUp={() => { if (was.current || Date.now() - at.current > HELD_MS) onOn(false); }} onPointerCancel={() => onOn(false)}
    onClick={(e) => { if (e.detail === 0) onOn(!on); }}><img src={picture} alt="" draggable={false} onError={() => { setNone(true); onOn(false); }} /></button>;
}
/** The whole of what it was, over the work. */
export const Over = ({ picture, on, className }: { picture: string; on: boolean; className: string }): JSX.Element => <div className={`${className} came-over`} data-on={on ? '' : undefined} aria-hidden="true"><img src={picture} alt="" /><span>Before</span></div>;

/** How long what they chose is seen before it goes. */
const CHOSEN_MS = 700;
/** The switch was there already: what it says now is the same work. */
export const shownBefore = (of: string): void => { seen.add(of); };
/** Who can see it: a lock for a moment, then the two to choose from. */
export function Tell({ came, className, over = false }: { came: Came; className: string; /** It lies on the work itself: it goes once they have chosen, or their hand is on the work; who can see it is in its details from then on. */ over?: boolean }): JSX.Element | null {
  const [open, setOpen] = useState(came.up !== false || seen.has(came.of)), [going, setGoing] = useState<boolean | null>(null), up = going ?? came.up ?? false;
  useEffect(() => { if (open) return; const t = setTimeout(() => { seen.add(came.of); setOpen(true); }, LOCKED_MS); return () => clearTimeout(t); }, [open, came.of]);
  const box = useRef<HTMLElement | null>(null), gone = useSyncExternalStore(onLeft, () => over && left.has(came.of)), leave = (): void => { left.add(came.of); for (const f of hears) f(); };
  useEffect(() => (over && !gone ? layOver(box.current) : undefined), [over, gone, open]);
  useEffect(() => {
    if (!over || gone) return;
    const on = (e: PointerEvent): void => { if ((e.target as Element).closest?.('.reel, .player-stage')) leave(); };
    // A press inside the work is its own: the app hears of it by the work's word (src/play/bridge.client.js 'touch', 'tap').
    const told = (e: MessageEvent): void => { if (e.data?.tiffin === 'touch' || e.data?.tiffin === 'tap') leave(); };
    addEventListener('pointerdown', on, true); addEventListener('message', told); return () => { removeEventListener('pointerdown', on, true); removeEventListener('message', told); };
  }, [over, gone]);
  const to = (yes: boolean): void => { if (going !== null) return; if (yes === came.up) { if (over) leave(); return; } setGoing(yes); shownBefore(came.of); void came.onUp(yes).then((ok) => { if (over && ok) setTimeout(leave, CHOSEN_MS); }).finally(() => setGoing(null)); };
  if (gone) return null;
  if (came.stand) return <Where box={box as RefObject<HTMLButtonElement>} className={`${className} came-tell tap`} stand={came.stand.at} onDo={came.stand.onDo} />;
  return <div ref={box as RefObject<HTMLDivElement>} className={`${className} came-tell`} role="group" aria-label="Who can see it" data-open={open ? '' : undefined} data-up={up ? '' : undefined}>
    {open ? <><i /><button type="button" aria-pressed={!up} onClick={() => to(false)}>Only you</button><button type="button" aria-pressed={up} onClick={() => to(true)}>Everyone</button></> : <span role="img" aria-label="Only you"><Lock /></span>}</div>;
}
/** What was done, and by whom. */
export const Did = ({ came }: { came: Came }): JSX.Element => { const made = came.model ? modelsOf({ models: [came.model], thinking: [came.thinking ?? null] })[0] : undefined; return <div className="view-did">{came.app && <Ai app={came.app} />}<div><p className="view-run"><b>{made?.name ?? (came.app ? nameOf(came.app) : 'Changed')}</b>{made?.levels[0] && <i>{made.levels[0]} thinking</i>}</p>{came.said && <p>{came.said}</p>}</div></div>; };
