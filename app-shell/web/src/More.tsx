import { Fragment, useEffect, useState, type JSX, type ReactNode } from 'react';
import { api, type Details, type PageInfo } from './api.js';
import { Check, Copy, Down, Flag, Hide, Info, Share, Star, Trash } from './icons.js';
import { madeByLine, nameOf, type MadeBy } from './madeby.js';
import { ARMED_FOR, REASONS, reportTap, type ReportReason } from './report.js';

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

const sizeOf = (b: number): string => (b < 1024 ? `${b} B` : b < 1048576 ? `${Math.round(b / 1024)} KB` : `${(b / 1048576).toFixed(1)} MB`);

/**
 * A page's Details (the upload pivot, D6), in the menu's own place: its numbers in a row of figures, who uploaded it and
 * its files; its owner alone sees views and people, and stops or renews its link (a stop takes two taps, as a report does).
 */
export function DetailsView({ d, onLink, exportFrom }: { d: Details; onLink?: (stop: boolean) => void; /** Its owner's: where the page is taken out as it was sent (src/page/export.ts). */ exportFrom?: string }): JSX.Element {
  const [armed, setArmed] = useState(false);
  useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(false), ARMED_FOR); return () => clearTimeout(t); }, [armed]);
  const facts: [string, number][] = [...(d.views !== undefined ? [['Views', d.views], ['People', d.people ?? 0]] as [string, number][] : []), ['Saved', d.saved], ['Likes', d.likes], ['Comments', d.comments]];
  return <>
    <div className="facts">{facts.map(([label, n]) => <div className="fact" key={label}><b>{n}</b><span>{label}</span></div>)}</div>
    {d.views !== undefined && <small className="made-by">{d.byLink ?? 0} by link · {d.byLounge ?? 0} from the Lounge</small>}
    <small className="made-by">{d.by ? <span>Uploaded by {nameOf(d.by.source)}{d.by.models.length ? ` · ${d.by.models.join(' + ')}` : ''}</span> : null}{d.by ? ' · ' : ''}<span>{d.files.n} {d.files.n === 1 ? 'file' : 'files'} · {sizeOf(d.files.bytes)}</span></small>
    {d.link && onLink && <div className="rows">
      {d.link.on
        ? <button className="row tap" type="button" data-danger="" data-armed={armed ? '' : undefined} aria-label={armed ? 'Stop link for good' : undefined} onClick={() => { if (reportTap(armed) === 'arm') setArmed(true); else { setArmed(false); onLink(true); } }}><span className="row-mark"><Hide /></span>Stop link</button>
        : <span className="row" data-done="">Link stopped</span>}
      <button className="row tap" type="button" onClick={() => onLink(false)}><span className="row-mark"><Copy /></span>New link</button>
    </div>}
    {exportFrom && <div className="rows"><a className="row tap" href={exportFrom} download><span className="row-mark"><Down /></span>Export as sent</a></div>}
  </>;
}

