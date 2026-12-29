import { useEffect, useRef, useState, type CSSProperties, type JSX, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { phoneSays, voiceMay, voiceSay, type As, type Asked } from './consent.js';
import { Around, Camera, Here, Mic } from './icons.js';
import { useFalls } from './falls.js';
import { backCloses } from './opener.js';
import type { Shown } from './phone.js';
import { titleParts } from './titleparts.js';

/*
 * What is asked first: by a work, of the phone, at the press that needs it, by the work's own name and for one thing; and by tiffin,
 * before a voice is first made into text. The reasons are tiffin's own words: a work's are never put here, for they would read as
 * tiffin's. Where the phone will ask after it the yes is Continue; where nothing more is asked it is Allow.
 */

/** Each by its own mark, the same in the question, over the work and in Settings. */
export const LOOK: Record<Asked, { Mark: (p: { size?: number }) => JSX.Element; name: string; asks: string; gets: string; phone: string }> = {
  mic: { Mark: Mic, name: 'Microphone', asks: 'wants to use your microphone', gets: 'It gets how loud it is, never the sound.', phone: 'Microphone' },
  camera: { Mark: Camera, name: 'Camera', asks: 'wants to use your camera', gets: 'Only while you play it.', phone: 'Camera' },
  near: { Mark: Around, name: 'Approximate location', asks: 'wants to know roughly where you are', gets: 'Within about a kilometer.', phone: 'Location' },
  exact: { Mark: Here, name: 'Exact location', asks: 'wants your exact location', gets: 'Only while you play it.', phone: 'Location' },
};
/** A finger already playing the page does not answer for the person: the first presses after it comes up are nothing. */
export const STANDS_MS = 600;
/** Where it is turned on again: a web app cannot open the phone's settings itself. */
export const whereOn = (of: Asked, agent = navigator.userAgent): string => (/iPhone|iPad|Macintosh.*Mobile/.test(agent) ? `Settings, Apps, Safari, ${LOOK[of].phone}` : `${LOOK[of].phone}, beside the address`);
export const pictureOf = (as: As | undefined): CSSProperties => ({ background: `${as?.color ?? 'var(--bench)'} center / cover${as?.cover ? ` url("${as.cover}")` : ''}` });

/** The question itself. `onPass`: closed on neither answer. The answers run in the press itself. `keys`: how high the keyboard stands under it; the field keeps it. */
function May({ label, picture, Mark, off, keys, no, yes, children, onNo, onYes, onPass }: {
  label: string; picture?: As | undefined; Mark: (p: { size?: number }) => JSX.Element; /** The phone keeps it from tiffin. */ off?: boolean; keys?: number; no: string; yes: string; children?: ReactNode; onNo: () => void; onYes: () => void; onPass: () => void;
}): JSX.Element {
  const since = useRef(performance.now()), pass = useRef(onPass), sheet = useRef<HTMLDivElement>(null); pass.current = onPass;
  const after = (f: () => void): void => { if (performance.now() - since.current >= STANDS_MS) f(); };
  // Nor does a finger that was down already when it came up, however long after it is lifted: an answer is a press that began on the question.
  const anew = useRef(false), press = (e: { detail: number }, f: () => void): void => { if (anew.current || !e.detail) after(f); };
  useEffect(() => { const down = (): void => { anew.current = true; }; addEventListener('pointerdown', down, true); return () => removeEventListener('pointerdown', down, true); }, []);
  useEffect(() => backCloses(() => pass.current()), []);
  // The keys are its own while it is up, on neither answer, and the page's again after; a field that is written in keeps them, and its keyboard.
  useFalls(sheet);
  useEffect(() => { const was = document.activeElement; if (was instanceof HTMLTextAreaElement || was instanceof HTMLInputElement) return; sheet.current?.focus(); return () => { if (was instanceof HTMLElement) was.focus(); }; }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopImmediatePropagation(); after(() => pass.current()); } };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, []);
  const stay = (e: { preventDefault: () => void }): void => e.preventDefault();
  // Over everything, whatever it was asked from.
  return createPortal(<><button className="may-veil" type="button" aria-label="Close" onMouseDown={stay} onClick={(e) => press(e, onPass)} />
    <div className="may phone-ask" role="dialog" aria-modal="true" aria-label={label} ref={sheet} tabIndex={-1} data-off={off ? '' : undefined} style={{ '--keys': `${keys ?? 0}px` } as CSSProperties} data-keys={keys ? '' : undefined}>
      <div className="may-head"><span className="may-pic">{!off && <i style={pictureOf(picture)} />}<u><Mark size={24} /></u></span>{children}</div>
      <div className="may-ways">
        <button className="tap pf-cancel" type="button" onMouseDown={stay} onClick={(e) => press(e, onNo)}>{no}</button>
        <button className="tap pf-yes" type="button" onMouseDown={stay} onClick={(e) => press(e, onYes)}>{yes}</button>
      </div>
    </div></>, document.body);
}

