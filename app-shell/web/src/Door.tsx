import { useEffect, useRef, type JSX, type MouseEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { markFor } from './agents.js';
import type { Ai, Mate } from './ais.js';
import { Face } from './AskTalk.js';
import { Pen, Plus } from './icons.js';
import { nameOf } from './madeby.js';

/*
 * The way to say what to change in a work (CONTEXT.md Ask): a glass with the faces of two of their own AIs, the one that made it first, or that
 * one and a pen where words are written and not sent. A press, and it draws out into the field they write in, to that one (AskLine.tsx); all of theirs are one press away there, on the
 * face it goes to. Held, it hears them for as long as it is held.
 */

/** How long a press is before it is a held one, how far a finger may drift until then, and how far up it goes to take back what was said, in px. */
export const HELD_MS = 280, DRIFT = 10, UP = 72;
/** A press that is held: `on` once it is, with the height it is at. What is let go of after that is no press. */
export function useHeld(on: ((y: number) => void) | undefined): { onPointerDown: (e: ReactPointerEvent) => void; onContextMenu: (e: MouseEvent) => void; onClickCapture: (e: MouseEvent) => void } {
  const was = useRef(false), stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);
  return {
    onPointerDown: (e) => {
      was.current = false; if (!on || e.button) return;
      const { clientX: x, clientY: y, pointerId } = e, moved = (m: PointerEvent): void => { if (m.pointerId === pointerId && Math.hypot(m.clientX - x, m.clientY - y) > DRIFT) end(); };
      const end = (): void => { clearTimeout(t); removeEventListener('pointermove', moved); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); stop.current = null; };
      const t = setTimeout(() => { end(); was.current = true; on(y); }, HELD_MS);
      addEventListener('pointermove', moved); addEventListener('pointerup', end); addEventListener('pointercancel', end); stop.current?.(); stop.current = end;
    },
    // A finger that is held asks the phone for its menu too: only where it is held for something.
    onContextMenu: (e) => { if (on) e.preventDefault(); },
    onClickCapture: (e) => { if (was.current) { was.current = false; e.preventDefault(); e.stopPropagation(); } },
  };
}


export function Door({ to, ais, busy, waits, onPress, onHold }: { /** The one the words go to. */ to: string | null; ais: readonly Ai[]; /** One of them is at it. */ busy: boolean; /** Words about this work are written and not sent. */ waits?: boolean; onPress: () => void; /** Held, at this height; none where this place cannot hear. */ onHold?: ((y: number) => void) | undefined }): JSX.Element {
  const first = to ?? ais[0]?.name ?? '', next = ais.find((a) => a.name !== first && markFor(a.name))?.name, says = `Change it with ${first ? nameOf(first) : 'your AI'}`, held = useHeld(onHold), a = markFor(first), b = next && markFor(next);
  return <button className="focus-say door tap" type="button" data-busy={busy ? '' : undefined} aria-label={says} title={says} onClick={onPress} {...held}>
    <i>{a ? <Mark d={a} /> : <Pen />}{a && !busy && (waits ? <Pen className="door-pen" /> : b && <Mark d={b} />)}</i></button>;
}
const Mark = ({ d }: { d: string }): JSX.Element => <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fillRule="evenodd" d={d} /></svg>;

/** What one is at, for whoever hears it. */
export const mateSays = (m: Mate): string => [nameOf(m.name), m.says.charAt(0).toLowerCase() + m.says.slice(1), ...(m.part ? [m.part] : []), ...(m.noticed ? [`noticed: ${m.noticed.words}`] : [])].join(', ');

/**
 * All of theirs over the field, each by its face and its name, as close as they stand: one press and the words go to it. A dot tells of the one
 * that hears by itself or is at something; what else each is at, whoever points at it or hears it is told. `called`: only those the words call
 * by "@", the one Enter turns to marked.
 */
export function Choose({ mates, to, called, onPick, onConnect }: { mates: readonly Mate[]; to: string | null; called?: { names: readonly string[]; at: number } | null; onPick: (name: string) => void; onConnect: () => void }): JSX.Element {
  // They stand where they stood as it was opened, whatever each comes to do meanwhile.
  const order = useRef(mates.map((m) => m.name));
  const list = called ? called.names.map((n) => mates.find((m) => m.name === n)!) : [...mates].sort((a, b) => order.current.indexOf(a.name) - order.current.indexOf(b.name)).filter((m) => m.name !== to);
  return <div className="choose" role="group" aria-label="Your AIs">
    {list.map((m, i) => <button key={m.name} className="ai tap" type="button" data-is={m.is} data-to={called?.at === i ? '' : undefined} data-noticed={m.noticed ? '' : undefined} aria-label={mateSays(m)} title={`${nameOf(m.name)} · ${m.says}`} onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(m.name)}><i><Face app={m.name} /></i><span>{nameOf(m.name)}</span></button>)}
    {!called && <button className="ai ai-connect tap" type="button" aria-label={mates.length ? 'Connect another' : 'Connect your AI'} title={mates.length ? 'Connect another' : 'Connect your AI'} onMouseDown={(e) => e.preventDefault()} onClick={onConnect}><i><Plus /></i>{!mates.length && <span>Connect your AI</span>}</button>}
  </div>;
}
