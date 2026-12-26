import { Fragment, useEffect, useLayoutEffect, useRef, useState, type JSX, type ReactNode } from 'react';
import { api, type Details, type Line, type PageInfo, type PageVersion } from './api.js';
import { Bubble, Close, Copy, Down, Eye, Flag, Going, Heart, Hide, Info, Keep, Kept, Publish, Share, Star, Trash, Fork, Check } from './icons.js';
import { copySoon } from './copy-soon.js';
import { forkLabel } from './fork.js';
import { publishSays } from './Rail.js';
import { madeByLine, nameOf, type MadeBy } from './madeby.js';
import { categoryName } from './category.js';
import { LineRow, LineView } from './LineView.js';
import { madeWith } from './modelname.js';
import { ARMED_FOR, REASONS, reportTap, type ReportReason } from './report.js';

/*
 * The page's More (it did nothing; Campsite's opened Description, Favorite, Report). A small menu grown out of the ⋯, as iOS
 * opens a button's menu (owner 12-13: a sheet over the whole foot, naming the page again, was too much): keep it as a favorite,
 * see its Details; report someone else's, or hide, move back to Mine or delete one's own. Like, the Lounge, Share (its link) and Turn over are on the rail beside the page (owner 2026-12-20). State is shape: a filled star, a report that dims once sent. The page holds while it is up.
 * A report takes two taps (report.ts).
 */

export function ReportRow({ armed, reported, onTap }: { armed: boolean; reported: boolean; onTap: () => void }): JSX.Element {
  return <button className="row tap" type="button" disabled={reported} data-done={reported || undefined} data-armed={armed && !reported ? '' : undefined}
    aria-label={armed && !reported ? 'Send report' : undefined} onClick={onTap}><span className="row-mark"><Flag /></span>{reported ? 'Reported' : 'Report'}</button>;
}

/** Delete takes two taps, as Stop link does (P1-19, audit 12-21): the first arms it, the second moves the page to the Trash. */
/** Hide from Mine, armed on the first tap like Delete (D3): the Lounge and its link keep it, and it comes back from More. */
export function HideRow({ onHide }: { onHide: () => void }): JSX.Element {
  const [armed, setArmed] = useState(false);
  useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(false), ARMED_FOR); return () => clearTimeout(t); }, [armed]);
  return <button className="row tap" type="button" data-armed={armed ? '' : undefined} aria-label={armed ? 'Hide from Mine now' : 'Hide from Mine'}
    onClick={() => { if (reportTap(armed) === 'arm') setArmed(true); else { setArmed(false); onHide(); } }}><span className="row-mark"><Hide /></span>Hide from Mine</button>;
}

/** From the Lounge back to its owner's Mine, armed on the first tap like Delete: its link goes on. */
export function ToMineRow({ onToMine }: { onToMine: () => void }): JSX.Element {
  const [armed, setArmed] = useState(false);
  useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(false), ARMED_FOR); return () => clearTimeout(t); }, [armed]);
  return <button className="row tap" type="button" data-armed={armed ? '' : undefined} aria-label={armed ? 'Move to Mine now' : 'Move to Mine'}
    onClick={() => { if (reportTap(armed) === 'arm') setArmed(true); else { setArmed(false); onToMine(); } }}><span className="row-mark"><Down /></span>Move to Mine</button>;
}

export function DeleteRow({ onDelete }: { onDelete: () => void }): JSX.Element {
  const [armed, setArmed] = useState(false);
  useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(false), ARMED_FOR); return () => clearTimeout(t); }, [armed]);
  return <button className="row tap" type="button" data-danger="" data-armed={armed ? '' : undefined} aria-label={armed ? 'Move to Trash' : undefined}
    onClick={() => { if (reportTap(armed) === 'arm') setArmed(true); else { setArmed(false); onDelete(); } }}><span className="row-mark"><Trash /></span>Delete</button>;
}

const ago = (at: number): string => { const s = (Date.now() - at) / 1000; return s < 60 ? 'now' : s < 3600 ? `${Math.floor(s / 60)}m` : s < 86400 ? `${Math.floor(s / 3600)}h` : `${Math.floor(s / 86400)}d`; };
const whoOf = (by: string): string => (by === 'person' ? 'You' : by === 'tiffin' ? 'tiffin' : nameOf(by.replace(/^app:/, '')));

