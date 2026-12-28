/** The page an open source project has on GitHub, by its name and whose it is. GitHub lets no other page hold it in a frame, so a press on it goes there. */
import { useEffect, useRef, type JSX } from 'react';
import { Close, GitHub } from './icons.js';
import { backCloses } from './opener.js';

export interface Source { name: string; url: string }
export function SourceSheet({ of, onClose }: { of: Source; onClose: () => void }): JSX.Element {
  const box = useRef<HTMLDivElement>(null), close = useRef(onClose); close.current = onClose;
  const [host, owner, repo] = of.url.replace(/^https:\/\//, '').split('/');
  useEffect(() => { const was = document.activeElement; box.current?.focus({ preventScroll: true }); return () => { if (was instanceof HTMLElement) was.focus({ preventScroll: true }); }; }, []);
  useEffect(() => backCloses(() => close.current()), []);
  useEffect(() => { const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopImmediatePropagation(); close.current(); } }; addEventListener('keydown', key, true); return () => removeEventListener('keydown', key, true); }, []);
  return <><button className="hub-veil" type="button" tabIndex={-1} aria-hidden="true" onClick={onClose} />
    <div className="hub-sheet" role="dialog" aria-modal="true" aria-label={`${of.name} on GitHub`} ref={box} tabIndex={-1}>
      <div className="hub-top"><button className="tap" type="button" aria-label="Close" onClick={onClose}><Close /></button><b>{host}</b><span /></div>
      <a className="hub-page" href={of.url} target="_blank" rel="noopener noreferrer nofollow ugc"><GitHub /><b>{repo ?? of.name}</b><span>{owner}</span></a>
    </div></>;
}
