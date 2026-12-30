import { Fragment, useEffect, useLayoutEffect, useRef, useState, type JSX, type ReactNode } from 'react';
import { api, type Details, type Line, type PageInfo } from './api.js';
import { Bubble, Close, Copy, Down, Eye, Flag, Going, Heart, Hide, Info, Keep, Kept, Plus, Publish, Share, Star, Trash, Fork, Check, GitHub, Letters, Chapters, Turn } from './icons.js';
import { forkLabel } from './fork.js';
import { copySoon } from './copy-soon.js';
import { lift } from './keyboard.js';
import { withKeys } from './withkeys.js';
import { repoName, repoOf } from '../../src/page/repo.js';
import { publishSays } from './Rail.js';
import { Says } from './Build.js';
import { EST, tookOf } from './took.js';
import { madeByLine, nameOf, type MadeBy } from './madeby.js';
import { categoryName } from './category.js';
import { LineRow } from './LineStrip.js';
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

/** The repository a page is built from (src/page/repo.ts), put, changed or, emptied, taken off by its maker, where the row stands. */
function RepoRow({ repo, onRepo }: { repo?: string | undefined; onRepo: (repo: string) => Promise<unknown> }): JSX.Element {
  const [draft, setDraft] = useState<string | null>(null), [wrong, setWrong] = useState<string | null>(null), [going, setGoing] = useState(false);
  const box = useRef<HTMLDivElement>(null), field = useRef<HTMLInputElement>(null), editing = draft !== null;
  // With the keys up, the menu's foot rests on them (keyboard.ts lift), as the comments' does.
  useEffect(() => {
    const vv = window.visualViewport, el = box.current?.closest<HTMLElement>('.more-menu');
    if (!editing || !vv || !el) return;
    const calm = Math.max(innerHeight, vv.height);
    const follow = (): void => {
      const l = lift({ calm, inner: innerHeight, vvHeight: vv.height, vvTop: vv.offsetTop, typing: document.activeElement === field.current });
      el.style.bottom = l ? `${l.bottom + 8}px` : ''; el.style.maxHeight = l ? `${l.height}px` : '';
      box.current?.scrollIntoView({ block: 'nearest' });
    };
    follow(); const off = withKeys(follow);
    return () => { off(); el.style.bottom = ''; el.style.maxHeight = ''; };
  }, [editing]);
  // What was wrong with it is said under it, in sight.
  useEffect(() => { if (wrong) box.current?.scrollIntoView({ block: 'nearest' }); }, [wrong]);
  const save = async (): Promise<void> => {
    const v = (draft ?? '').trim();
    if (going) return;
    if (v && !repoOf(v)) { setWrong('That is not a GitHub repository'); return; }
    setGoing(true);
    try { await onRepo(v); setDraft(null); } catch { setWrong('Not saved. Try again'); } finally { setGoing(false); }
  };
  if (!editing) return <button className="row tap" type="button" onClick={() => { setWrong(null); setDraft(repo ? `github.com/${repoName(repo)}` : ''); }}><span className="row-mark"><GitHub /></span>{repo ? 'Change GitHub link' : 'Add GitHub link'}</button>;
  return <div ref={box} className="repo-field">
    <form className="row" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <span className="row-mark"><GitHub /></span>
      <input ref={field} className="pf-input" type="text" inputMode="url" enterKeyHint="done" autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} autoFocus maxLength={500} aria-label="GitHub link" aria-invalid={wrong !== null}
        placeholder="github.com/you/work" value={draft} onFocus={(e) => e.currentTarget.select()} onChange={(e) => { setDraft(e.target.value); setWrong(null); }}
        onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setDraft(null); } }} />
      <button className="tap" type="submit" aria-label="Save GitHub link" disabled={going}><Check /></button>
    </form>
    {wrong && <small className="made-by" role="alert">{wrong}</small>}
  </div>;
}

/** What it took to make, as one line of its facts; what Est. means comes under it as it is pressed. */
function Took({ b }: { b: NonNullable<Details['build']> }): JSX.Element {
  const [open, setOpen] = useState(false), says = tookOf(b).map((t) => <Says key={t.key} t={t} />);
  if (b.est_cost_usd === undefined) return <small className="made-by took-line">{says}</small>;
  return <><button className="made-by took-line" type="button" aria-expanded={open} onClick={() => setOpen(!open)}>{says}</button>{open && <small className="made-by took-est">{EST}{b.pricing_basis && ` · ${b.pricing_basis}`}</small>}</>;
}

/**
 * A page's Details (the upload pivot, D6), in the menu's own place: its numbers in a row of figures, who uploaded it and
 * its files; its owner alone sees views and people, and stops or renews its link (a stop takes two taps, as a report does).
 */