/**
 * A page's changes (P0-2), its owner's alone: newest first, who made each and its line. The one playing is a filled dot, the
 * others a ring; bringing one back takes two taps, as stopping a link does, and is a new change itself, so nothing is lost.
 */
export function Changes({ list, page, onRestore, onKeep, going: was = null }: { list: PageVersion[]; /** Its id: each version then has its line to copy. */ page?: string; onRestore: (version: number) => void; /** Keeps one past the clock; the first always is. */ onKeep?: (version: number, on: boolean) => void; /** One being brought back (tests). */ going?: number | null }): JSX.Element {
  const [armed, setArmed] = useState<number | null>(null);
  // A way back takes a few seconds on the server: the row chosen fills at once, and the list answers when it is in.
  const [going, setGoing] = useState<number | null>(was);
  useEffect(() => setGoing(was), [list]);
  useEffect(() => { if (armed === null) return; const t = setTimeout(() => setArmed(null), ARMED_FOR); return () => clearTimeout(t); }, [armed]);
  return <div className="rows changes" aria-busy={going !== null || undefined}>
    {list.map((v, i) => {
      const line = v.message ?? (v.version === 1 ? 'Uploaded' : 'Changed');
      const on = armed === v.version, now = going === null ? v.current : going === v.version;
      const row = <button className="row tap" type="button" disabled={v.current || going !== null} data-current={now || undefined} data-armed={on ? '' : undefined}
        aria-label={on ? `Bring back version ${v.version}` : `Version ${v.version}: ${line}, by ${whoOf(v.by)}${v.current ? ', playing now' : ''}`}
        onClick={() => { if (!on) setArmed(v.version); else { setArmed(null); setGoing(v.version); onRestore(v.version); } }}>
        <span className="row-mark"><svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><circle cx="12" cy="12" r="7" fill={now ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2.5" /></svg></span>
        <b className="change-line">{line}</b><span>{whoOf(v.by)} · {ago(v.at)}</span>
      </button>;
      return <div key={v.version} className="change">{row}{page && <CopyLine line={`${page}@${v.version}`} />}{onKeep && (i < list.length - 1
        ? <button className="change-keep tap" type="button" aria-pressed={v.kept} aria-label={`Keep version ${v.version}`} onClick={() => onKeep(v.version, !v.kept)}><Keep on={v.kept} /></button>
        : <span className="change-keep" />)}</div>;
    })}
  </div>;
}

/** One version in a line for an agent (src/page/node.ts): the page's id and the number, never its key. Its mark is a tick once it is copied. */
function CopyLine({ line }: { line: string }): JSX.Element {
  const [copied, setCopied] = useState(false);
  useEffect(() => { if (!copied) return; const t = setTimeout(() => setCopied(false), 1600); return () => clearTimeout(t); }, [copied]);
  return <button className="change-copy tap" type="button" data-copied={copied || undefined} aria-label={copied ? 'Copied' : `Copy ${line}`} onClick={() => void copySoon(Promise.resolve(`tiffin ${line}`)).then(setCopied)}>{copied ? <Check /> : <Copy />}</button>;
}

/** A price as a reader in the United States reads it, whole where it has no cents; a code no browser knows is said as it is. */
const priceOf = (n: number, code: string): string => { try { return new Intl.NumberFormat('en-US', { style: 'currency', currency: code, ...(Number.isInteger(n) ? { maximumFractionDigits: 0 } : {}) }).format(n); } catch { return `${code} ${n}`; } };
const sizeOf = (b: number): string => (b < 1024 ? `${b} B` : b < 1048576 ? `${Math.round(b / 1024)} KB` : `${(b / 1048576).toFixed(1)} MB`);

const many = (n: number, one: string, more: string): string => `${n} ${n === 1 ? one : more}`;
/** A page's counts as one line ("12 views · 9 people · 4 likes"), none at nought; its owner with no view yet reads "No views yet". */
export function countLine(d: Pick<Details, 'views' | 'people' | 'saved' | 'likes' | 'comments'>): string {
  const parts = [
    d.views ? many(d.views, 'view', 'views') : '', d.views && d.people ? many(d.people, 'person', 'people') : '',
    d.likes ? many(d.likes, 'like', 'likes') : '', d.saved ? `${d.saved} saved` : '', d.comments ? many(d.comments, 'comment', 'comments') : '',
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : d.views !== undefined ? 'No views yet' : '';
}

/**
 * A page's Details (the upload pivot, D6), in the menu's own place: its numbers in a row of figures, who uploaded it and
 * its files; its owner alone sees views and people, and stops or renews its link (a stop takes two taps, as a report does).
 */
export function DetailsView({ d, page, cat, line, onLine, onLink, exportFrom, changes, onRestore, onKeep, onAllowRemix }: { d: Details; /** The line it stands in, and the tap that opens it: shown once it has more than one step. */ line?: Line | null; onLine?: () => void; /** Its id. */ page?: string; /** The one category the work is shown under. */ cat?: string | null; onLink?: (stop: boolean) => void; /** Its owner's: whether others may remix it. */ onAllowRemix?: (on: boolean) => void; /** Its owner's: where the page is taken out as it was sent (src/page/export.ts). */ exportFrom?: string; /** Its owner's: its changes, and a way back to one. */ changes?: PageVersion[]; onRestore?: (version: number) => void; onKeep?: (version: number, on: boolean) => void }): JSX.Element {
  const [armed, setArmed] = useState(false);
  useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(false), ARMED_FOR); return () => clearTimeout(t); }, [armed]);
  // Owner 12-21 ("숫자 자체가 sucks"): no row of figures. The counts are one line of words, and a count of nothing is left out.
  const counts = countLine(d), models = madeWith(d.by?.models ?? [], d.by?.thinking);
  // A page its maker put up themself is "you" to them alone (views are told only to them); to anyone else it names no app.
  const who = d.by && (d.by.source !== 'person' || d.views !== undefined) ? nameOf(d.by.source) : null;
  // Owner 12-21 ("너무 혼잡하고 세련되지 않아", iOS glass): the figures in one row, what is known of the page in one quiet
  // block, its changes, then what can be done with its link, and stopping it last and alone, as iOS keeps a destructive row.
  const stop = d.link && onLink ? (d.link.on
    ? <button className="row tap" type="button" data-danger="" data-armed={armed ? '' : undefined} aria-label={armed ? 'Stop link for good' : undefined} onClick={() => { if (reportTap(armed) === 'arm') setArmed(true); else { setArmed(false); onLink(true); } }}><span className="row-mark"><Hide /></span>Stop link</button>
    : <span className="row" data-done="">Link stopped</span>) : null;
  return <>
    <div className="about">
      {d.subtitle && <p className="says">{d.subtitle}</p>}
      {counts && <p className="counts">{counts}</p>}
      {(d.views ?? 0) > 0 && <small className="made-by">{d.byLink ?? 0} by link · {d.byLounge ?? 0} from the Lounge</small>}
      {d.provenance?.sponsor && <small className="made-by">Sponsored by <span>{d.provenance.sponsor}</span></small>}
      {d.provenance?.disclosure && <small className="made-by">{d.provenance.disclosure}</small>}
      {d.commerce && <small className="made-by">{d.commerce.product}{d.commerce.currency ? ` · ${priceOf(d.commerce.price!, d.commerce.currency)}` : ''}{d.commerce.url ? <> · <a href={d.commerce.url} target="_blank" rel="noopener noreferrer nofollow ugc">{new URL(d.commerce.url).hostname}</a></> : null}</small>}
      {d.first && <small className="made-by"><span>{d.first.name}</span> · <span>{new Date(d.first.at).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}</span></small>}
      {d.remixedFrom && <small className="made-by">Spin-off of {d.remixedFrom.open ? <a href={`/?p=${d.remixedFrom.id}`}>{d.remixedFrom.title}</a> : d.remixedFrom.title}</small>}
      {d.original && <small className="made-by">Original: <a href={`/?p=${d.original.id}`}>{d.original.title}</a></small>}
      {cat && <small className="made-by">{cat}</small>}
      {models.length > 0 && <small className="made-by">Made with {models.map((m, i) => <Fragment key={m}>{i ? ' + ' : ''}<span>{m}</span></Fragment>)}</small>}
      {d.provenance?.attribution && <small className="made-by">Credits · {d.provenance.attribution}</small>}
      <small className="made-by">{who ? <span>Uploaded by {who}</span> : null}{who ? ' · ' : ''}<span>{d.files.n} {d.files.n === 1 ? 'file' : 'files'} · {sizeOf(d.files.bytes)}</span></small>
    </div>
    {line && line.nodes.length > 1 && onLine && <LineRow line={line} onOpen={onLine} />}
    {changes && changes.length > 0 && onRestore && <><b className="more-sec">Changes</b><Changes list={changes} page={page} onRestore={onRestore} onKeep={onKeep} /></>}
    {((d.link && onLink) || exportFrom) && <div className="rows">
      {d.link && onLink && <button className="row tap" type="button" onClick={() => onLink(false)}><span className="row-mark"><Copy /></span>New link</button>}
      {exportFrom && <a className="row tap" href={exportFrom} download><span className="row-mark"><Down /></span>Export as sent</a>}
    </div>}
    {d.allowRemix !== undefined && onAllowRemix && <div className="rows">
      <button className="row tap" type="button" aria-pressed={d.allowRemix} onClick={() => onAllowRemix(!d.allowRemix)}><span className="row-mark"><Fork size={20} /></span>Allow spin-offs{d.allowRemix && <span className="row-tail"><Check /></span>}</button>
    </div>}
    {stop && <div className="rows">{stop}</div>}
  </>;
}