export function More({ page, favorite, reported, onFavorite, onShare, onCopy, onReport, onClose, onHide, onDelete, viaKey = null, onKey, head }: {
  /** What the rail held beside the page (Like, Comments, Save, Send to the Lounge, Turn over), first in the menu. */ head?: ReactNode;
  page: PageInfo; favorite: boolean; reported: boolean; onFavorite: () => void; /** Out of the app: the system's share sheet with its link (the rail's tray sends it to the Lounge). */ onShare: () => void; /** The page's address, to the clipboard: whether it went. */ onCopy: () => Promise<boolean>; /** Sent with the reason picked; the menu closes. */ onReport: (reason: ReportReason) => void; onClose: () => void;
  /** Its owner's alone: hide it out of Mine, or delete it (both with ten seconds to undo). */ onHide?: () => void; onDelete?: () => void;
  /** The key it was opened by, for its Details; its owner's new key, or none once the link is stopped. */ viaKey?: string | null; onKey?: (key: string | null) => void;
}): JSX.Element {
  // Details take the menu's place once they are in; until then the menu stays as it is (no waiting screen).
  const [details, setDetails] = useState<Details | null>(null);
  const showDetails = (): void => { void api.details(page.id, page.key ?? viaKey).then((d) => { if (d) setDetails(d); }); };
  const relink = (stop: boolean): void => { void api.link(page.id, stop).then((r) => { if (!r) return; onKey?.(r.key); setDetails((d) => (d ? { ...d, link: { on: r.key !== null, key: r.key } } : d)); }); };
  // Copy link answers in its own row, by shape: a check, then the menu goes (owner 12-13: no banner across the top).
  const [copied, setCopied] = useState(false);
  const copy = async (): Promise<void> => { if (copied) return; if (await onCopy()) { setCopied(true); setTimeout(onClose, COPIED_FOR); } };
  // Whose it is, as the server answers (its owner alone gets `made`; undefined while it is asked). The owner's rows, and the
  // report for anyone else's, wait for that answer, so neither shows and then goes. The server refuses hide and delete to anyone else.
  const [own, setOwn] = useState<{ made: MadeBy | null } | null | undefined>(undefined);
  useEffect(() => { let on = true; void api.ownPage(page.id).then((o) => { if (on) setOwn(o); }); return () => { on = false; }; }, [page.id]);
  // Report opens the reasons in the menu's place; a reason sends it (report.ts REASONS). The list itself sends nothing.
  const [reasons, setReasons] = useState(false);
  const report = (): void => setReasons(true);
  // Escape closes the menu before the app hears it, so the talk under it does not fold too (outside review 12-11).
  useEffect(() => {
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    addEventListener('keydown', key, true);
    return () => removeEventListener('keydown', key, true);
  }, [onClose]);
  return <>
    <button className="veil more-veil tap" type="button" aria-label="Close" onClick={onClose} />
    <div className="more-menu" role="dialog" aria-label={reasons ? `Report ${page.title}` : details ? `${page.title}, details` : page.title}>
      {reasons ? <>
        <small className="made-by">Report</small>
        <div className="rows reasons">
          {REASONS.map(([k, label]) => <button key={k} className="row tap" type="button" onClick={() => { onReport(k); onClose(); }}>{label}</button>)}
        </div>
      </> : details ? <DetailsView d={details} onLink={own ? relink : undefined} exportFrom={own ? `/api/pages/${page.id}/export` : undefined} /> : <>
      {own?.made && <small className="made-by">{madeByLine(own.made).split(' · ').map((w, i) => <Fragment key={i}>{i ? ' · ' : ''}<span>{w}</span></Fragment>)}</small>}
      {head}
      <div className="rows">
        <button className="row tap" type="button" aria-pressed={favorite} onClick={onFavorite}><span className="row-mark"><Star on={favorite} /></span>{favorite ? 'Favorited' : 'Favorite'}</button>
        <button className="row tap" type="button" onClick={onShare}><span className="row-mark"><Share /></span>Share</button>
        <button className="row tap" type="button" data-copied={copied || undefined} onClick={() => void copy()}><span className="row-mark">{copied ? <Check /> : <Copy />}</span>{copied ? 'Copied' : 'Copy link'}</button>
        {page.id.startsWith('pg_') && <button className="row tap" type="button" onClick={showDetails}><span className="row-mark"><Info /></span>Details</button>}
      </div>
      {own === null && <div className="rows"><ReportRow armed={false} reported={reported} onTap={report} /></div>}
      {own && (onHide || onDelete) && <div className="rows">
        {onHide && <button className="row tap" type="button" onClick={onHide}><span className="row-mark"><Hide /></span>Hide from Mine</button>}
        {onDelete && <button className="row tap" type="button" data-danger="" onClick={onDelete}><span className="row-mark"><Trash /></span>Delete</button>}
      </div>}
      </>}
    </div>
  </>;
}
