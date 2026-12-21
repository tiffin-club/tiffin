import { Fragment, useEffect, useState, type JSX, type ReactNode } from 'react';
import { api, type Details, type PageInfo, type PageVersion } from './api.js';
import { Copy, Down, Flag, Hide, Info, Star, Trash } from './icons.js';
import { madeByLine, nameOf, type MadeBy } from './madeby.js';
import { ARMED_FOR, REASONS, reportTap, type ReportReason } from './report.js';

/*
 * The page's More (it did nothing; Campsite's opened Description, Favorite, Report). A small menu grown out of the ⋯, as iOS
 * opens a button's menu (owner 12-13: a sheet over the whole foot, naming the page again, was too much): keep it as a favorite,
 * see its Details; report someone else's, or hide or delete one's own. Like, the Lounge, Share (its link) and Turn over are on the rail beside the page (owner 2026-12-20). State is shape: a filled star, a report that dims once sent. The page holds while it is up.
 * A report takes two taps (report.ts).
 */

export function ReportRow({ armed, reported, onTap }: { armed: boolean; reported: boolean; onTap: () => void }): JSX.Element {
  return <button className="row tap" type="button" disabled={reported} data-done={reported || undefined} data-armed={armed && !reported ? '' : undefined}
    aria-label={armed && !reported ? 'Send report' : undefined} onClick={onTap}><span className="row-mark"><Flag /></span>{reported ? 'Reported' : 'Report'}</button>;
}

const ago = (at: number): string => { const s = (Date.now() - at) / 1000; return s < 60 ? 'now' : s < 3600 ? `${Math.floor(s / 60)}m` : s < 86400 ? `${Math.floor(s / 3600)}h` : `${Math.floor(s / 86400)}d`; };
const whoOf = (by: string): string => (by === 'person' ? 'You' : by === 'tiffin' ? 'tiffin' : nameOf(by.replace(/^app:/, '')));

/**
 * A page's changes (P0-2), its owner's alone: newest first, who made each and its line. The one playing is a filled dot, the
 * others a ring; bringing one back takes two taps, as stopping a link does, and is a new change itself, so nothing is lost.
 */
export function Changes({ list, onRestore, going: was = null }: { list: PageVersion[]; onRestore: (version: number) => void; /** One being brought back (tests). */ going?: number | null }): JSX.Element {
  const [armed, setArmed] = useState<number | null>(null);
  // A way back takes a few seconds on the server: the row chosen fills at once, and the list answers when it is in.
  const [going, setGoing] = useState<number | null>(was);
  useEffect(() => setGoing(was), [list]);
  useEffect(() => { if (armed === null) return; const t = setTimeout(() => setArmed(null), ARMED_FOR); return () => clearTimeout(t); }, [armed]);
  return <div className="rows changes" aria-busy={going !== null || undefined}>
    {list.map((v) => {
      const line = v.message ?? (v.version === 1 ? 'Uploaded' : 'Changed');
      const on = armed === v.version, now = going === null ? v.current : going === v.version;
      return <button key={v.version} className="row tap" type="button" disabled={v.current || going !== null} data-current={now || undefined} data-armed={on ? '' : undefined}
        aria-label={on ? `Bring back version ${v.version}` : `Version ${v.version}: ${line}, by ${whoOf(v.by)}${v.current ? ', playing now' : ''}`}
        onClick={() => { if (!on) setArmed(v.version); else { setArmed(null); setGoing(v.version); onRestore(v.version); } }}>
        <span className="row-mark"><svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><circle cx="12" cy="12" r="7" fill={now ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2.5" /></svg></span>
        <b className="change-line">{line}</b><span>{whoOf(v.by)} · {ago(v.at)}</span>
      </button>;
    })}
  </div>;
}

const sizeOf = (b: number): string => (b < 1024 ? `${b} B` : b < 1048576 ? `${Math.round(b / 1024)} KB` : `${(b / 1048576).toFixed(1)} MB`);

/**
 * A page's Details (the upload pivot, D6), in the menu's own place: its numbers in a row of figures, who uploaded it and
 * its files; its owner alone sees views and people, and stops or renews its link (a stop takes two taps, as a report does).
 */
export function DetailsView({ d, onLink, exportFrom, changes, onRestore }: { d: Details; onLink?: (stop: boolean) => void; /** Its owner's: where the page is taken out as it was sent (src/page/export.ts). */ exportFrom?: string; /** Its owner's: its changes, and a way back to one. */ changes?: PageVersion[]; onRestore?: (version: number) => void }): JSX.Element {
  const [armed, setArmed] = useState(false);
  useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(false), ARMED_FOR); return () => clearTimeout(t); }, [armed]);
  const facts: [string, number][] = [...(d.views !== undefined ? [['Views', d.views], ['People', d.people ?? 0]] as [string, number][] : []), ['Saved', d.saved], ['Likes', d.likes], ['Comments', d.comments]];
  return <>
    <div className="facts">{facts.map(([label, n]) => <div className="fact" key={label}><b>{n}</b><span>{label}</span></div>)}</div>
    {d.views !== undefined && <small className="made-by">{d.byLink ?? 0} by link · {d.byLounge ?? 0} from the Lounge</small>}
    {d.remixedFrom && <small className="made-by">Remixed from {d.remixedFrom.title}</small>}
    <small className="made-by">{d.by ? <span>Uploaded by {nameOf(d.by.source)}{d.by.models.length ? ` · ${d.by.models.join(' + ')}` : ''}</span> : null}{d.by ? ' · ' : ''}<span>{d.files.n} {d.files.n === 1 ? 'file' : 'files'} · {sizeOf(d.files.bytes)}</span></small>
    {d.link && onLink && <div className="rows">
      {d.link.on
        ? <button className="row tap" type="button" data-danger="" data-armed={armed ? '' : undefined} aria-label={armed ? 'Stop link for good' : undefined} onClick={() => { if (reportTap(armed) === 'arm') setArmed(true); else { setArmed(false); onLink(true); } }}><span className="row-mark"><Hide /></span>Stop link</button>
        : <span className="row" data-done="">Link stopped</span>}
      <button className="row tap" type="button" onClick={() => onLink(false)}><span className="row-mark"><Copy /></span>New link</button>
    </div>}
    {changes && changes.length > 0 && onRestore && <Changes list={changes} onRestore={onRestore} />}
    {exportFrom && <div className="rows"><a className="row tap" href={exportFrom} download><span className="row-mark"><Down /></span>Export as sent</a></div>}
  </>;
}

