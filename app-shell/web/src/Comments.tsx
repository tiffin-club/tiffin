import { useEffect, useRef, useState, type JSX } from 'react';
import { tintOf } from './initial.js';
import { api, type PageInfo, type Remark, type Thread } from './api.js';
import { Close, Dots, Heart, Person, Send, ThumbDown, ThumbUp, Trash } from './icons.js';
import { lift } from './keyboard.js';
import { ReportRow } from './More.js';
import { ARMED_FOR, reportTap } from './report.js';
import { useDragToClose } from './drag-close.js';

/*
 * What people say under a Lounge page ("댓글창 유튜브 처럼"), as YouTube's comments are: a header with the
 * count and Top / Newest, each comment with its thumbs and Reply, replies folded under "N replies", the field at the foot
 * with your own face. Campsite's grammar, ported. The words are YouTube's own.
 */
type Top = Remark & { replies: Remark[] };
const ago = (at: number): string => { const s = (Date.now() - at) / 1000; return s < 60 ? 'now' : s < 3600 ? `${Math.floor(s / 60)}m` : s < 86400 ? `${Math.floor(s / 3600)}h` : `${Math.floor(s / 86400)}d`; };
const Chevron = ({ up }: { up: boolean }): JSX.Element => <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" style={{ transform: up ? 'rotate(180deg)' : 'none' }}><path d="m6 9 6 6 6-6" /></svg>;
const Face = ({ name, picture, size }: { name: string; picture: string; size: number }): JSX.Element => picture
  ? <img className="c-face" style={{ width: size, height: size }} src={picture} alt="" referrerPolicy="no-referrer" />
  : <span className="c-face" style={{ width: size, height: size, fontSize: size * .42, background: tintOf(name), color: '#fff' }}>{name.charAt(0).toUpperCase()}</span>;

/** What was begun and not sent, by page: turning to the next work and back finds it, and a new release waits for it. */
const drafts = new Map<string, string>();
export const drafting = (): boolean => drafts.size > 0;
/** Beside the stage: how long a work stays on it before its comments are asked for, and how often they are asked again. */
const RESTS = 250, AGAIN = 20_000;

