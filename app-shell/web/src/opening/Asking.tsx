import { useEffect, useState, type JSX } from 'react';
import { api, type Asking as Ask, type Me } from '../api.js';
import { Close, GoogleG } from '../icons.js';
import { backCloses } from '../opener.js';
import { Room } from './Room.js';

const LOOKS = 5000;
const DONE = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;

/**
 * Known to Google and not let in yet, where a place is not open to everyone (src/account/auth.ts askingOf): one press asks,
 * the ring goes back to lines, and it is made again the moment they are let in, with the way in under it. The address is the
 * account that asks; a press on it takes another one.
 */
export function Asking({ asking, href, onMe, onClose }: { asking: Ask; /** Google's start. */ href: string; onMe: (me: Me) => void; onClose: () => void }): JSX.Element {
  const [busy, setBusy] = useState(false), { state, email } = asking;
  const again = (): Promise<void> => api.me().then(onMe, () => undefined);
  const ask = (): void => { setBusy(true); void api.askIn().then(again, () => undefined).then(() => setBusy(false)); };
  // The answer comes from a person: it is looked for while this is in sight.
  useEffect(() => {
    if (state !== 'asked') return;
    const look = (): void => { if (document.visibilityState === 'visible') void again(); }, t = window.setInterval(look, LOOKS);
    document.addEventListener('visibilitychange', look);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', look); };
  }, [state]);
  useEffect(() => {
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose(); } }, undo = backCloses(() => onClose());
    addEventListener('keydown', key, true);
    return () => { undo(); removeEventListener('keydown', key, true); };
  }, []);
  return <Room title="Make your artifact alive" made={state === null || state === 'approved'} end={<button className="round" type="button" aria-label="Close" onClick={onClose}><Close /></button>}>
    <div className="room-do">
      {state === null ? <button className="signin-go" type="button" disabled={busy} onClick={ask}>Ask to join</button>
        : state === 'approved' ? <a className="signin-go" href={href}><i><GoogleG /></i>Continue with Google</a>
        : <p className="signin-go" role="status" data-is="">{state === 'asked' && DONE}{state === 'asked' ? 'Asked' : 'Not approved'}</p>}
      <a className="room-who" href={href} aria-label={`${email}. Use another account`}>{email}</a>
    </div>
  </Room>;
}
