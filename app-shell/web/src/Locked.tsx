import type { JSX } from 'react';
import type { PageInfo } from './api.js';
import { GoogleG } from './icons.js';
import type { Way } from './Shut.js';

/**
 * Mine, signed out (owner 12-18, VC Lounge S4): not empty and not hidden. What Mine holds once signed in, Lounge pages
 * brought in, stands blurred as Mine's gallery, and one Google button lies over it. No sentence asks for the sign-in:
 * the blur and the button say it.
 */
export function Locked({ pages, way }: { pages: PageInfo[]; way?: Way }): JSX.Element {
  const shown = pages.filter((p) => p.id.startsWith('pg_')).slice(0, 6);
  const g = <><GoogleG /><span>Sign in</span></>;
  return <div className="locked" data-testid="locked">
    <div className="locked-grid" aria-hidden="true">
      {shown.map((p) => <span key={p.id} style={{ backgroundColor: p.color, ...(p.cover ? { backgroundImage: `url(${p.cover})` } : {}) }} />)}
    </div>
    {way && ('href' in way
      ? <a className="btn tap solid locked-in" href={way.href}>{g}</a>
      : <button className="btn tap solid locked-in" type="button" onClick={way.onTap}>{g}</button>)}
  </div>;
}
