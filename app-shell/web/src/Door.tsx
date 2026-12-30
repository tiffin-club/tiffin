import { useEffect, useRef, type JSX, type MouseEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { markFor } from './agents.js';
import type { Ai, Mate } from './ais.js';
import { DRAW } from './draw.js';
import { sayPulls } from './grows.js';
import { Pen } from './icons.js';
import { standSays, type TalkState } from './talkplace.js';
import { nameOf } from './madeby.js';

/*
 * The way to say what to change in a work (CONTEXT.md Ask): a glass with the faces of two of their own AIs, the one that made it first, or that
 * one and a pen where words are written and not sent. A press, and it draws out into the field they write in, to that one (Talk.tsx); all of theirs are one press away there, on the
 * face it goes to. Held, it hears them for as long as it is held.
 */

/** How long the field may take to come before the button is itself again: the first time, something is asked of them before they speak. It takes the glass over as it comes (grows.ts). */
const WAITS_MS = 150;
/** How long a press is before it is a held one, how far a finger may drift until then, and how far up it goes to take back what was said, in px. */
export const HELD_MS = 260, DRIFT = 10, UP = 72;
/** A press that is held: `on` once it is, with the height it is at. What is let go of after that is no press. */
export function useHeld(on: ((y: number) => void) | undefined, /** The button is pulled as it is pressed, and draws out into the field (grows.ts). */ grows = false): { onPointerDown: (e: ReactPointerEvent) => void; onContextMenu: (e: MouseEvent) => void; onClickCapture: (e: MouseEvent) => void } {
  const was = useRef(false), passes = useRef(false), stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);
  return {
    onPointerDown: (e) => {
      was.current = false; if ((!on && !grows) || e.button) return;
      const { clientX: x, clientY: y, pointerId } = e, button = e.currentTarget as HTMLElement, pull = grows ? sayPulls(button) : undefined; let drawn = false;
      const moved = (m: PointerEvent): void => {
        if (m.pointerId !== pointerId) return; const d = x - m.clientX;
        // Drawn out to the left it goes with the finger, and let go of there it opens.
        if (pull && (drawn || (d > DRAW.tug && d > Math.abs(m.clientY - y)))) { clearTimeout(t); drawn = true; pull.to(d); } else if (Math.hypot(d, m.clientY - y) > DRIFT) end();
      };
      const end = (u?: Event): void => { clearTimeout(t); removeEventListener('pointermove', moved); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); stop.current = null; if (pull && !was.current) setTimeout(pull.free, WAITS_MS); if (drawn && u?.type === 'pointerup') { passes.current = true; button.click(); passes.current = false; was.current = true; setTimeout(() => { was.current = false; }, 400); } };
      const t = !on ? 0 : window.setTimeout(() => { was.current = true; end(); on(y); if (pull) setTimeout(pull.free, WAITS_MS); }, HELD_MS);
      addEventListener('pointermove', moved); addEventListener('pointerup', end); addEventListener('pointercancel', end); stop.current?.(); stop.current = end;
    },
    // A finger that is held asks the phone for its menu too: only where it is held for something.
    onContextMenu: (e) => { if (on) e.preventDefault(); },
    onClickCapture: (e) => { if (was.current && !passes.current) { was.current = false; e.preventDefault(); e.stopPropagation(); } },
  };
}


/** How what they said last over the work stands, on a button to the talk: the AI it is with, which breathes from the moment it is told, and three dots once it is on it. */
export interface Stands { is: TalkState; who: string | null }
export const busyOf = (s: Stands | null | undefined): 'told' | 'on' | undefined => (s?.is === 'told' || s?.is === 'on' ? s.is : undefined);
/** Said to who hears the button, while there is something to say. */
export const andStands = (says: string, s: Stands | null | undefined): string => (s && s.is !== 'done' && s.is !== 'stop' ? `${says}. ${standSays(s.is, s.who && nameOf(s.who))}` : says);

export function Door({ to, ais, stands, calls, waits, onPress, onHold }: { /** The one the words go to. */ to: string | null; ais: readonly Ai[]; stands: Stands | null; /** What they said is on its way, or waits for them. */ calls?: boolean; /** Words about this work are written and not sent. */ waits?: boolean; onPress: () => void; /** Held, at this height; none where this place cannot hear. */ onHold?: ((y: number) => void) | undefined }): JSX.Element {
  const busy = busyOf(stands), first = (busy && stands!.who) || (to ?? ais[0]?.name ?? ''), next = ais.find((a) => a.name !== first && markFor(a.name))?.name, says = `Change it with ${first ? nameOf(first) : 'your AI'}`, held = useHeld(onHold, true), a = markFor(first), b = next && markFor(next);
  return <button className="focus-say door tap" type="button" data-busy={busy} aria-label={andStands(says, stands)} title={says} onClick={onPress} {...held}>
    <i>{a ? <Mark d={a} /> : <Pen />}{busy === 'on' ? <Dots /> : a && !busy && !calls && stands?.is !== 'fail' && (waits ? <Pen className="door-pen" /> : b && <Mark d={b} />)}</i></button>;
}
/** It has what was said, and is at it: nothing of what it does is known until it says so. */
export const Dots = ({ late = false }: { /** Under what it has already said, a moment after. */ late?: boolean }): JSX.Element => <span className="dots" aria-hidden="true" data-late={late ? '' : undefined}><i /><i /><i /></span>;
const Mark = ({ d }: { d: string }): JSX.Element => <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fillRule="evenodd" d={d} /></svg>;

/** What one is at, for whoever hears it. */
export const mateSays = (m: Mate): string => [nameOf(m.name), m.says.charAt(0).toLowerCase() + m.says.slice(1), ...(m.part ? [m.part] : []), ...(m.noticed ? [`noticed: ${m.noticed.words}`] : [])].join(', ');
