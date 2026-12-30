import { useEffect, useRef, type JSX } from 'react';
import { useDragToClose } from './drag-close.js';
import { useFalls } from './falls.js';
import { GoogleG, Person } from './icons.js';
import { backCloses } from './opener.js';
import type { Way } from './opening/SignIn.js';

/*
 * Signing in to keep the version a visit made (Guest.tsx KeepIt): a sheet over the foot of the work, which goes on playing. The face on it is
 * nobody's yet. Cancel, a press on the work, the finger, Escape or the system's back leave them where they were.
 */
export function KeepSheet({ way, onTest, onClose }: { way: Way; onTest: () => void; onClose: () => void }): JSX.Element {
  const sheet = useRef<HTMLDivElement>(null), none = useRef<HTMLElement>(null), shut = useRef(onClose); shut.current = onClose;
  useDragToClose(sheet, none, () => shut.current()); useFalls(sheet, 320);
  useEffect(() => {
    const was = document.activeElement as HTMLElement | null, key = (e: KeyboardEvent): void => { if (e.key === 'Escape' && !e.isComposing) { e.stopImmediatePropagation(); e.preventDefault(); shut.current(); } };
    sheet.current?.focus({ preventScroll: true }); addEventListener('keydown', key, true); const undo = backCloses(() => shut.current());
    return () => { undo(); removeEventListener('keydown', key, true); was?.focus?.({ preventScroll: true }); };
  }, []);
  return <><button className="tap keep-veil" type="button" tabIndex={-1} aria-hidden="true" onClick={onClose} />
    <div ref={sheet} className="keep-sheet" role="dialog" aria-modal="true" aria-label="Sign in" tabIndex={-1} onKeyDown={(e) => e.stopPropagation()}>
      <div className="keep-head"><b>tiffin.club</b><button className="tap" type="button" onClick={onClose}>Cancel</button></div>
      <i className="keep-face" aria-hidden="true"><Person /></i>
      {way.href ? <a className="tap keep-go" href={way.href}><GoogleG />{way.label}</a> : <button className="tap keep-go" type="button" onClick={onTest}>{way.label}</button>}
    </div></>;
}
