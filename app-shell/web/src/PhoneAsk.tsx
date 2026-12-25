import { useEffect, useRef, useState, type JSX } from 'react';
import type { Asked } from './consent.js';
import { Area, Camera, Mic, Spot } from './icons.js';
import { backCloses } from './opener.js';
import type { Shown } from './phone.js';

/** Each by its own mark, the same in the ask and while it is on. */
const LOOK: Record<Asked, { Mark: (p: { size?: number }) => JSX.Element; name: string }> = {
  near: { Mark: Area, name: 'Approximate location' },
  exact: { Mark: Spot, name: 'Exact location' },
  camera: { Mark: Camera, name: 'Camera' },
  mic: { Mark: Mic, name: 'Microphone' },
};
/** A finger already playing the page does not answer for the person: the first presses after it comes up are nothing. */
export const STANDS_MS = 600;

/** The page asks for something of the phone. Closed any way but Allow, it is a no. `onAnswer` runs in the tap itself. */
export function PhoneAsk({ of, onAnswer }: { of: Asked; onAnswer: (yes: boolean) => void }): JSX.Element {
  const since = useRef(performance.now()), told = useRef(onAnswer), sheet = useRef<HTMLDivElement>(null); told.current = onAnswer;
  const answer = (yes: boolean): void => { if (performance.now() - since.current >= STANDS_MS) told.current(yes); };
  useEffect(() => backCloses(() => told.current(false)), []);
  // The keys are its own while it is up, on neither answer, and the page's again after.
  useEffect(() => { const was = document.activeElement; sheet.current?.focus(); return () => { if (was instanceof HTMLElement) was.focus(); }; }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopPropagation(); answer(false); } };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, []);
  const { Mark, name } = LOOK[of];
  return <><button className="tap pf-veil" type="button" aria-label="Close" onClick={() => answer(false)} />
    <div className="pf-sheet phone-ask" role="dialog" aria-modal="true" aria-labelledby="phone-ask" ref={sheet} tabIndex={-1}>
      <i><Mark size={40} /></i>
      <b id="phone-ask">{name}</b>
      <button className="tap pf-yes" type="button" onClick={() => answer(true)}>Allow</button>
      <button className="tap pf-cancel" type="button" onClick={() => answer(false)}>Not now</button>
    </div></>;
}

/** How long a mark stays after what it stands for is off: a page that asks once would only make it blink. */
const LINGERS_MS = 2000;
/** What of it the page has now, lit at the top for as long as it does; a tap takes it back. */
export function PhoneLit({ on, onStop }: { on: Shown['on']; onStop: (of: Asked) => void }): JSX.Element | null {
  const [lit, setLit] = useState(on);
  useEffect(() => {
    if (on.length >= lit.length) { setLit(on); return; }
    const t = window.setTimeout(() => setLit(on), LINGERS_MS);
    return () => clearTimeout(t);
  }, [on]);
  const all = [...new Set([...on, ...lit])];
  return all.length ? <div className="phone-lit" role="status">
    {all.map((of) => { const { Mark, name } = LOOK[of]; return <button key={of} className="tap" type="button" aria-label={`Stop ${name.toLowerCase()}`} onClick={() => { setLit((l) => l.filter((x) => x !== of)); onStop(of); }}><i><Mark /></i></button>; })}
  </div> : null;
}
