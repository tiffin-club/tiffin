import type { JSX } from 'react';

/*
 * One small moving screen in place of a sentence about tiffin (spec 12-11). It plays once and holds its last frame.
 * Shapes only: nothing in it can be read as someone's data. Three acts, marked by a pill of three marks at its top:
 * acts (1 and 2): what you keep (four sources) gathers around the clock, its checks stack and close into one cover; the
 * cover turns over to its back and drops into your board. note: a new page arrives as a notification, and its disk
 * lights. fork (3): a page in the Lounge's lane is kept as yours: its copy crosses into Mine, and Mine's disk lights.
 */
export function Mini({ kind }: { kind: 'acts' | 'flip' | 'note' | 'fork' }): JSX.Element {
  const act = kind === 'fork' ? 3 : kind === 'acts' ? 1 : 0;
  return <div className="mini" data-kind={kind} aria-hidden="true">
    {act > 0 && <span className="mini-acts">{[1, 2, 3].map((n) => <b key={n} data-act={n} data-on={act === 3 ? (n === 3 ? '' : undefined) : n < 3 ? '' : undefined} />)}</span>}
    {kind === 'acts' && <div className="mini-gather"><s /><u /><u /><u /><u /><em /><em /></div>}
    {kind === 'fork' && <div className="mini-fork"><i /><i /><b /></div>}
    {kind === 'note' && <div className="mini-note"><b /><span><i /><i /></span></div>}
    {(kind === 'acts' || kind === 'flip') && <div className="mini-card"><i /><i /><i /></div>}
    <div className="mini-rail"><b /><b /><b /></div>
  </div>;
}
