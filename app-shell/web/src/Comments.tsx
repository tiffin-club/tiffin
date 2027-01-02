import { useEffect, useRef, useState, type JSX } from 'react';
import { tintOf } from './initial.js';
import { api, type PageInfo, type Remark, type Thread } from './api.js';
import { Chev, Close, Dots, Heart, Person, Send, ThumbDown, Trash } from './icons.js';
import { lift } from './keyboard.js';
import { withKeys } from './withkeys.js';
import { ReportRow } from './More.js';
import { ARMED_FOR, reportTap } from './report.js';
import { useDragToClose } from './drag-close.js';
import { useFalls } from './falls.js';
import { useRaise } from './raise.js';
import { draftOf, keepDraft, saidOf } from './draft.js';

/*
 * What people say under a Lounge page: each by its face, its name, its words, how many love it, and Reply; replies under the one
 * they answer; the field at the foot with your own face. The most loved first, and what was just said at the top.
 */
type Top = Remark & { replies: Remark[] };
const ago = (at: number): string => { const s = (Date.now() - at) / 1000; return s < 60 ? 'now' : s < 3600 ? `${Math.floor(s / 60)}m` : s < 86400 ? `${Math.floor(s / 3600)}h` : `${Math.floor(s / 86400)}d`; };
const Face = ({ name, picture, size }: { name: string; picture: string; size: number }): JSX.Element => picture
  ? <img className="c-face" style={{ width: size, height: size }} src={picture} alt="" referrerPolicy="no-referrer" />
  : <span className="c-face" style={{ width: size, height: size, fontSize: size * .42, background: tintOf(name), color: '#fff' }}>{name.charAt(0).toUpperCase()}</span>;

/** What was begun and not sent, by page: turning to the next work and back finds it, and a new release waits for it. Loaded anew, it is on the device (draft.ts). */
const drafts = new Map<string, string>();
export const drafting = (): boolean => drafts.size > 0;
/** The last one read: opened again it is there at once, and then asked for anew. */
const had = new Map<string, Thread>();
/** Beside the stage: how long a work stays on it before its comments are asked for, and how often they are asked again. */
const FOLD = 3, SHOWN = 2;
const RESTS = 250, AGAIN = 20_000;

