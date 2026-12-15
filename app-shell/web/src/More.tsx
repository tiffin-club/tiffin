import { useSheetSound } from './sound/chrome.js';
import { Fragment, useEffect, useState, type JSX } from 'react';
import { api, type PageInfo } from './api.js';
import { Check, Copy, Flag, Hide, Share, Star, Trash } from './icons.js';
import { madeByLine, type MadeBy } from './madeby.js';
import { ARMED_FOR, reportTap } from './report.js';

/*
 * The page's More (it did nothing; Campsite's opened Description, Favorite, Report). A small menu grown out of the ⋯, as iOS
 * opens a button's menu (owner 12-13: a sheet over the whole foot, naming the page again, was too much): keep it as a favorite,
 * copy its link; report someone else's, or hide or delete one's own (turning it over is on the rail, owner 12-11). State is shape: a filled star, a report that dims once sent. The page holds while it is up.
 * A report takes two taps (report.ts).
 */

/** How long the check stays before the menu goes. */
const COPIED_FOR = 700;

export function ReportRow({ armed, reported, onTap }: { armed: boolean; reported: boolean; onTap: () => void }): JSX.Element {
  return <button className="row tap" type="button" disabled={reported} data-done={reported || undefined} data-armed={armed && !reported ? '' : undefined}
    aria-label={armed && !reported ? 'Send report' : undefined} onClick={onTap}><span className="row-mark"><Flag /></span>{reported ? 'Reported' : 'Report'}</button>;
}

export function More({ page, favorite, reported, onFavorite, onShare, onCopy, onReport, onClose, onHide, onDelete }: {
  page: PageInfo; favorite: boolean; reported: boolean; onFavorite: () => void; /** Out of the app: the system's share sheet with its link (the rail's tray sends it to the Lounge). */ onShare: () => void; /** The page's address, to the clipboard: whether it went. */ onCopy: () => Promise<boolean>; onReport: () => void; onClose: () => void;
  /** Its owner's alone: hide it out of Mine, or delete it (both with ten seconds to undo). */ onHide?: () => void; onDelete?: () => void;
}): JSX.Element {
  useSheetSound();
  const [armed, setArmed] = useState(false);
  // Copy link answers in its own row, by shape: a check, then the menu goes (owner 12-13: no banner across the top).
  const [copied, setCopied] = useState(false);
  const copy = async (): Promise<void> => { if (copied) return; if (await onCopy()) { setCopied(true); setTimeout(onClose, COPIED_FOR); } };
  // Whose it is, as the server answers (its owner alone gets `made`; undefined while it is asked). The owner's rows, and the
  // report for anyone else's, wait for that answer, so neither shows and then goes. The server refuses hide and delete to anyone else.
  const [own, setOwn] = useState<{ made: MadeBy | null } | null | undefined>(undefined);
  useEffect(() => { let on = true; void api.ownPage(page.id).then((o) => { if (on) setOwn(o); }); return () => { on = false; }; }, [page.id]);
  useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(false), ARMED_FOR); return () => clearTimeout(t); }, [armed]);
  const report = (): void => { if (reportTap(armed) === 'arm') setArmed(true); else { setArmed(false); onReport(); } };
  // Escape closes the menu before the app hears it, so the talk under it does not fold too (outside review 12-11).
  useEffect(() => {
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    addEventListener('keydown', key, true);
    return () => removeEventListener('keydown', key, true);
  }, [onClose]);
  return <>
    <button className="veil more-veil tap" type="button" aria-label="Close" onClick={onClose} />
    <div className="more-menu" role="dialog" aria-label={page.title}>
      {own?.made && <small className="made-by">{madeByLine(own.made).split(' · ').map((w, i) => <Fragment key={i}>{i ? ' · ' : ''}<span>{w}</span></Fragment>)}</small>}
      <div className="rows">
        <button className="row tap" type="button" aria-pressed={favorite} onClick={onFavorite}><span className="row-mark"><Star on={favorite} /></span>{favorite ? 'Favorited' : 'Favorite'}</button>
        <button className="row tap" type="button" onClick={onShare}><span className="row-mark"><Share /></span>Share</button>
        <button className="row tap" type="button" data-copied={copied || undefined} onClick={() => void copy()}><span className="row-mark">{copied ? <Check /> : <Copy />}</span>{copied ? 'Copied' : 'Copy link'}</button>
      </div>
      {own === null && <div className="rows"><ReportRow armed={armed} reported={reported} onTap={report} /></div>}
      {own && (onHide || onDelete) && <div className="rows">
        {onHide && <button className="row tap" type="button" onClick={onHide}><span className="row-mark"><Hide /></span>Hide from Mine</button>}
        {onDelete && <button className="row tap" type="button" data-danger="" onClick={onDelete}><span className="row-mark"><Trash /></span>Delete</button>}
      </div>}
    </div>
  </>;
}
