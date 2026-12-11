import type { JSX } from 'react';

/*
 * One small moving screen in place of a sentence about tiffin (spec 12-11). It plays once and holds its last frame.
 * Shapes only: nothing in it can be read as someone's data. flip: a page turns over and drops into your board. note: a
 * new page arrives as a notification, and its disk lights.
 */
export function Mini({ kind }: { kind: 'flip' | 'note' }): JSX.Element {
  return <div className="mini" data-kind={kind} aria-hidden="true">
    {kind === 'flip'
      ? <div className="mini-card"><i /><i /><i /></div>
      : <div className="mini-note"><b /><span><i /><i /></span></div>}
    <div className="mini-rail"><b /><b /><b /></div>
  </div>;
}