export function More({ page, favorite, reported, onFavorite, onReport, onClose, onHide, onDelete, viaKey = null, onKey, head, from }: {
  /** From a card in the Lounge (a quick tap through the shield): the card's own rows first (Open, Like, Keep or Send to the Lounge, Share), and the menu stands at the foot, not at a rail. */ head?: ReactNode; from?: 'card';
  page: PageInfo; favorite: boolean; reported: boolean; onFavorite: () => void; /** Sent with the reason picked; the menu closes. */ onReport: (reason: ReportReason) => void; onClose: () => void;
  /** Its owner's alone: hide it out of Mine, or delete it (both with ten seconds to undo). */ onHide?: () => void; onDelete?: () => void;
  /** The key it was opened by, for its Details; its owner's new key, or none once the link is stopped. */ viaKey?: string | null; onKey?: (key: string | null) => void;
}): JSX.Element {
  // Details take the menu's place once they are in; until then the menu stays as it is (no waiting screen).
  const [details, setDetails] = useState<Details | null>(null);
  const showDetails = (): void => { void api.details(page.id, page.key ?? viaKey).then((d) => { if (d) setDetails(d); }); };
  const relink = (stop: boolean): void => { void api.link(page.id, stop).then((r) => { if (!r) return; onKey?.(r.key); setDetails((d) => (d ? { ...d, link: { on: r.key !== null, key: r.key } } : d)); }); };
  // Whose it is, as the server answers (its owner alone gets `made`; undefined while it is asked). The owner's rows, and the
  // report for anyone else's, wait for that answer, so neither shows and then goes. The server refuses hide and delete to anyone else.
  const [own, setOwn] = useState<{ made: MadeBy | null } | null | undefined>(undefined);
  useEffect(() => { let on = true; void api.ownPage(page.id).then((o) => { if (on) setOwn(o); }); return () => { on = false; }; }, [page.id]);
  // Its owner's changes come with the Details; bringing one back plays it again in the frame it is open in.
  const [changes, setChanges] = useState<PageVersion[] | undefined>(undefined);
  useEffect(() => { if (!details || !own) return; let on = true; void api.versions(page.id).then((v) => { if (on) setChanges(v); }); return () => { on = false; }; }, [details !== null, own, page.id]);
  const restore = (version: number): void => { void api.restore(page.id, version).then((r) => {
    // Refused or not, the list is asked again (a refusal lets the chosen row go back).
    void api.versions(page.id).then(setChanges);
    if (!r) return;
    for (const f of document.querySelectorAll<HTMLIFrameElement>(`iframe[src^="/play/${page.id}?"]`)) f.src = f.src;
  }); };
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
    <div className="more-menu" data-from={from} role="dialog" aria-label={reasons ? `Report ${page.title}` : details ? `${page.title}, details` : page.title}>
      {reasons ? <>
        <small className="made-by">Report</small>
        <div className="rows reasons">
          {REASONS.map(([k, label]) => <button key={k} className="row tap" type="button" onClick={() => { onReport(k); onClose(); }}>{label}</button>)}
        </div>
      </> : details ? <DetailsView d={details} onLink={own ? relink : undefined} exportFrom={own ? `/api/pages/${page.id}/export` : undefined} changes={own ? changes : undefined} onRestore={own ? restore : undefined} /> : <>
      {own?.made && <small className="made-by">{madeByLine(own.made).split(' · ').map((w, i) => <Fragment key={i}>{i ? ' · ' : ''}<span>{w}</span></Fragment>)}</small>}
      {head}
      {/* From a card the menu is the card's four rows alone; Favorite, Details, Hide and Delete stay behind the rail's ⋯ in Focus. */}
      {from !== 'card' && <><div className="rows">
        <button className="row tap" type="button" aria-pressed={favorite} onClick={onFavorite}><span className="row-mark"><Star on={favorite} /></span>{favorite ? 'Favorited' : 'Favorite'}</button>
        {page.id.startsWith('pg_') && <button className="row tap" type="button" onClick={showDetails}><span className="row-mark"><Info /></span>Details</button>}
      </div>
      {own === null && <div className="rows"><ReportRow armed={false} reported={reported} onTap={report} /></div>}
      {own && (onHide || onDelete) && <div className="rows">
        {onHide && <button className="row tap" type="button" onClick={onHide}><span className="row-mark"><Hide /></span>Hide from Mine</button>}
        {onDelete && <button className="row tap" type="button" data-danger="" onClick={onDelete}><span className="row-mark"><Trash /></span>Delete</button>}
      </div>}
      </>}
      </>}
    </div>
  </>;
}