export function DetailsView({ d, cat, line, onLine, onLink, exportFrom, onAllowRemix, onRepo }: { /** Its owner's: says the repository it is built from. */ onRepo?: ((repo: string) => Promise<unknown>) | undefined; d: Details; /** The line it stands in, and the tap that opens it: shown once it has more than one step. */ line?: Line | null; onLine?: () => void; /** The one category the work is shown under. */ cat?: string | null; onLink?: (stop: boolean) => void; /** Its owner's: whether others may remix it. */ onAllowRemix?: (on: boolean) => void; /** Its owner's: where the page is taken out as it was sent (src/page/export.ts). */ exportFrom?: string; }): JSX.Element {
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
    <div className="more-about">
      {d.subtitle && <p className="says">{d.subtitle}</p>}
      {counts && <p className="counts">{counts}</p>}
      {(d.views ?? 0) > 0 && <small className="made-by">{d.byLink ?? 0} by link · {d.byLounge ?? 0} from the Lounge</small>}
      {d.provenance?.sponsor && <small className="made-by">Sponsored by <span>{d.provenance.sponsor}</span></small>}
      {d.provenance?.disclosure && <small className="made-by">{d.provenance.disclosure}</small>}
      {d.commerce && <small className="made-by">{d.commerce.product}{d.commerce.currency ? ` · ${priceOf(d.commerce.price!, d.commerce.currency)}` : ''}{d.commerce.url ? <> · <a href={d.commerce.url} target="_blank" rel="noopener noreferrer nofollow ugc">{new URL(d.commerce.url).hostname}</a></> : null}</small>}
      {d.first && <small className="made-by"><span>{d.first.name}</span> · <span>{new Date(d.first.at).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}</span></small>}
      {d.remixedFrom && <small className="made-by">Spin-off of {d.remixedFrom.open ? <a href={`/?p=${d.remixedFrom.id}`}>{d.remixedFrom.title}</a> : d.remixedFrom.title}</small>}
      {d.with && <small className="made-by">With {d.with.map((w, i) => <span key={w.id}>{i ? ', ' : ''}<a href={`/?p=${w.id}`}>{w.title}</a></span>)}</small>}
      {d.original && <small className="made-by">Original: <a href={`/?p=${d.original.id}`}>{d.original.title}</a></small>}
      {d.repo && <small className="made-by">GitHub · <a href={d.repo} target="_blank" rel="noopener noreferrer nofollow ugc">{repoName(d.repo)}</a></small>}
      {d.openSource && <small className="made-by stands">Open source, as its maker lists it · {d.openSource.map((o, i) => <Fragment key={o.url}>{i ? ', ' : ''}<a href={o.url} target="_blank" rel="noopener noreferrer nofollow ugc">{o.name}</a>{o.license ? ` (${o.license})` : ''}</Fragment>)}</small>}
      {d.found && <small className="made-by stands">Open source in its code · {d.found.map((o, i) => <Fragment key={o.url}>{i ? ', ' : ''}<a href={o.url} target="_blank" rel="noopener noreferrer nofollow ugc">{o.name}</a>{o.license ? ` (${o.license})` : ''}</Fragment>)}</small>}
      {cat && <small className="made-by">{cat}</small>}
      {models.length > 0 && <small className="made-by">Made with {models.map((m, i) => <Fragment key={m}>{i ? ' + ' : ''}<span>{m}</span></Fragment>)}</small>}
      {d.build && <Took b={d.build} />}
      {d.provenance?.attribution && <small className="made-by">Credits · {d.provenance.attribution}</small>}
      <small className="made-by">{who ? <span>Uploaded by {who}</span> : null}{who ? ' · ' : ''}<span>{d.files.n} {d.files.n === 1 ? 'file' : 'files'} · {sizeOf(d.files.bytes)}</span></small>
    </div>
    {line && line.nodes.length > 1 && onLine && <LineRow line={line} onOpen={onLine} />}
    {((d.link && onLink) || exportFrom) && <div className="rows">
      {d.link && onLink && <button className="row tap" type="button" onClick={() => onLink(false)}><span className="row-mark"><Copy /></span>New link</button>}
      {exportFrom && <a className="row tap" href={exportFrom} download><span className="row-mark"><Down /></span>Export as sent</a>}
    </div>}
    {((d.allowRemix !== undefined && onAllowRemix) || onRepo) && <div className="rows">
      {d.allowRemix !== undefined && onAllowRemix && <button className="row tap" type="button" aria-pressed={d.allowRemix} onClick={() => onAllowRemix(!d.allowRemix)}><span className="row-mark"><Fork size={20} /></span>Allow spin-offs{d.allowRemix && <span className="row-tail"><Check /></span>}</button>}
      {onRepo && <RepoRow repo={d.repo} onRepo={onRepo} />}
    </div>}
    {stop && <div className="rows">{stop}</div>}
  </>;
}

