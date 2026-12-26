import { useEffect, useRef, useState, type JSX } from 'react';
import { createPortal } from 'react-dom';
import { Fork, Going, Kept, Publish } from './icons.js';

/** Whether others may make spin-offs of the work it is about (src/page/door.ts). */
export interface Turn { on: boolean; onTurn: (on: boolean) => Promise<boolean> }
/** A work that goes to the Lounge by itself at `at`: one press stops it (src/page/byitself.ts). */
export interface Stop { at: number; onStop: () => void }
/** A question with two answers, each a mark: to keep it in Mine, or to send it. */
export interface Ask { onKeep: () => void; onSend: () => void }
export interface Note { stop?: Stop; ask?: Ask; id: number; title: string; line?: string; color?: string; /** The picture of the work it is about, over its colour. */ cover?: string; onTap?: () => void; /** How long it stays, in ms (an undo stays ten seconds). */ ms?: number; /** Led by tiffin's own mark. */ mark?: true; /** Something of it to turn, on the notice itself: its mark stands at the end, and the notice stays while it is turned. */ turn?: Turn; /** Goes with the first touch, wheel or key, wherever it lands. */ passing?: true }

/**
 * A notice drops from the top as the small dark pill opening into a card (Campsite's island), stays long enough to
 * read, then folds back up. One at a time; a tap does what it is about.
 */
export function Notice({ note, onDone }: { note: Note | null; onDone: () => void }): JSX.Element | null {
  const [leaving, setLeaving] = useState(false), [turned, setTurned] = useState<boolean | null>(null), done = useRef<() => void>(() => {});
  useEffect(() => {
    if (!note) return;
    setLeaving(false); setTurned(null);
    const stay = note.ms ?? 3200;
    let a = setTimeout(() => setLeaving(true), stay), b = setTimeout(onDone, stay + 360);
    // Turned, it stays as long again, so a second press can turn it back.
    done.current = () => { clearTimeout(a); clearTimeout(b); a = setTimeout(() => setLeaving(true), stay); b = setTimeout(onDone, stay + 360); };
    const go = (e: Event): void => { if ((e.target as Element | null)?.closest?.('.notice')) return; off(); clearTimeout(a); clearTimeout(b); setLeaving(true); setTimeout(onDone, 360); };
    const ways = ['pointerdown', 'wheel', 'keydown'], off = (): void => ways.forEach((w) => removeEventListener(w, go, true));
    if (note.passing) ways.forEach((w) => addEventListener(w, go, true));
    return () => { clearTimeout(a); clearTimeout(b); off(); };
  }, [note?.id]);
  if (!note) return null;
  const { turn, stop, ask } = note, on = turned ?? turn?.on ?? false;
  const press = (): void => { const to = !on; setTurned(to); done.current(); void turn!.onTurn(to).then((ok) => { if (!ok) setTurned(!to); }); };
  const go = (f: () => void) => (): void => { f(); setLeaving(true); setTimeout(onDone, 360); };
  if (turn || stop || ask) return <div className="notice" role="status" data-leaving={leaving ? '' : undefined}>
    {note.color && <i className="swatch" style={note.cover ? { background: `${note.color} center 30% / cover url("${note.cover}")` } : { background: note.color }} aria-hidden="true" />}
    <span><b>{note.title}</b>{note.line && <span>{note.line}</span>}</span>
    {turn && <button className="notice-turn tap" type="button" aria-pressed={on} aria-label="Allow spin-offs" onClick={press}><Fork size={24} off={!on} /></button>}
    {stop && <button className="notice-turn tap" type="button" aria-label="Stop: keep it in Mine" onClick={go(stop.onStop)}><Going at={stop.at} size={28} /></button>}
    {ask && <><button className="notice-turn tap" type="button" data-first="" aria-label="Keep it in Mine" onClick={go(ask.onKeep)}><Kept size={24} /></button>
      <button className="notice-turn tap" type="button" aria-label="Send it to the Lounge" onClick={go(ask.onSend)}><Publish size={24} /></button></>}
  </div>;
  const drop = <button className="notice" type="button" role="status" data-leaving={leaving ? '' : undefined} onClick={() => { note.onTap?.(); setLeaving(true); setTimeout(onDone, 360); }}>
    {note.mark && <img className="notice-mark" src="/wordmark.png" alt="tiffin" width="55" height="24" />}
    {note.color && <i className="swatch" style={note.cover ? { background: `${note.color} center 30% / cover url("${note.cover}")` } : { background: note.color }} aria-hidden="true" />}
    <span><b>{note.title}</b>{note.line && <span>{note.line}</span>}</span>
  </button>;
  // Told while the first work loads, it stands over the opening mark and a link's front (index.html #opening), which lie over the app.
  return note.mark ? createPortal(drop, document.body) : drop;
}
