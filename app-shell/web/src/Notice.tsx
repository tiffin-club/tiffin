import { useEffect, useState, type JSX } from 'react';
import { createPortal } from 'react-dom';

export interface Note { id: number; title: string; line?: string; color?: string; /** The picture of the work it is about, over its colour. */ cover?: string; onTap?: () => void; /** How long it stays, in ms (an undo stays ten seconds). */ ms?: number; /** Led by tiffin's own mark. */ mark?: true; /** Goes with the first touch, wheel or key, wherever it lands. */ passing?: true }

/**
 * A notice drops from the top as the small dark pill opening into a card (Campsite's island), stays long enough to
 * read, then folds back up. One at a time; a tap does what it is about.
 */
export function Notice({ note, onDone }: { note: Note | null; onDone: () => void }): JSX.Element | null {
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (!note) return;
    setLeaving(false);
    const stay = note.ms ?? 3200, a = setTimeout(() => setLeaving(true), stay), b = setTimeout(onDone, stay + 360);
    const go = (e: Event): void => { if ((e.target as Element | null)?.closest?.('.notice')) return; off(); clearTimeout(a); clearTimeout(b); setLeaving(true); setTimeout(onDone, 360); };
    const ways = ['pointerdown', 'wheel', 'keydown'], off = (): void => ways.forEach((w) => removeEventListener(w, go, true));
    if (note.passing) ways.forEach((w) => addEventListener(w, go, true));
    return () => { clearTimeout(a); clearTimeout(b); off(); };
  }, [note?.id]);
  if (!note) return null;
  const drop = <button className="notice" type="button" role="status" data-leaving={leaving ? '' : undefined} onClick={() => { note.onTap?.(); setLeaving(true); setTimeout(onDone, 360); }}>
    {note.mark && <img className="notice-mark" src="/wordmark.png" alt="tiffin" width="55" height="24" />}
    {note.color && <i className="swatch" style={note.cover ? { background: `${note.color} center 30% / cover url("${note.cover}")` } : { background: note.color }} aria-hidden="true" />}
    <span><b>{note.title}</b>{note.line && <span>{note.line}</span>}</span>
  </button>;
  // Told while the first work loads, it stands over the opening mark and a link's front (index.html #opening), which lie over the app.
  return note.mark ? createPortal(drop, document.body) : drop;
}
