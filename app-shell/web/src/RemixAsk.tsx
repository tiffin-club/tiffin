import { useEffect, type JSX } from 'react';
import { backCloses } from './opener.js';

/** Asked once of a page's maker as it first goes to the Lounge: whether others may make spin-offs of it. Closed unanswered, it stays off; Details turns it either way. */
export function RemixAsk({ onAllow, onClose }: { onAllow: () => void; onClose: () => void }): JSX.Element {
  useEffect(() => backCloses(onClose), [onClose]);
  useEffect(() => {
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [onClose]);
  return <><button className="tap pf-veil" type="button" aria-label="Close" onClick={onClose} />
    <div className="pf-sheet" role="dialog" aria-modal="true" aria-labelledby="remix-ask">
      <b id="remix-ask">Let others make spin-offs?</b>
      <button className="tap pf-yes" type="button" autoFocus onClick={() => { onAllow(); onClose(); }}>Allow spin-offs</button>
      <button className="tap pf-cancel" type="button" onClick={onClose}>Not now</button>
    </div></>;
}