/** A sheet over the page; or `docked`, a column beside the stage that stays while the works turn, its field at the head as on a computer. */
export function Comments({ page, me, onClose, onCount, onNeedSignIn, docked = false, write = false, bare = false, under = false }: { /** Under the work in its frame on a phone: the frame gives way, and the handle takes it up over it. */ under?: boolean; /** Within the work screen (Beside.tsx): the thread and the field under it, and nothing round them. */ bare?: boolean; docked?: boolean; /** Opened to write: the field has the keyboard. */ write?: boolean; page: PageInfo; me: { name: string; picture: string } | null; onClose: () => void; onCount: (n: number) => void; onNeedSignIn: () => void }): JSX.Element {
  const [thread, setThread] = useState<Thread | null>(() => had.get(page.id) ?? null);
  const [sort, setSort] = useState<'top' | 'new'>('top');
  const [draft, setDraft] = useState(() => drafts.get(page.id) ?? draftOf(saidOf(page.id)));
  useEffect(() => { if (draft.trim()) drafts.set(page.id, draft); else drafts.delete(page.id); keepDraft(saidOf(page.id), draft); }, [draft]);
  /** What is answered: the comment its thread is under, and, of its replies, which. */
  const [to, setTo] = useState<{ id: string; reply?: string; name: string; text: string } | null>(null);
  const [whole, setWhole] = useState<ReadonlySet<string>>(new Set());
  /** Just sent: brought into sight once it is in the list. */
  const [sent, setSent] = useState<string | null>(null), sending = useRef(false);
  useEffect(() => { if (sent) list.current?.querySelector(`[data-id="${sent}"]`)?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }, [sent]);
  const field = useRef<HTMLInputElement>(null), [tall, setTall] = useState(false);
  const panel = useRef<HTMLElement>(null);
  // The ⋮ menu of one comment, and a report armed in it (two taps, report.ts).
  const [menu, setMenu] = useState<string | null>(null);
  // Whether the open menu goes up: a comment low in the list has no room under it.
  const [up, setUp] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  // Down with the finger to close, as the grip says (sheet.ts); the × and Escape stay.
  useDragToClose(panel, list, onClose, docked);
  useFalls(panel, !docked);
  const grip = useRaise(panel, tall, setTall, () => field.current?.blur());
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
      // Under the work it stands from its top to the keys; a page the phone carried up carries its top as well.
      el.style.maxHeight = l && !under ? l.height + 'px' : '';
      if (l && under && innerHeight - vv.height > 2) el.style.setProperty('--carried', `${Math.max(0, vv.offsetTop)}px`); else el.style.removeProperty('--carried');
      // Over the keys there is no home bar under the field: no room is left for it.
      if (l) el.dataset.keys = ''; else delete el.dataset.keys;
      if (l && under) setTall(true);
    };
    return withKeys(follow);
  }, []);
  /** Each answer to the person's own act, so a list asked for before it is not laid over it. */
  const acts = useRef(0);
  const take = (t: Thread): void => { acts.current++; had.clear(); had.set(page.id, t); setThread(t); onCount(t.count); };
  // An unread list is asked again, never shown as an empty one.
  useEffect(() => {
    let on = true, t = 0;
    const go = (): void => { api.comments(page.id).then((r) => { if (on) take(r); }, () => { if (on) t = window.setTimeout(go, 3000); }); };
    if (docked) t = window.setTimeout(go, RESTS); else go();
    // Left open beside the stage, it hears what others say meanwhile.
    const again = docked ? window.setInterval(() => { if (document.hidden) return; const n = acts.current; void api.comments(page.id).then((r) => { if (on && n === acts.current) take(r); }, () => undefined); }, AGAIN) : 0;
    return () => { on = false; clearTimeout(t); clearInterval(again); };
  }, [page.id]);
  // The menu of one comment closes first.
  useEffect(() => {
    if (!menu) return;
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopImmediatePropagation(); setMenu(null); } };
    addEventListener('keydown', key, true);
    return () => removeEventListener('keydown', key, true);
  }, [menu]);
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
    if (!text || sending.current) return;
    if (!me) { onNeedSignIn(); return; }
    sending.current = true;
    try {
      const t = await api.comment(page.id, text, to?.id, to?.reply), under = to ? t.items.find((c) => c.id === to.id)?.replies : t.items;
      take(t); setDraft(''); setSent(under?.filter((r) => r.mine).sort((a, b) => b.at - a.at)[0]?.id ?? null);
      if (!to) setSort('new');
      setTo(null);
    } catch { /* kept in the field: nothing was sent */ } finally { sending.current = false; }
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
  // What is done with one is under its ⋯: there under a mouse or the keys, and by a press held on it.
  const held = useRef(0), letGo = (): void => clearTimeout(held.current);
  const ask = (id: string, e: HTMLElement): void => { setUp(e.getBoundingClientRect().bottom + 200 > (list.current?.getBoundingClientRect().bottom ?? 0)); setMenu(menu === id ? null : id); };
  useEffect(() => letGo, []);
  const row = (r: Remark, parent: Top, reply: boolean): JSX.Element => <div key={r.id} className="c-row" data-id={r.id} data-sent={sent === r.id ? '' : undefined} data-heads={!reply && parent.replies.length ? '' : undefined} data-reply={reply ? '' : undefined} data-menu={menu === r.id ? '' : undefined}
    onContextMenu={(e) => { e.preventDefault(); if (menu !== r.id) ask(r.id, e.currentTarget); }}
    onPointerDown={(e) => { const t = e.currentTarget; letGo(); if (e.pointerType !== 'mouse' && !(e.target as Element).closest('button')) held.current = window.setTimeout(() => ask(r.id, t), 450); }} onPointerMove={(e) => { if (e.movementX || e.movementY) letGo(); }} onPointerUp={letGo} onPointerCancel={letGo}>
    <Face name={r.name} picture={r.picture} size={reply ? 24 : 32} />
    <div className="c-body">
      <div className="c-meta"><b>{r.name}</b>{r.to && <span className="c-whom" aria-label={`to ${r.to}`}><Chev /><b>{r.to}</b></span>}{r.maker && <span>Maker</span>}<time dateTime={new Date(r.at).toISOString()}>{ago(r.at)}</time>{r.answeredIn && <span className="c-in">In v{r.answeredIn}</span>}</div>
      <p className="c-text" dir="auto">{r.text}</p>
      <div className="c-actions">
        <button type="button" aria-label="Like" aria-pressed={r.liked} onClick={() => vote(r, 'up')}><Heart on={r.liked} size={17} />{r.likes > 0 && <span>{r.likes}</span>}</button>
        <button type="button" onClick={() => { setTo({ id: parent.id, ...(reply ? { reply: r.id } : {}), name: r.name, text: r.text }); field.current?.focus(); }}>Reply</button>
      </div>
    </div>
    <button className="c-dots" type="button" aria-label="More" aria-expanded={menu === r.id} onClick={(e) => ask(r.id, e.currentTarget)}><Dots /></button>
    {menu === r.id && <><button className="c-catch" type="button" aria-label="Close" onClick={() => setMenu(null)} />
      <div className="c-menu rows" data-up={up || undefined}>
        {(r.app || r.hearted) && <p>{r.app && <>with {r.app}</>}{r.app && r.hearted && ' · '}{r.hearted && <><Heart on size={14} /> Maker</>}</p>}
        {!reply && thread?.owner && <button className="row tap" type="button" aria-pressed={r.hearted} onClick={() => { heart(r); setMenu(null); }}><span className="row-mark"><Heart on={r.hearted} size={18} /></span>{r.hearted ? 'Hearted' : 'Heart'}</button>}
        <button className="row tap" type="button" aria-pressed={r.disliked} onClick={() => { vote(r, 'down'); setMenu(null); }}><span className="row-mark"><ThumbDown on={r.disliked} /></span>{r.disliked ? 'Disliked' : 'Dislike'}</button>
        {items.length > 1 && <button className="row tap" type="button" onClick={() => { setSort(sort === 'top' ? 'new' : 'top'); setMenu(null); }}><span className="row-mark">{sort === 'top' ? <Send /> : <Heart size={18} />}</span>{sort === 'top' ? 'Newest first' : 'Most loved first'}</button>}
        {(r.mine || thread?.owner) && <button className="row tap" type="button" onClick={() => remove(r.id)}><span className="row-mark"><Trash /></span>Delete</button>}
        {!r.mine && <ReportRow armed={armed} reported={r.reported} onTap={() => report(r)} />}
      </div></>}
  </div>;
  const compose = <>
    {to && <div className="c-to"><span dir="auto"><b>{to.name}</b>{to.text}</span><button className="tap" type="button" aria-label="Cancel reply" onClick={() => setTo(null)}><Close /></button></div>}
    <form className="c-compose" onSubmit={(e) => { e.preventDefault(); void post(); }}>
      {me ? <Face name={me.name} picture={me.picture} size={28} /> : <span className="c-face" style={{ width: 28, height: 28 }}><Person /></span>}
      {/* Not signed in, a tap on the field goes to signing in, never to a keyboard that cannot send. */}
      <input ref={field} type="text" dir="auto" enterKeyHint="send" autoComplete="off" maxLength={500} placeholder={to ? 'Reply' : 'Say something'} aria-label="Comment" value={draft} autoFocus={write}
        readOnly={!me} onClick={() => { if (!me) onNeedSignIn(); }} onChange={(e) => setDraft(e.target.value)} />
      <button className="c-send" type="submit" aria-label="Send" data-empty={draft.trim() ? undefined : ''} aria-disabled={draft.trim() ? undefined : true}><Send /></button>
    </form>
  </>;
  return <>
    {!docked && <button className={under ? 'veil under tap' : 'veil tap'} type="button" aria-label={under ? 'Back to the work' : 'Close'} onClick={onClose} />}
    {under && <button className="c-work" type="button" aria-label="Back to the work" data-on={tall ? '' : undefined} tabIndex={tall ? 0 : -1} aria-hidden={!tall} style={{ background: `${page.color} center / cover${page.cover ? ` url("${page.cover}")` : ''}` }} onClick={onClose} />}
    <section ref={panel} className="comments" role={docked ? 'complementary' : 'dialog'} aria-label="Comments" data-docked={docked ? '' : undefined} data-bare={bare ? '' : undefined} data-under={under ? '' : undefined} data-tall={under && tall ? '' : undefined}>
      {under ? <button className="c-grip" type="button" aria-label={tall ? 'Comments, lower' : 'Comments, higher'} {...grip}><i className="sheet-grip" aria-hidden="true" /></button> : !docked && <i className="sheet-grip" aria-hidden="true" />}
      {!bare && !under && <div className="c-head"><b>Comments</b><span>{thread && thread.count > 0 ? thread.count : ''}</span>
        <button className="tap c-x" type="button" aria-label="Close" onClick={onClose}><Close /></button></div>}
      {docked && !bare && <p className="c-of">{page.title}</p>}
      {docked && !bare && compose}
      <div ref={list} className="c-list" aria-busy={thread === null}>
        {/* Nothing said yet: its maker's own line heads the talk, and the thread runs from it down to the person's face by the field. */}
        {thread && !items.length && page.maker && <div className="c-row c-opens"><Face name={page.maker.name} picture={page.maker.picture} size={32} /><div className="c-body"><div className="c-meta"><b>{page.maker.name.split(' ')[0]}</b><span>Maker</span></div><p className="c-text" dir="auto">{page.subtitle ?? page.title}</p></div></div>}
        {items.map((c) => <div key={c.id} className="c-thread">
          {row(c, c, false)}
          {c.replies.length > FOLD && !whole.has(c.id) && <button className="c-rest" type="button" onClick={() => setWhole((w) => new Set([...w, c.id]))}>{c.replies.length - SHOWN} more</button>}
          {(c.replies.length > FOLD && !whole.has(c.id) ? c.replies.slice(-SHOWN) : c.replies).map((r) => row(r, c, true))}
        </div>)}
      </div>
      {(!docked || bare) && compose}
    </section>
  </>;
}