/** A sheet over the page; or `docked`, a column beside the stage that stays while the works turn, its field at the head as on a computer. */
export function Comments({ page, me, onClose, onCount, onNeedSignIn, docked = false, write = false, bare = false }: { /** Within the work screen (Beside.tsx): the thread and the field under it, and nothing round them. */ bare?: boolean; docked?: boolean; /** Opened to write: the field has the keyboard. */ write?: boolean; page: PageInfo; me: { name: string; picture: string } | null; onClose: () => void; onCount: (n: number) => void; onNeedSignIn: () => void }): JSX.Element {
  const [thread, setThread] = useState<Thread | null>(null);
  const [sort, setSort] = useState<'top' | 'new'>('top');
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [draft, setDraft] = useState(() => drafts.get(page.id) ?? '');
  useEffect(() => { if (draft.trim()) drafts.set(page.id, draft); else drafts.delete(page.id); }, [draft]);
  const [to, setTo] = useState<{ id: string; name: string } | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLElement>(null);
  // The ⋮ menu of one comment, and a report armed in it (two taps, report.ts).
  const [menu, setMenu] = useState<string | null>(null);
  // Whether the open menu goes up: a comment low in the list has no room under it.
  const [up, setUp] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  // Down with the finger to close, as the grip says (sheet.ts); the × and Escape stay.
  useDragToClose(panel, list, onClose, docked);
  const [armed, setArmed] = useState(false);
  useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(false), ARMED_FOR); return () => clearTimeout(t); }, [armed]);
  useEffect(() => { setArmed(false); }, [menu]);
  // With the keys up, the panel's foot rests on them (keyboard.ts lift).
  useEffect(() => {
    const vv = window.visualViewport, el = panel.current;
    if (!vv || !el || docked) return;
    let calm = Math.max(innerHeight, vv.height);
    const follow = (): void => {
      const typing = document.activeElement === field.current;
      if (!typing) calm = Math.max(innerHeight, vv.height);
      const l = lift({ calm, inner: innerHeight, vvHeight: vv.height, vvTop: vv.offsetTop, typing });
      el.style.bottom = l ? l.bottom + 'px' : '';
      el.style.maxHeight = l ? l.height + 'px' : '';
      // Over the keys there is no home bar under the field: no room is left for it.
      if (l) el.dataset.keys = ''; else delete el.dataset.keys;
    };
    vv.addEventListener('resize', follow); vv.addEventListener('scroll', follow);
    field.current?.addEventListener('focus', follow); field.current?.addEventListener('blur', follow);
    return () => { vv.removeEventListener('resize', follow); vv.removeEventListener('scroll', follow); };
  }, []);
  /** Each answer to the person's own act, so a list asked for before it is not laid over it. */
  const acts = useRef(0);
  const take = (t: Thread): void => { acts.current++; setThread(t); onCount(t.count); };
  // An unread list is asked again, never shown as an empty one.
  useEffect(() => {
    let on = true, t = 0;
    const go = (): void => { api.comments(page.id).then((r) => { if (on) take(r); }, () => { if (on) t = window.setTimeout(go, 3000); }); };
    if (docked) t = window.setTimeout(go, RESTS); else go();
    // Left open beside the stage, it hears what others say meanwhile.
    const again = docked ? window.setInterval(() => { if (document.hidden) return; const n = acts.current; void api.comments(page.id).then((r) => { if (on && n === acts.current) take(r); }, () => undefined); }, AGAIN) : 0;
    return () => { on = false; clearTimeout(t); clearInterval(again); };
  }, [page.id]);
  // Escape closes the sheet before the app hears it, as More's does.
  // Beside the stage it covers nothing: Escape is the app's, which shuts it in its turn (App.tsx).
  useEffect(() => {
    if (docked) return;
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
  const remove = (id: string): void => { setMenu(null); void api.deleteComment(id).then(take, () => undefined); };
  const heart = (r: Remark): void => { void api.heartComment(r.id, !r.hearted).then(take, () => undefined); };
  const report = (r: Remark): void => {
    if (!me) { onNeedSignIn(); return; }
    if (reportTap(armed) === 'arm') { setArmed(true); return; }
    setArmed(false);
    void api.reportComment(r.id).then((t) => { take(t); setMenu(null); }, () => undefined);
  };
  const items: Top[] = thread ? (sort === 'top' ? [...thread.items].sort((a, b) => b.likes - a.likes || b.at - a.at) : [...thread.items].sort((a, b) => b.at - a.at)) : [];
  const row = (r: Remark, parent: Top, reply: boolean): JSX.Element => <div key={r.id} className="c-row" data-reply={reply ? '' : undefined} data-menu={menu === r.id ? '' : undefined}>
    <Face name={r.name} picture={r.picture} size={reply ? 24 : 40} />
    <div className="c-body">
      <div className="c-meta"><b data-maker={r.maker || undefined}>@{r.name}</b>{r.app && <span className="c-app">with {r.app}</span>}<span>{ago(r.at)}</span></div>
      <div className="c-text">{r.text}</div>
      <div className="c-actions">
        <button className="tap" type="button" aria-label="Like" aria-pressed={r.liked} onClick={() => vote(r, 'up')}><ThumbUp on={r.liked} />{r.likes > 0 ? r.likes : ''}</button>
        <button className="tap" type="button" aria-label="Dislike" aria-pressed={r.disliked} onClick={() => vote(r, 'down')}><ThumbDown on={r.disliked} /></button>
        <button className="tap" type="button" onClick={() => { setTo({ id: parent.id, name: r.name }); field.current?.focus(); }}>Reply</button>
        {!reply && (thread?.owner ? <button className="tap" type="button" aria-label="Heart" aria-pressed={r.hearted} onClick={() => heart(r)}><Heart on={r.hearted} size={18} /></button>
          : r.hearted && <span className="c-hearted"><Heart on size={18} /></span>)}
      </div>
    </div>
    <div className="c-more">
      <button className="tap" type="button" aria-label="More" aria-expanded={menu === r.id} onClick={(e) => { setUp(e.currentTarget.getBoundingClientRect().bottom + 130 > (list.current?.getBoundingClientRect().bottom ?? 0)); setMenu(menu === r.id ? null : r.id); }}><Dots /></button>
      {menu === r.id && <><button className="c-catch" type="button" aria-label="Close" onClick={() => setMenu(null)} />
        <div className="c-menu rows" data-up={up || undefined}>
          {(r.mine || thread?.owner) && <button className="row tap" type="button" onClick={() => remove(r.id)}><span className="row-mark"><Trash /></span>Delete</button>}
          {!r.mine && <ReportRow armed={armed} reported={r.reported} onTap={() => report(r)} />}
        </div></>}
    </div>
  </div>;
  const compose = <>
    {to && <div className="c-to"><span>@{to.name}</span><button className="tap" type="button" aria-label="Cancel reply" onClick={() => setTo(null)}><Close /></button></div>}
    <div className="c-compose">
      {me ? <Face name={me.name} picture={me.picture} size={36} /> : <span className="c-face" style={{ width: 36, height: 36 }}><Person /></span>}
      <div className="c-field">
        {/* Not signed in, a tap on the field goes to signing in, never to a keyboard that cannot send. */}
        <input ref={field} type="text" enterKeyHint="send" maxLength={500} placeholder={to ? 'Add a reply…' : 'Add a comment…'} aria-label="Add a comment" value={draft} autoFocus={write}
          readOnly={!me} onClick={() => { if (!me) onNeedSignIn(); }}
          onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void post(); }} />
        {draft.trim() && <button className="tap c-send" type="button" aria-label="Post" onClick={() => void post()}><Send /></button>}
      </div>
    </div>
  </>;
  return <>
    {!docked && <button className="veil tap" type="button" aria-label="Close" onClick={onClose} />}
    <section ref={panel} className="comments" role={docked ? 'complementary' : 'dialog'} aria-label="Comments" data-docked={docked ? '' : undefined} data-bare={bare ? '' : undefined}>
      {!docked && <i className="sheet-grip" aria-hidden="true" />}
      {!bare && <div className="c-head"><b>Comments</b><span>{thread && thread.count > 0 ? thread.count : ''}</span>
        <button className="tap c-x" type="button" aria-label="Close" onClick={onClose}><Close /></button></div>}
      {docked && !bare && <p className="c-of">{page.title}</p>}
      {docked && !bare && compose}
      {/* An order to choose only where there are two to put in order. */}
      {items.length > 1 && <div className="c-chips"><button className="tap" type="button" aria-pressed={sort === 'top'} onClick={() => setSort('top')}>Top</button><button className="tap" type="button" aria-pressed={sort === 'new'} onClick={() => setSort('new')}>Newest</button></div>}
      <div ref={list} className="c-list" aria-busy={thread === null}>
        {items.map((c) => <div key={c.id} className="c-thread">
          {row(c, c, false)}
          {c.replies.length > 0 && <button className="tap c-fold" type="button" aria-expanded={Boolean(open[c.id])} onClick={() => setOpen((o) => ({ ...o, [c.id]: !o[c.id] }))}><Chevron up={Boolean(open[c.id])} />{c.replies.length} {c.replies.length === 1 ? 'reply' : 'replies'}</button>}
          {open[c.id] && c.replies.map((r) => row(r, c, true))}
        </div>)}
      </div>
      {(!docked || bare) && compose}
    </section>
  </>;
}
