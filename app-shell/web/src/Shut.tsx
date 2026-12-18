import type { JSX } from 'react';
import type { PageInfo } from './api.js';
import type { Closed } from './arrive.js';
import { GoogleG } from './icons.js';

/**
 * What the stage holds when a link names a page that does not open (owner 12-18; by shape, VC Lounge E1): the Lounge
 * plays behind, blurred, and a tap on it goes there; the page's place is a card turned face down where it is someone's
 * own, an empty outline where no page is there. Signed out, one Google sign-in brings its maker back to it. No sentence.
 */
/** How the person signs in on the way back to this page: Google's address, or the test sign-in where it is on. */
export type Way = { href: string } | { onTap: () => void };

export function Shut({ why, onLounge, signIn, behind }: { why: Closed; onLounge: () => void; signIn?: Way; /** The Lounge's first page, seen behind. */ behind?: PageInfo }): JSX.Element {
  const g = <><GoogleG /><span>Sign in</span></>;
  return <div className="shut" role="status" aria-label={why === 'private' ? 'This page is kept in its maker’s Mine' : 'No page at this link'} data-why={why}>
    <button type="button" className="shut-behind" aria-label="Open the Lounge" onClick={onLounge}
      style={behind ? { backgroundColor: behind.color, ...(behind.cover ? { backgroundImage: `url(${behind.cover})` } : {}) } : undefined} />
    <div className="shut-card" aria-hidden="true">{why === 'private' && <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>}</div>
    {signIn && ('href' in signIn
      ? <a className="btn tap solid locked-in" href={signIn.href}>{g}</a>
      : <button className="btn tap solid locked-in" type="button" onClick={signIn.onTap}>{g}</button>)}
  </div>;
}