/** A work asks for something of the phone. */
export function PhoneAsk({ of, as, onAnswer, onPass, onWhere }: { of: Asked; as: As; onAnswer: (yes: boolean) => void; onPass: () => void; /** The way to turn it on, said. */ onWhere: (line: string) => void }): JSX.Element {
  // As it stood when the question came up: a question does not change under a finger.
  const [says] = useState(() => phoneSays(of)), { Mark, asks, gets, phone } = LOOK[of], name = titleParts(as.title).name;
  if (says === 'denied') return <May label={`${phone} is off for tiffin`} Mark={Mark} off no="Not now" yes="Turn on in Settings" onNo={onPass} onPass={onPass} onYes={() => { onPass(); onWhere(whereOn(of)); }}><h3>{phone} is off for tiffin</h3></May>;
  return <May label={`${name} ${asks}`} picture={as} Mark={Mark} no="Not now" yes={says === 'granted' ? 'Allow' : 'Continue'} onNo={() => onAnswer(false)} onYes={() => onAnswer(true)} onPass={onPass}><h3><b>{name}</b> {asks}</h3><p>{gets}</p></May>;
}

/**
 * The first words spoken to a work: what happens to a voice is said before the microphone is on. `gate(hear)` says whether it may
 * be on now; where not, the question comes up, and `hear` is called in the press that says yes. `off`: the phone said no.
 */
export function useVoice(as: As, type: () => void, onWhere: (line: string) => void, keys = 0): { ready: () => boolean; gate: (hear: () => void) => boolean; off: () => void; up: boolean; sheet: JSX.Element | null } {
  const [ask, setAsk] = useState<{ hear?: () => void; off: boolean } | null>(null), shut = (): void => setAsk(null);
  const ready = (): boolean => voiceMay() && phoneSays('mic') !== 'denied', typed = (): void => { shut(); type(); };
  return {
    ready, up: ask !== null, off: () => setAsk({ off: true }),
    gate: (hear) => { if (ready()) return true; setAsk({ hear, off: phoneSays('mic') === 'denied' }); return false; },
    sheet: ask && (ask.off ? <May label="Microphone is off for tiffin" Mark={Mic} off keys={keys} no="Type instead" yes="Turn on in Settings" onNo={typed} onPass={shut} onYes={() => { shut(); onWhere(whereOn('mic')); }}><h3>Microphone is off for tiffin</h3></May>
      : <May label="Speak to your work" picture={as} Mark={Mic} keys={keys} no="Type instead" yes={phoneSays('mic') === 'granted' ? 'Allow' : 'Continue'} onNo={typed} onPass={shut} onYes={() => { voiceSay(true); shut(); ask.hear?.(); }}><h3>Speak to your work</h3><p>A speech-to-text service turns your voice into text.</p></May>),
  };
}

/** How long a mark stays after what it stands for is off: a page that asks once would only make it blink. */
const LINGERS_MS = 2000;
/** What of it the work has now, lit over it for as long as it does: a press takes it back. What it asked for and has not is struck through: a press lets it be asked again. */
export function PhoneLit({ on, no = [], onStop, onAgain }: { on: Shown['on']; no?: Shown['no']; onStop: (of: Asked) => void; onAgain: (of: Asked) => void }): JSX.Element | null {
  const [lit, setLit] = useState(on);
  useEffect(() => {
    if (on.length >= lit.length) { setLit(on); return; }
    const t = window.setTimeout(() => setLit(on), LINGERS_MS);
    return () => clearTimeout(t);
  }, [on]);
  const all = [...new Set([...no, ...on, ...lit])];
  return all.length ? <div className="phone-lit" role="status">
    {all.map((of) => { const { Mark, name } = LOOK[of], off = no.includes(of); return <button key={of} className="tap" type="button" data-no={off ? '' : undefined} aria-label={off ? `${name} off` : `Stop ${name.toLowerCase()}`} onClick={() => { if (off) { onAgain(of); return; } setLit((l) => l.filter((x) => x !== of)); onStop(of); }}><i><Mark size={22} /></i></button>; })}
  </div> : null;
}
