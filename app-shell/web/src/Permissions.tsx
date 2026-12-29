import { useEffect, useRef, useState, type JSX, type ReactNode } from 'react';
import { answers, voiceMay, voiceSay, type Given } from './consent.js';
import { Mic } from './icons.js';
import { useFalls } from './falls.js';
import { backCloses } from './opener.js';
import { LOOK, pictureOf } from './PhoneAsk.js';
import { titleParts } from './titleparts.js';

/** All that was let, work by work, and tiffin's own; each turned off here is off at once in what plays. */
export function Permissions({ onChanged, onClose }: { onChanged: () => void; onClose: () => void }): JSX.Element {
  const [may] = useState(() => answers(() => localStorage)), [voice, setVoice] = useState(voiceMay), sheet = useRef<HTMLDivElement>(null), close = useRef(onClose); close.current = onClose;
  /** As it stood when it was opened: what is turned off stays, to be turned on again. One line for a work and a thing, whichever version it was let. */
  const [list] = useState(() => { const by = new Map<string, Given[]>(); for (const g of may.given()) { const k = `${g.who.id} ${g.of}`; by.set(k, [...(by.get(k) ?? []), g]); } return [...by.values()]; });
  const [off, setOff] = useState<ReadonlySet<number>>(new Set());
  useEffect(() => backCloses(() => close.current()), []);
  useFalls(sheet);
  useEffect(() => { const was = document.activeElement; sheet.current?.focus(); return () => { if (was instanceof HTMLElement) was.focus(); }; }, []);
  useEffect(() => { const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopImmediatePropagation(); close.current(); } }; addEventListener('keydown', key, true); return () => removeEventListener('keydown', key, true); }, []);
  const turn = (i: number): void => { const on = off.has(i), next = new Set(off); if (on) next.delete(i); else next.add(i); setOff(next); for (const g of list[i]!) may.say(g.who, g.of, on); onChanged(); };
  return <><button className="may-veil" type="button" aria-label="Close" onClick={onClose} />
    <div className="may may-all" role="dialog" aria-modal="true" aria-label="Permissions" ref={sheet} tabIndex={-1}>
      <h3>Permissions</h3>
      <div className="may-list">
        <One face={<i className="may-face"><Mic size={22} /></i>} name="Speak to your works" says="Your voice, as text" on={voice} onTurn={() => { voiceSay(!voice); setVoice(!voice); }} />
        {list.map(([g], i) => <One key={i} face={<i className="may-face" style={pictureOf(g!.who.as)} />} name={g!.who.as ? titleParts(g!.who.as.title).name : 'A work'} says={LOOK[g!.of].name} on={!off.has(i)} onTurn={() => turn(i)} />)}
      </div>
    </div></>;
}
const One = ({ face, name, says, on, onTurn }: { face: ReactNode; name: string; says: string; on: boolean; onTurn: () => void }): JSX.Element =>
  <button className="may-one" type="button" role="switch" aria-checked={on} onClick={onTurn}>{face}<span><b>{name}</b><span>{says}</span></span><span className="pf-switch" aria-hidden="true"><i /></span></button>;
