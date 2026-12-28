import type { JSX } from 'react';
import type { Closed } from './arrive.js';
import { GoogleG } from './icons.js';

/**
 * What the stage holds when a link names a page that does not open (owner 12-18; by shape, VC Lounge E1): the page's
 * place is a card turned face down where it is someone's own, an empty outline where no page is there, on a plain ground
 * that goes to the Lounge at a tap. Signed out, one Google sign-in brings its maker back to it. No sentence.
 * Owner 12-21 ("이게 로그인하라는 표시로 맞냐"): with the Lounge blurred behind it and the Lounge tab lit, the card read as the
 * Lounge locked. So nothing of the Lounge shows here and no tab is lit (Header 'none'); the Lounge itself never asks to sign in.
 * Where no answer came (12-28), the page's place is itself the way to ask again: a turning arrow in it, going round while it asks.
 */
/** How the person signs in on the way back to this page: Google's address, or the test sign-in where it is on. */
export type Way = { href: string } | { onTap: () => void };

const SAYS: Record<Closed, string> = { private: 'This page is kept in its maker’s Mine', missing: 'No page at this link', unanswered: 'This page did not answer' };

export function Shut({ why, onLounge, again, signIn }: { why: Closed; onLounge: () => void; again?: { onTap: () => void; going: boolean }; signIn?: Way }): JSX.Element {
  const g = <><GoogleG /><span>Sign in</span></>;
  return <div className="shut" role="status" aria-label={SAYS[why]} data-why={why}>
    <button type="button" className="shut-behind" aria-label="Open the Lounge" onClick={onLounge} />
    {again ? <button type="button" className="shut-card" aria-label="Try again" aria-busy={again.going} onClick={again.going ? undefined : again.onTap}><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12a7 7 0 1 1-2.1-5M17.5 3v4.3h-4.3" /></svg></button>
      : <div className="shut-card" aria-hidden="true">{why === 'private' && <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>}</div>}
    {signIn && ('href' in signIn
      ? <a className="btn tap solid locked-in" href={signIn.href}>{g}</a>
      : <button className="btn tap solid locked-in" type="button" onClick={signIn.onTap}>{g}</button>)}
  </div>;
}
