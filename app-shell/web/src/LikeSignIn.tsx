import { useEffect, type JSX } from 'react';
import { GoogleG, Heart } from './icons.js';
import { backCloses } from './opener.js';

/*
 * P1-17 (audit 12-21, review M3): Like tapped signed out opened the agents' curtain, a door to somewhere else. Now one small
 * sheet asks the one thing, by shape: the heart it would fill and a single sign-in. The sign-in comes back to the page and
 * keeps the like (fork.ts likeBack). Escape, the system's back or a tap outside closes it.
 */
export function LikeSignIn({ google, onTest, onClose }: { /** Google's start, back to the page to like it; none where Google is not offered. */ google?: string; /** Where only a test person can come in (staging). */ onTest?: () => void; onClose: () => void }): JSX.Element {
  useEffect(() => {
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose(); } };
    addEventListener('keydown', key, true);
    return () => removeEventListener('keydown', key, true);
  }, [onClose]);
  useEffect(() => backCloses(onClose), []);
  return <>
    <button className="veil more-veil tap" type="button" aria-label="Close" onClick={onClose} />
    <div className="more-menu like-sign" data-from="card" role="dialog" aria-label="Sign in to like">
      <span className="like-sign-heart" aria-hidden="true"><Heart on size={32} /></span>
      <div className="rows">
        {google ? <a className="row tap" href={google}><span className="row-mark"><GoogleG /></span>Continue with Google</a>
          : onTest ? <button className="row tap" type="button" onClick={onTest}>Continue as a test person</button> : null}
      </div>
    </div>
  </>;
}
