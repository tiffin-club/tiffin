import { useEffect, useState, type JSX } from 'react';
import { tintOf } from './initial.js';
import { api, type Maker as Made, type PageInfo } from './api.js';
import { cardLook } from './badge.js';
import { Back, Eye, Followers, Fork, Heart, Pin } from './icons.js';
import { Loop } from './Loop.js';
import { backCloses } from './opener.js';
import { titleParts } from './titleparts.js';
import { Named } from './Named.js';

/**
 * A maker's public page, @name (owner 2026-12-20, final spec): opened by a tap on the name under one of their Lounge works.
 * Their picture and name, how many works, plays and spin-offs as shapes and figures, in one short row that stays with its close
 * button; then their Lounge works, newest first, two portrait tiles a row on a phone (owner 12-21, IMG_2690: one landscape card
 * a row was a feed, not a gallery). A tap on a work opens it in Focus along their works. Up to three works its maker pinned
 * stand first (CONTEXT.md Pin): on their own page each tile carries a pin to switch, on anyone else's a pinned tile wears it. It shows only what the Lounge already shows; it is asked by a work, never by an id.
 */
export function Maker({ page, onOpen, onClose, signIn, known = [], hidden = false }: { page: string; onOpen: (pages: PageInfo[], id: string) => void; onClose: () => void; /** Signed out: where Follow takes them in (Google's start); none, and Follow is not shown. Signed in: null. */ signIn: string | null | undefined; /** The Lounge works this device holds: a tile's line and numbers come from them. */ known?: PageInfo[]; /** A work opened from here stands over it. */ hidden?: boolean }): JSX.Element {
  const [m, setM] = useState<Made | null | undefined>(undefined);
  useEffect(() => { let on = true; void api.maker(page).then((x) => { if (on) setM(x); }); return () => { on = false; }; }, [page]);
  useEffect(() => {
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    addEventListener('keydown', key, true);
    return () => removeEventListener('keydown', key, true);
  }, [onClose]);
  useEffect(() => (hidden ? undefined : backCloses(onClose)), [hidden]);
  const line: (PageInfo & { loop?: string; pinned?: true })[] = (m?.pages ?? []).map((p) => ({ ...p, tiffin: '', likes: 0 }));
  const by = new Map(known.map((p) => [p.id, p]));
  // Said only when every one of their works is held: a part of the sum would be a wrong number.
  const liked = m && m.pages.every((p) => by.has(p.id)) ? m.pages.reduce((n, p) => n + (by.get(p.id)?.likes ?? 0), 0) : null;
  // The pin turns at once; the page is asked again so the pinned stand first and a fourth lets the oldest go.
  const pin = (id: string, on: boolean): void => {
    setM((x) => x && { ...x, pages: x.pages.map((q) => (q.id === id ? { ...q, pinned: on || undefined } as typeof q : q)) });
    void api.pin(id, on).catch(() => undefined).then(() => api.maker(page)).then((x) => { if (x) setM(x); });
  };
  // Follow turns at once and the count with it; a refusal puts both back (CONTEXT.md Follow).
  const follow = (): void => {
    if (!m) return;
    if (signIn) { location.assign(signIn); return; }
    const on = !m.following, was = m;
    setM({ ...m, following: on || undefined, followers: m.followers + (on ? 1 : -1) } as Made);
    void api.follow(page, on).catch(() => setM(was));
  };
  return <div className="maker" data-hidden={hidden ? '' : undefined} role="dialog" aria-label={m ? `@${m.name}` : 'Maker'}>
    <header className="maker-head">
      {m && <>
        {m.picture ? <img className="maker-face" src={m.picture} alt="" referrerPolicy="no-referrer" /> : <span className="maker-face" aria-hidden="true" style={{ background: tintOf(m.name) }}>{m.name.slice(0, 1)}</span>}
        <div className="maker-who">
          <h2>@{m.name}</h2>
          <p className="maker-count" aria-label={`${m.pages.length} works, ${liked === null ? '' : `${liked} likes, `}${m.views} views, ${m.remixes} spin-offs, ${m.followers} followers`}><span>{m.pages.length} works</span>{liked !== null && <><Heart size={14} /><b>{liked}</b></>}<Eye /><b>{m.views}</b>{m.remixes > 0 && <><Fork size={14} /><b>{m.remixes}</b></>}{m.followers > 0 && <><Followers /><b>{m.followers}</b></>}</p>
        </div>
      </>}
      {m && !m.own && signIn !== undefined && <button className="maker-follow tap" type="button" aria-pressed={Boolean(m.following)} onClick={follow}>{m.following ? 'Following' : 'Follow'}</button>}
      <button className="maker-close tap" type="button" aria-label="Back" onClick={onClose}><Back /></button>
    </header>
    {m === null ? <p className="maker-none">This maker's page is not open.</p> : m && <div className="maker-works">
      {line.map((p) => <div key={p.id} className="slot">
        <button className="card tap" type="button" data-page={p.id} aria-label={p.title} style={cardLook(p)} onClick={() => onOpen(line, p.id)}>{p.loop && <Loop src={p.loop} />}</button>
        {m.own ? <button className="maker-pin tap" type="button" role="switch" aria-checked={Boolean(p.pinned)} aria-label={`Pin ${p.title}`} onClick={() => pin(p.id, !p.pinned)}><span><Pin on={Boolean(p.pinned)} /></span></button>
          : p.pinned && <span className="maker-pin" aria-label="Pinned"><span><Pin on /></span></span>}
        {((t) => <span className="card-name"><Named t={t.name} />{t.rest && <span className="card-rest">{t.rest}</span>}</span>)(titleParts(p.title))}
        {((k) => k && <>
          {k.subtitle && <p className="maker-said">{k.subtitle}</p>}
          <p className="maker-nums"><Heart size={18} /><b>{k.likes}</b></p>
        </>)(by.get(p.id))}
      </div>)}
    </div>}
  </div>;
}
