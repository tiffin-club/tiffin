import { useEffect, useState, type JSX } from 'react';
import { sound } from './sound/engine.js';

export interface Note { id: number; title: string; line?: string; color?: string; onTap?: () => void; /** How long it stays, in ms (an undo stays ten seconds). */ ms?: number }

/**
 * A notice drops from the top as the small dark pill opening into a card (Campsite's island), stays long enough to
 * read, then folds back up. One at a time; a tap does what it is about.
 */
export function Notice({ note, onDone }: { note: Note | null; onDone: () => void }): JSX.Element | null {
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (!note) return;
    setLeaving(false);
    // A page that arrives (it comes with its colour) is set down like a cup on a saucer; a plain notice is silent.
    if (note.color) sound.play('drop');
    const stay = note.ms ?? 3200, a = setTimeout(() => setLeaving(true), stay), b = setTimeout(onDone, stay + 360);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [note?.id]);
  if (!note) return null;
  return <button className="notice" type="button" role="status" data-leaving={leaving ? '' : undefined} onClick={() => { note.onTap?.(); setLeaving(true); setTimeout(onDone, 360); }}>
    {note.color && <i className="swatch" style={{ background: note.color }} aria-hidden="true" />}
    <span><b>{note.title}</b>{note.line && <span>{note.line}</span>}</span>
  </button>;
}
