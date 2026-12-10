import { useEffect, useRef, useState, type JSX } from 'react';
import { api, type PageInfo, type Remark, type Thread } from './api.js';
import { Close, Send } from './icons.js';

/*
 * What people say under a Lounge page (owner 12-11), in Campsite's grammar: a comment, its replies folded under a chevron
 * with their number, your own can go. A sheet from the foot, as the page's More is. No words stand in for a shape: an
 * empty list is empty, the send is an arrow, a reply is a turned arrow.
 */
const ago = (at: number): string => { const s = (Date.now() - at) / 1000; return s < 60 ? '·' : s < 3600 ? `${Math.floor(s / 60)}m` : s < 86400 ? `${Math.floor(s / 3600)}h` : `${Math.floor(s / 86400)}d`; };
const Reply = (): JSX.Element => <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M10 6 4 12l6 6M4 12h9a7 7 0 0 1 7 7" /></svg>;
const Chevron = ({ up }: { up: boolean }): JSX.Element => <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" style={{ transform: up ? 'rotate(180deg)' : 'none' }}><path d="m6 9 6 6 6-6" /></svg>;
const Face = ({ r }: { r: Remark }): JSX.Element => r.picture ? <img className="c-face" src={r.picture} alt="" referrerPolicy="no-referrer" /> : <span className="c-face">{r.name.charAt(0).toUpperCase()}</span>;

export function Comments({ page, signedIn, onClose, onCount, onNeedSignIn }: { page: PageInfo; signedIn: boolean; onClose: () => void; onCount: (n: number) => void; onNeedSignIn: () => void }): JSX.Element {
  const [thread, setThread] = useState<Thread | null>(null);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [draft, setDraft] = useState('');
  const [to, setTo] = useState<{ id: string; name: string } | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const take = (t: Thread): void => { setThread(t); onCount(t.count); };
  // An unread list is asked again, never shown as an empty one.
  useEffect(() => {
    let on = true, t = 0;
    const go = (): void => { api.comments(page.id).then((r) => { if (on) take(r); }, () => { if (on) t = window.setTimeout(go, 3000); }); };
    go();
    return () => { on = false; clearTimeout(t); };
  }, [page.id]);
  // Escape closes the sheet before the app hears it, as More's does.
  useEffect(() => {
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    addEventListener('keydown', key, true);
    return () => removeEventListener('keydown', key, true);
  }, [onClose]);
  const post = async (): Promise<void> => {
    const text = draft.trim();
    if (!text) return;
    if (!signedIn) { onNeedSignIn(); return; }
    try {
      const t = await api.comment(page.id, text, to?.id);
      take(t); setDraft('');
      if (to) setOpen((o) => ({ ...o, [to.id]: true }));
      setTo(null);
    } catch { /* kept in the field: nothing was sent */ }
  };
  const remove = (id: string): void => { void api.deleteComment(id).then(take, () => undefined); };
  const row = (r: Remark, top: (Remark & { replies: Remark[] }) | null): JSX.Element => <div key={r.id} className="c-row" data-reply={top ? '' : undefined}>
    <Face r={r} />
    <div className="c-body">
      <div className="c-meta"><b>{r.name}</b><span>{ago(r.at)}</span></div>
      <div className="c-text">{r.text}</div>
    </div>
    <div className="c-tools">
      {!top && <button className="tap" type="button" aria-label="Reply" onClick={() => { setTo({ id: r.id, name: r.name }); field.current?.focus(); }}><Reply /></button>}
      {r.mine && <button className="tap" type="button" aria-label="Delete" onClick={() => remove(r.id)}><Close /></button>}
    </div>
  </div>;
  return <>
    <button className="veil tap" type="button" aria-label="Close" onClick={onClose} />
    <div className="sheet c-sheet" role="dialog" aria-label={page.title}>
      <i className="sheet-grip" aria-hidden="true" />
      <div className="c-list" aria-busy={thread === null}>
        {thread?.items.map((c) => <div key={c.id} className="c-thread">
          {row(c, null)}
          {c.replies.length > 0 && <button className="tap c-fold" type="button" aria-expanded={Boolean(open[c.id])} onClick={() => setOpen((o) => ({ ...o, [c.id]: !o[c.id] }))}><Chevron up={Boolean(open[c.id])} />{c.replies.length}</button>}
          {open[c.id] && c.replies.map((r) => row(r, c))}
        </div>)}
      </div>
      <div className="c-compose">
        {to && <button className="tap c-to" type="button" aria-label="Cancel reply" onClick={() => setTo(null)}>@{to.name}<Close /></button>}
        <input ref={field} type="text" enterKeyHint="send" maxLength={500} aria-label="Comment" value={draft}
          onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void post(); }} />
        <button className="tap c-send" type="button" aria-label="Post" disabled={!draft.trim()} onClick={() => void post()}><Send /></button>
      </div>
    </div>
  </>;
}
