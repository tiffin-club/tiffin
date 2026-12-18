import type { JSX } from 'react';
import type { Closed } from './arrive.js';

/**
 * What the stage holds when a link names a page that does not open (owner 12-18): the page's place, turned face down
 * where it is someone's own, empty where no page is there, and the one way on. No other page plays in its place.
 */
export function Shut({ why, onLounge }: { why: Closed; onLounge: () => void }): JSX.Element {
  return <div className="shut" role="status" data-why={why}>
    <div className="shut-card" aria-hidden="true">{why === 'private' && <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>}</div>
    <p className="shut-title">{why === 'private' ? 'This page isn’t public' : 'No page at this link'}</p>
    {why === 'private' && <p className="shut-line">Its maker keeps it in Mine.</p>}
    <button className="btn tap solid" type="button" onClick={onLounge}>Open the Lounge</button>
  </div>;
}