/** A person's own work, or one whose maker lets others make spin-offs of it: said to it where it plays (AskTalk.tsx). */
const AskRow = ({ onAsk }: { onAsk: () => void }): JSX.Element => <button className="row tap" type="button" onClick={onAsk}><span className="row-mark"><Fork size={20} /></span>Change it</button>;

/** What the rail holds, as rows: the grid's `⋯` has no rail beside it, and nothing of the app's may stand over a work there. */
export function CardRows({ page, liked, onLike, said, onFork, publish, onShare, onAsk }: { /** Opens the work with the line to say what to change. */ onAsk?: () => void; page: PageInfo; liked: boolean; onLike: () => void; said?: { count: number; onOpen: () => void }; onFork?: () => void; publish?: { on: boolean; waits?: boolean; goes?: number; asks?: boolean; onTap: () => void }; onShare?: () => void }): JSX.Element {
  const likes = page.likes + (liked ? 1 : 0), count = (n: number): JSX.Element | null => (n > 0 ? <span className="row-tail">{n.toLocaleString('en-US')}</span> : null);
  return <>
    <small className="made-by">{page.title}</small>
    {onAsk && <div className="rows"><AskRow onAsk={onAsk} /></div>}
    <div className="rows">
      <button className="row tap" type="button" aria-pressed={liked} onClick={onLike}><span className="row-mark"><Heart on={liked} size={20} /></span>{liked ? 'Liked' : 'Like'}{count(likes)}</button>
      {said && <button className="row tap" type="button" onClick={said.onOpen}><span className="row-mark"><Bubble size={20} /></span>Comments{count(said.count)}</button>}
      {onFork && <button className="row tap" type="button" onClick={onFork}><span className="row-mark"><Keep /></span>{forkLabel()}</button>}
      {publish && <button className="row tap" type="button" aria-pressed={publish.on || publish.waits === true} onClick={publish.onTap}><span className="row-mark">{publish.goes ? <Going at={publish.goes} size={20} /> : publish.asks ? <Kept size={20} /> : <Publish on={publish.on} waits={publish.waits} size={20} />}</span>{publishSays(publish)}</button>}
      {onShare && <button className="row tap" type="button" onClick={onShare}><span className="row-mark"><Share /></span>Share</button>}
    </div>
  </>;
}

