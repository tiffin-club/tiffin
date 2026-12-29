import { tintOf } from './initial.js';
import { useEffect, useState, type JSX } from 'react';
import { createPortal } from 'react-dom';

export interface Note { /** Who it is from: it stands small, their face and the words. */ who?: { name: string; picture: string }; /** What it tells of goes on by itself (a work to the Lounge, src/page/byitself.ts): one press stops it. */ stop?: () => void; /** The one that goes. */ goes?: string; id: number; title: string; line?: string; color?: string; /** The picture of the work it is about, over its colour. */ cover?: string; onTap?: () => void; /** How long it stays, in ms (an undo stays ten seconds). */ ms?: number; /** Led by tiffin's own mark. */ mark?: true; /** Goes with the first touch, wheel or key, wherever it lands. */ passing?: true }

/**
 * A notice drops from the top as the small dark pill opening into a card (Campsite's island), stays long enough to
 * read, then folds back up. One at a time; a tap does what it is about.
 */
export function Notice({ note, onDone }: { note: Note | null; onDone: () => void }): JSX.Element | null {
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (!note) return;
    setLeaving(false);
    const stay = note.ms ?? 3200;
    const a = setTimeout(() => setLeaving(true), stay), b = setTimeout(onDone, stay + 360);
    const go = (e: Event): void => { if ((e.target as Element | null)?.closest?.('.notice')) return; off(); clearTimeout(a); clearTimeout(b); setLeaving(true); setTimeout(onDone, 360); };
    const ways = ['pointerdown', 'wheel', 'keydown'], off = (): void => ways.forEach((w) => removeEventListener(w, go, true));
    if (note.passing) ways.forEach((w) => addEventListener(w, go, true));
    return () => { clearTimeout(a); clearTimeout(b); off(); };
  }, [note?.id]);
  if (!note) return null;
  const away = (then?: () => void) => (): void => { then?.(); setLeaving(true); setTimeout(onDone, 360); };
  if (note.stop) return <div className="notice" role="status" data-leaving={leaving ? '' : undefined}>
    {note.color && <i className="swatch" style={note.cover ? { background: `${note.color} center 30% / cover url("${note.cover}")` } : { background: note.color }} aria-hidden="true" />}
    <span><b>{note.title}</b>{note.line && <span>{note.line}</span>}</span>
    <button className="notice-stop tap" type="button" aria-label="Stop: keep it in Mine" onClick={away(note.stop)}>Stop</button>
  </div>;
  const drop = <button className="notice" translate="no" data-who={note.who ? '' : undefined} type="button" role="status" data-leaving={leaving ? '' : undefined} onClick={away(note.onTap)}>
    {note.who && (note.who.picture ? <img className="notice-who" src={note.who.picture} alt="" referrerPolicy="no-referrer" /> : <i className="notice-who" aria-hidden="true" style={{ background: tintOf(note.who.name) }}>{note.who.name.slice(0, 1).toUpperCase()}</i>)}
    {note.mark && <img className="notice-mark" src="/wordmark.png" alt="tiffin" width="55" height="24" />}
    {note.color && <i className="swatch" style={note.cover ? { background: `${note.color} center 30% / cover url("${note.cover}")` } : { background: note.color }} aria-hidden="true" />}
    <span><b>{note.title}</b>{note.line && <span>{note.line}</span>}</span>
  </button>;
  // Told while the first work loads, it stands over the opening mark and a link's front (index.html #opening), which lie over the app.
  return note.mark ? createPortal(drop, document.body) : drop;
}
