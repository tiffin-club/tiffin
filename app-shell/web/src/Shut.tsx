import type { JSX } from 'react';
import type { Closed } from './arrive.js';

/**
 * What the stage holds when a link names a page that does not open (owner 12-18): the page's place, turned face down
 * where it is someone's own, empty where no page is there, and the way on: signing in for its maker, the Lounge for anyone. No other page plays in its place.
 */
/** How the person signs in on the way back to this page: Google's address, or the test sign-in where it is on. */
export type Way = { href: string } | { onTap: () => void };

export function Shut({ why, onLounge, signIn }: { why: Closed; onLounge: () => void; signIn?: Way }): JSX.Element {
  return <div className="shut" role="status" data-why={why}>
    <div className="shut-card" aria-hidden="true">{why === 'private' && <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>}</div>
    <p className="shut-title">{why === 'private' ? 'This page isn’t public' : 'No page at this link'}</p>
    {why === 'private' && <p className="shut-line">Its maker keeps it in Mine.</p>}
    {/* Signed out, its maker may be the one here (a link opened where tiffin has no session): one sign-in, and back to this page. */}
    {signIn && ('href' in signIn
      ? <a className="btn tap solid" href={signIn.href}>Sign in to open</a>
      : <button className="btn tap solid" type="button" onClick={signIn.onTap}>Sign in to open</button>)}
    <button className={signIn ? 'btn tap quiet' : 'btn tap solid'} type="button" onClick={onLounge}>Open the Lounge</button>
  </div>;
}
