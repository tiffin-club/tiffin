import { useEffect, useState, type JSX } from 'react';
import { api, type PageInfo } from './api.js';
import { Flag, Hide, Star, Trash } from './icons.js';
import { madeByLine, type MadeBy } from './madeby.js';
import { ARMED_FOR, reportTap } from './report.js';

/*
 * The page's More (it did nothing; Campsite's opened Description, Favorite, Report). A sheet from the foot:
 * which page this is and whose, then keep it as a favorite, report it (turning it over is on the rail, owner 12-11). State is shape: a filled star, a
 * report that dims once sent. The page holds while the sheet is up.
 * A report takes two taps (report.ts).
 */

export function ReportRow({ armed, reported, onTap }: { armed: boolean; reported: boolean; onTap: () => void }): JSX.Element {
  return <button className="row tap" type="button" disabled={reported} data-done={reported || undefined} data-armed={armed && !reported ? '' : undefined}
    aria-label={armed && !reported ? 'Send report' : undefined} onClick={onTap}><span className="row-mark"><Flag /></span>{reported ? 'Reported' : 'Report'}</button>;
}

export function More({ page, favorite, reported, onFavorite, onReport, onClose, onHide, onDelete }: {
  page: PageInfo; favorite: boolean; reported: boolean; onFavorite: () => void; onReport: () => void; onClose: () => void;
  /** Its owner's alone: hide it out of Mine, or delete it (both with ten seconds to undo). */ onHide?: () => void; onDelete?: () => void;
}): JSX.Element {
  const [armed, setArmed] = useState(false);
  // How it was made, and the owner's rows, show only to the person who made it (the server answers no one else).
  const [own, setOwn] = useState<{ made: MadeBy | null } | null>(null);
  useEffect(() => { let on = true; void api.ownPage(page.id).then((o) => { if (on) setOwn(o); }); return () => { on = false; }; }, [page.id]);
  useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(false), ARMED_FOR); return () => clearTimeout(t); }, [armed]);
  const report = (): void => { if (reportTap(armed) === 'arm') setArmed(true); else { setArmed(false); onReport(); } };
  // Escape closes the sheet before the app hears it, so the talk under it does not fold too (outside review 12-11).
  useEffect(() => {
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    addEventListener('keydown', key, true);
    return () => removeEventListener('keydown', key, true);
  }, [onClose]);
  return <>
    <button className="veil tap" type="button" aria-label="Close" onClick={onClose} />
    <div className="sheet" role="dialog" aria-label={page.title}>
      <i className="sheet-grip" aria-hidden="true" />
      <div className="sheet-head"><small>{page.tiffin}</small><b>{page.title}</b>{own?.made && <small className="made-by">{madeByLine(own.made)}</small>}</div>
      <div className="rows">
        <button className="row tap" type="button" aria-pressed={favorite} onClick={onFavorite}><span className="row-mark"><Star on={favorite} /></span>Favorite</button>
        <ReportRow armed={armed} reported={reported} onTap={report} />
        {own && onHide && <button className="row tap" type="button" onClick={onHide}><span className="row-mark"><Hide /></span>Hide from Mine</button>}
        {own && onDelete && <button className="row tap" type="button" data-danger="" onClick={onDelete}><span className="row-mark"><Trash /></span>Delete</button>}
      </div>
    </div>
  </>;
}