export function More({ page, favorite, reported, onFavorite, onReport, onClose, onHide, onToMine, onShown, onDelete, viaKey = null, onKey, head, from, living, onAsk, onChange, onWork }: {
  /** Plays a work of its line. */ onWork?: (page: string) => void;
  /** Says what to change in a work of its line, on the stage. */ onChange?: (page: string) => void;
  /** In Focus: the line to say what to change in it. */ onAsk?: () => void;
  /** Living (living.ts), where the place has it: whether this page is kept there, and the tap that keeps it or lets it go. */ living?: { on: boolean; onTap: () => void };
  /** From the Lounge's grid: the rail's own actions first (CardRows), and the menu stands at the foot, not at a rail. */ head?: ReactNode; from?: 'card';
  page: PageInfo; favorite: boolean; reported: boolean; onFavorite: () => void; /** Sent with the reason picked; the menu closes. */ onReport: (reason: ReportReason) => void; onClose: () => void;
  /** Its owner's alone, wherever it was opened: hide it out of Mine, move it from the Lounge to Mine (told whether it was hidden there), or delete it (each with ten seconds to undo). */ onHide?: () => void; onToMine?: (hidden: boolean) => void; onDelete?: () => void;
  /** A page its owner hid from Mine is back there (D3). */ onShown?: () => void;
  /** The key it was opened by, for its Details; its owner's new key, or none once the link is stopped. */ viaKey?: string | null; onKey?: (key: string | null) => void;
}): JSX.Element {
  // Details take the menu's place once they are in; until then the menu stays as it is (no waiting screen).
  const [details, setDetails] = useState<Details | null>(null);
  // Details grow out of the menu (owner 12-21: "디테일은 더 자연스럽게"): the glass keeps its place and is uncovered upward from
  // the menu's height to its own, while its lines rise in (styles.css), as iOS grows a menu into what it opens.
  const panel = useRef<HTMLDivElement>(null), was = useRef(0);
  // Its owner's changes are asked with it, so the panel grows once to its whole height, never twice.
  const [line, setLine] = useState<Line | null>(null), [lined, setLined] = useState(false);
  const showDetails = (): void => {
    void Promise.all([api.details(page.id, page.key ?? viaKey), own ? api.versions(page.id) : undefined, api.line(page.id, page.key ?? viaKey)]).then(([d, v, l]) => {
      if (!d) return;
      setLine(l);
      was.current = panel.current?.offsetHeight ?? 0;
      if (v) setChanges(v);
      setDetails(d);
    });
  };
  useLayoutEffect(() => {
    const el = panel.current, from = was.current;
    was.current = 0;
    if (!details || !el || !from || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const by = el.offsetHeight - from;
    if (by > 0) el.animate?.([{ clipPath: `inset(${by}px 0 0 0 round 24px)` }, { clipPath: 'inset(0 0 0 0 round 24px)' }], { duration: 320, easing: 'cubic-bezier(.22, 1, .36, 1)' });
  }, [details]);
  const allow = (on: boolean): void => { void api.allowRemix(page.id, on).then((r) => setDetails((d) => (d ? { ...d, allowRemix: r.on } : d)), () => undefined); };
  const relink = (stop: boolean): void => { void api.link(page.id, stop).then((r) => { if (!r) return; onKey?.(r.key); setDetails((d) => (d ? { ...d, link: { on: r.key !== null, key: r.key } } : d)); }); };
  // Whose it is, as the server answers (its owner alone gets `made`; undefined while it is asked). The owner's rows, and the
  // report for anyone else's, wait for that answer, so neither shows and then goes. The server refuses hide and delete to anyone else.
  const [own, setOwn] = useState<{ made: MadeBy | null; hidden?: true } | null | undefined>(undefined);
  useEffect(() => { let on = true; void api.ownPage(page.id).then((o) => { if (on) setOwn(o); }); return () => { on = false; }; }, [page.id]);
  // Its owner's changes come with the Details; bringing one back plays it again in the frame it is open in.
  const [changes, setChanges] = useState<PageVersion[] | undefined>(undefined);
  useEffect(() => { if (!details || !own || changes) return; let on = true; void api.versions(page.id).then((v) => { if (on) setChanges(v); }); return () => { on = false; }; }, [details !== null, own, page.id]);
  const restore = (version: number): void => { void api.restore(page.id, version).then((r) => {
    // Refused or not, the list is asked again (a refusal lets the chosen row go back).
    void api.versions(page.id).then(setChanges);
    if (!r) return;
    for (const f of document.querySelectorAll<HTMLIFrameElement>(`iframe[src^="/play/${page.id}?"]`)) f.src = f.src;
  }); };
  const keep = (version: number, on: boolean): void => { setChanges((l) => l?.map((v) => (v.version === version ? { ...v, kept: on } : v))); void api.keepVersion(page.id, version, on).then((r) => { if (!r) void api.versions(page.id).then(setChanges); }); };
  // Report opens the reasons in the menu's place; a reason sends it (report.ts REASONS). The list itself sends nothing.
  const [reasons, setReasons] = useState(false);
  const report = (): void => setReasons(true);
  // Escape closes the menu before the app hears it, so the talk under it does not fold too (outside review 12-11).
  useEffect(() => {
    // The line over it closes first, by itself.
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape' && !lined) { e.stopPropagation(); onClose(); } };
    addEventListener('keydown', key, true);
    return () => removeEventListener('keydown', key, true);
  }, [onClose, lined]);
  return <>
    <button className="veil more-veil tap" type="button" aria-label="Close" onClick={onClose} />
    <div ref={panel} className="more-menu" data-from={from} data-details={details && !reasons ? '' : undefined} role="dialog" aria-label={reasons ? `Report ${page.title}` : details ? `${page.title}, details` : page.title}>
      {reasons ? <>
        <small className="made-by">Report</small>
        <div className="rows reasons">
          {REASONS.map(([k, label]) => <button key={k} className="row tap" type="button" onClick={() => { onReport(k); onClose(); }}>{label}</button>)}
        </div>
      </> : details ? <>
        {/* Details as YouTube's description (owner 12-21): the page named once at the head, with its own ✕. */}
        <div className="more-head"><b>{page.title}</b><button className="tap" type="button" aria-label="Close details" onClick={onClose}><Close /></button></div>
        <DetailsView d={details} page={page.id} cat={categoryName(page.feat?.cat)} line={line} onLine={() => setLined(true)} onAllowRemix={own ? allow : undefined} onLink={own ? relink : undefined} exportFrom={own ? `/api/pages/${page.id}/export` : undefined} changes={own ? changes : undefined} onRestore={own ? restore : undefined} onKeep={own ? keep : undefined} /></> : <>
      {own?.made && <small className="made-by">{madeByLine(own.made).split(' · ').map((w, i) => <Fragment key={i}>{i ? ' · ' : ''}<span>{w}</span></Fragment>)}</small>}
      {head}
      {onAsk && <div className="rows"><AskRow onAsk={onAsk} /></div>}
      <div className="rows">
        <button className="row tap" type="button" aria-pressed={favorite} onClick={onFavorite}><span className="row-mark"><Star on={favorite} /></span>{favorite ? 'Favorited' : 'Favorite'}</button>
        {living && <button className="row tap" type="button" aria-pressed={living.on} onClick={living.onTap}><span className="row-mark"><Keep on={living.on} /></span>{living.on ? 'Kept in Living' : 'Keep in Living'}</button>}
        {page.id.startsWith('pg_') && <button className="row tap" type="button" onClick={showDetails}><span className="row-mark"><Info /></span>Details</button>}
      </div>
      {own === null && <div className="rows"><ReportRow armed={false} reported={reported} onTap={report} /></div>}
      {own?.hidden && <div className="rows">
        <button className="row tap" type="button" onClick={() => { void api.hidePage(page.id, false).then((ok) => { if (ok) { setOwn({ made: own.made }); onShown?.(); } }); }}><span className="row-mark"><Eye /></span>Show in Mine</button>
      </div>}
      {own && ((onHide && !own.hidden) || onToMine || onDelete) && <div className="rows">
        {onHide && !own.hidden && <HideRow onHide={onHide} />}
        {onToMine && <ToMineRow onToMine={() => onToMine(Boolean(own.hidden))} />}
        {onDelete && <DeleteRow onDelete={onDelete} />}
      </div>}
      </>}
    </div>
    {lined && line && <LineView line={line} page={page.id} viaKey={page.key ?? viaKey} onChange={onChange} onWork={onWork} onClose={() => setLined(false)} />}
  </>;
}
