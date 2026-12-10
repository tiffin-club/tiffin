import { useEffect, useRef, useState, type JSX } from 'react';
import { api, type PageInfo, type Remark, type Thread } from './api.js';
import { Close, Send, ThumbDown, ThumbUp } from './icons.js';

/*
 * What people say under a Lounge page (owner 12-11: "댓글창 유튜브 처럼"), as YouTube's comments are: a header with the
 * count and Top / Newest, each comment with its thumbs and Reply, replies folded under "N replies", the field at the foot
 * with your own face. Campsite's grammar, ported. The words are YouTube's own.
 */
type Top = Remark & { replies: Remark[] };
const ago = (at: number): string => { const s = (Date.now() - at) / 1000; return s < 60 ? 'now' : s < 3600 ? `${Math.floor(s / 60)}m` : s < 86400 ? `${Math.floor(s / 3600)}h` : `${Math.floor(s / 86400)}d`; };
const Chevron = ({ up }: { up: boolean }): JSX.Element => <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" style={{ transform: up ? 'rotate(180deg)' : 'none' }}><path d="m6 9 6 6 6-6" /></svg>;
const Face = ({ name, picture, size }: { name: string; picture: string; size: number }): JSX.Element => picture
  ? <img className="c-face" style={{ width: size, height: size }} src={picture} alt="" referrerPolicy="no-referrer" />
  : <span className="c-face" style={{ width: size, height: size, fontSize: size * .42 }}>{name.charAt(0).toUpperCase()}</span>;

export function Comments({ page, me, onClose, onCount, onNeedSignIn }: { page: PageInfo; me: { name: string; picture: string } | null; onClose: () => void; onCount: (n: number) => void; onNeedSignIn: () => void }): JSX.Element {
  const [thread, setThread] = useState<Thread | null>(null);
  const [sort, setSort] = useState<'top' | 'new'>('top');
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
    if (!me) { onNeedSignIn(); return; }
    try {
      const t = await api.comment(page.id, text, to?.id);
      take(t); setDraft('');
      if (to) setOpen((o) => ({ ...o, [to.id]: true })); else setSort('new');
      setTo(null);
    } catch { /* kept in the field: nothing was sent */ }
  };
  // The thumb answers the tap at once; the server's list replaces it, and a refusal puts it back.
  const vote = (r: Remark, v: 'up' | 'down'): void => {
    if (!me) { onNeedSignIn(); return; }
    const next = (r.liked && v === 'up') || (r.disliked && v === 'down') ? 'none' : v, before = thread;
    const mark = (x: Remark): Remark => (x.id !== r.id ? x : { ...x, liked: next === 'up', disliked: next === 'down', likes: Math.max(0, x.likes + (next === 'up' ? 1 : 0) - (x.liked ? 1 : 0)) });
    setThread((t) => (t ? { ...t, items: t.items.map((c) => ({ ...mark(c), replies: c.replies.map(mark) })) } : t));
    api.voteComment(r.id, next).then(take, () => setThread(before));
  };
  const remove = (id: string): void => { void api.deleteComment(id).then(take, () => undefined); };
  const items: Top[] = thread ? (sort === 'top' ? [...thread.items].sort((a, b) => b.likes - a.likes || b.at - a.at) : [...thread.items].sort((a, b) => b.at - a.at)) : [];
  const row = (r: Remark, parent: Top, reply: boolean): JSX.Element => <div key={r.id} className="c-row" data-reply={reply ? '' : undefined}>
    <Face name={r.name} picture={r.picture} size={reply ? 24 : 40} />
    <div className="c-body">
      <div className="c-meta"><b>@{r.name}</b><span>{ago(r.at)}</span></div>
      <div className="c-text">{r.text}</div>
      <div className="c-actions">
        <button className="tap" type="button" aria-label="Like" aria-pressed={r.liked} onClick={() => vote(r, 'up')}><ThumbUp on={r.liked} />{r.likes > 0 ? r.likes : ''}</button>
        <button className="tap" type="button" aria-label="Dislike" aria-pressed={r.disliked} onClick={() => vote(r, 'down')}><ThumbDown on={r.disliked} /></button>
        <button className="tap" type="button" onClick={() => { setTo({ id: parent.id, name: r.name }); field.current?.focus(); }}>Reply</button>
        {r.mine && <button className="tap" type="button" onClick={() => remove(r.id)}>Delete</button>}
      </div>
    </div>
  </div>;
  return <>
    <button className="veil tap" type="button" aria-label="Close" onClick={onClose} />
    <section className="comments" role="dialog" aria-label="Comments">
      <i className="sheet-grip" aria-hidden="true" />
      <div className="c-head"><b>Comments</b><span>{thread && thread.count > 0 ? thread.count : ''}</span>
        <button className="tap c-x" type="button" aria-label="Close" onClick={onClose}><Close /></button></div>
      <div className="c-chips"><button className="tap" type="button" aria-pressed={sort === 'top'} onClick={() => setSort('top')}>Top</button><button className="tap" type="button" aria-pressed={sort === 'new'} onClick={() => setSort('new')}>Newest</button></div>
      <div className="c-list" aria-busy={thread === null}>
        {items.map((c) => <div key={c.id} className="c-thread">
          {row(c, c, false)}
          {c.replies.length > 0 && <button className="tap c-fold" type="button" aria-expanded={Boolean(open[c.id])} onClick={() => setOpen((o) => ({ ...o, [c.id]: !o[c.id] }))}><Chevron up={Boolean(open[c.id])} />{c.replies.length} {c.replies.length === 1 ? 'reply' : 'replies'}</button>}
          {open[c.id] && c.replies.map((r) => row(r, c, true))}
        </div>)}
      </div>
      {to && <div className="c-to"><span>@{to.name}</span><button className="tap" type="button" aria-label="Cancel reply" onClick={() => setTo(null)}><Close /></button></div>}
      <div className="c-compose">
        <Face name={me?.name ?? '?'} picture={me?.picture ?? ''} size={36} />
        <div className="c-field">
          <input ref={field} type="text" enterKeyHint="send" maxLength={500} placeholder={to ? 'Add a reply…' : 'Add a comment…'} aria-label="Add a comment" value={draft}
            onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void post(); }} />
          {draft.trim() && <button className="tap c-send" type="button" aria-label="Post" onClick={() => void post()}><Send /></button>}
        </div>
      </div>
    </section>
  </>;
}