/** A person's own work, or one whose maker lets others make spin-offs of it: said to it where it plays (AskLine.tsx). */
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

export function More({ rest = false, reason = false, page, favorite, reported, onFavorite, onReport, onClose, onHide, onToMine, onShown, onDelete, tells = false, onTell, viaKey = null, onKey, head, from, living, written, onAsk, onBring, onPast, onLine, onChapters, onTurn, handle }: {
  /** In Focus: its other chapters, and the other face of it, where it has them. */ onChapters?: (() => void) | undefined; onTurn?: (() => void) | undefined;
  /** Opens on what is told of the work; and asked before that is told: true, and something else is in the way. */ tells?: boolean; onTell?: () => boolean;
  /** Plays it with its line laid under it. */ onLine: () => void;
  /** In Focus: the line to say what to change in it. */ onAsk?: () => void; /** The same line, with the works that can be put with it. */ onBring?: (() => void) | undefined; /** To what they said to it and what came of it, where there is any. */ onPast?: (() => void) | undefined;
  /** Living (living.ts), where the place has it: whether this page is kept there, and the tap that keeps it or lets it go. */ living?: { on: boolean; onTap: () => void };
  /** A work played in this device's tongue, or any while they are played as written (tongue.ts): whether they are, and the tap that turns it over. */ written?: { on: boolean; onTap: () => void } | undefined;
  /** From the Lounge's grid: the rail's own actions first (CardRows), and the menu stands at the foot, not at a rail. */ head?: ReactNode; from?: 'card';
  /** What names the version of their own that is on stage to an agent. */ handle?: string;
  /** From what the work is (About.tsx): only what has no place there. */ rest?: boolean; /** Straight to the reasons a page is reported. */ reason?: boolean; page: PageInfo; favorite: boolean; reported: boolean; onFavorite: () => void; /** Sent with the reason picked; the menu closes. */ onReport: (reason: ReportReason) => void; onClose: () => void;
  /** Its owner's alone, wherever it was opened: hide it out of Mine, move it from the Lounge to Mine (told whether it was hidden there), or delete it (each with ten seconds to undo). */ onHide?: () => void; onToMine?: (hidden: boolean) => void; onDelete?: () => void;
  /** A page its owner hid from Mine is back there (D3). */ onShown?: () => void;
  /** The key it was opened by, for its Details; its owner's new key, or none once the link is stopped. */ viaKey?: string | null; onKey?: (key: string | null) => void;
}): JSX.Element {
  const [taken, setTaken] = useState(false);
  // Details take the menu's place once they are in; until then the menu stays as it is (no waiting screen).
  const [details, setDetails] = useState<Details | null>(null);
  // Details grow out of the menu (owner 12-21: "디테일은 더 자연스럽게"): the glass keeps its place and is uncovered upward from
  // the menu's height to its own, while its lines rise in (styles.css), as iOS grows a menu into what it opens.
  const panel = useRef<HTMLDivElement>(null), was = useRef(0);
  // Its line is asked with it, so the panel grows once to its whole height, never twice.
  const [line, setLine] = useState<Line | null>(null);
  const showDetails = (): void => {
    void Promise.all([api.details(page.id, page.key ?? viaKey), api.line(page.id, page.key ?? viaKey)]).then(([d, l]) => {
      if (!d) return;
      setLine(l);
      was.current = panel.current?.offsetHeight ?? 0;
      setDetails(d);
    });
  };
  useEffect(() => { if (tells) showDetails(); }, []);
  useLayoutEffect(() => {
    const el = panel.current, from = was.current;
    was.current = 0;
    if (!details || !el || !from || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const by = el.offsetHeight - from;
    if (by > 0) el.animate?.([{ clipPath: `inset(${by}px 0 0 0 round 24px)` }, { clipPath: 'inset(0 0 0 0 round 24px)' }], { duration: 320, easing: 'cubic-bezier(.22, 1, .36, 1)' });
  }, [details]);
  const allow = (on: boolean): void => { void api.allowRemix(page.id, on).then((r) => setDetails((d) => (d ? { ...d, allowRemix: r.on } : d)), () => undefined); };
  const keepRepo = async (v: string): Promise<void> => { const r = await api.repo(page.id, v); setDetails((d) => { if (!d) return d; const { repo: _, ...rest } = d; return r.repo ? { ...rest, repo: r.repo } : rest; }); };
  const relink = (stop: boolean): void => { void api.link(page.id, stop ? 'stop' : 'new').then((r) => { if (!r) return; onKey?.(r.key); setDetails((d) => (d ? { ...d, link: { on: r.key !== null, key: r.key } } : d)); }); };
  // Whose it is, as the server answers (its owner alone gets `made`; undefined while it is asked). The owner's rows, and the
  // report for anyone else's, wait for that answer, so neither shows and then goes. The server refuses hide and delete to anyone else.
  const [own, setOwn] = useState<{ made: MadeBy | null; hidden?: true } | null | undefined>(undefined);
  useEffect(() => { let on = true; void api.ownPage(page.id).then((o) => { if (on) setOwn(o); }); return () => { on = false; }; }, [page.id]);
  // Report opens the reasons in the menu's place; a reason sends it (report.ts REASONS). The list itself sends nothing.
  const [reasons, setReasons] = useState(reason);
  const report = (): void => setReasons(true);
  // Escape closes the menu before the app hears it, so the talk under it does not fold too (outside review 12-11).
  useEffect(() => {
    // A field in it lets go of itself first.
    const key = (e: KeyboardEvent): void => { if (e.target instanceof HTMLInputElement) return; if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    addEventListener('keydown', key, true);
    return () => removeEventListener('keydown', key, true);
  }, [onClose]);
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
        <DetailsView d={details} cat={categoryName(page.feat?.cat)} line={line} onLine={onLine} onAllowRemix={own ? allow : undefined} onRepo={own ? keepRepo : undefined} onLink={own ? relink : undefined} exportFrom={own ? `/api/pages/${page.id}/export` : undefined} /></> : <>
      {own?.made && <small className="made-by">{madeByLine(own.made).split(' · ').map((w, i) => <Fragment key={i}>{i ? ' · ' : ''}<span>{w}</span></Fragment>)}</small>}
      {head}
      {(onChapters || onTurn) && <div className="rows">{onChapters && <button className="row tap" type="button" onClick={onChapters}><span className="row-mark"><Chapters /></span>Chapters</button>}
        {onTurn && <button className="row tap" type="button" onClick={onTurn}><span className="row-mark"><Turn /></span>Turn over</button>}</div>}
      {(onAsk || onPast) && <div className="rows">{onAsk && <AskRow onAsk={onAsk} />}
        {onBring && <button className="row tap" type="button" onClick={onBring}><span className="row-mark"><Plus size={20} /></span>Put another work with it</button>}
        {onPast && <button className="row tap" type="button" onClick={onPast}><span className="row-mark"><Bubble size={20} /></span>What you said</button>}</div>}
      <div className="rows">
        {!rest && <button className="row tap" type="button" aria-pressed={favorite} onClick={onFavorite}><span className="row-mark"><Star on={favorite} /></span>{favorite ? 'Favorited' : 'Favorite'}</button>}
        {handle && <button className="row tap" type="button" onClick={() => void copySoon(Promise.resolve(`tiffin ${handle}`)).then((ok) => { if (ok) setTaken(true); })}><span className="row-mark">{taken ? <Check /> : <Copy />}</span>{taken ? 'Copied' : 'Copy this version for an agent'}</button>}
        {living && <button className="row tap" type="button" aria-pressed={living.on} onClick={living.onTap}><span className="row-mark"><Keep on={living.on} /></span>{living.on ? 'Kept in Living' : 'Keep in Living'}</button>}
        {written && !rest && <button className="row tap" type="button" aria-pressed={written.on} onClick={written.onTap}><span className="row-mark"><Letters /></span>Original language{written.on && <span className="row-tail"><Check /></span>}</button>}
        {page.id.startsWith('pg_') && <button className="row tap" type="button" onClick={() => { if (!onTell?.()) showDetails(); }}><span className="row-mark"><Info /></span>Details</button>}
      </div>
      {own === null && !rest && <div className="rows"><ReportRow armed={false} reported={reported} onTap={report} /></div>}
      {own?.hidden && <div className="rows">
        <button className="row tap" type="button" onClick={() => { void api.hidePage(page.id, false).then((ok) => { if (ok) { setOwn({ made: own.made }); onShown?.(); } }); }}><span className="row-mark"><Eye /></span>Show in Mine</button>
      </div>}
      {own && ((onHide && !own.hidden) || onToMine || (onDelete && !rest)) && <div className="rows">
        {onHide && !own.hidden && <HideRow onHide={onHide} />}
        {onToMine && <ToMineRow onToMine={() => onToMine(Boolean(own.hidden))} />}
        {onDelete && !rest && <DeleteRow onDelete={onDelete} />}
      </div>}
      </>}
    </div>
  </>;
}
