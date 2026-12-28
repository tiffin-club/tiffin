import { DeckFace } from './Deck.js';
import { useEffect, useState, type JSX } from 'react';
import { tintOf } from './initial.js';
import { api, type Maker as Made, type PageInfo } from './api.js';
import { cardLook } from './badge.js';
import { Back, Bubble, Eye, Followers, Fork, GitHub, Heart, LeadMore, LeadPlay, Pin } from './icons.js';
import { Loop } from './Loop.js';
import { backCloses } from './opener.js';
import { pressed } from './Strip.js';
import { titleParts } from './titleparts.js';
import { Named } from './Named.js';
import { Paid } from './Paid.js';
import type { Source } from './SourceSheet.js';

/** How the works of a page stand on a wide screen under its first row: four to a row. */
export function rowsOf<T>(rest: readonly T[]): T[][] { return Array.from({ length: Math.ceil(rest.length / 4) }, (_, i) => rest.slice(i * 4, i * 4 + 4)); }

/**
 * A maker's public page, @name: opened by a tap on the name under one of their Lounge works. Their face, name and counts, then
 * their Lounge works, two a row on a phone. On a wide screen the most loved of them stands large beside who they are, its words
 * under their name. Up to three works its maker pinned stand first (CONTEXT.md Pin): on their own page each carries a pin to
 * switch, on anyone else's a pinned one wears it. It shows only what the Lounge already shows; it is asked by a work, never by an id.
 */
export function Maker({ onSource, page, onOpen, onClose, signIn, known = [], hidden = false, wide, onPlay, onMenu, onMaker, acts }: { onSource: (b: Source, page: boolean) => void; /** One of their works, or the address of an open source project: its page is what stands on it. */ page: string; onOpen: (pages: PageInfo[], id: string) => void; onClose: () => void; /** Signed out: what Follow does, on the way to signing in; none, and Follow is not shown. Signed in: null. */ signIn: (() => void) | null | undefined; /** The Lounge works this device holds: a tile's line and numbers come from them. */ known?: PageInfo[]; /** A work opened from here stands over it. */ hidden?: boolean; /** There is room beside a work. */ wide: boolean; /** Plays one at once, filling the screen. */ onPlay: (pages: PageInfo[], id: string) => void; /** More about one, on a phone. */ onMenu: (id: string) => void; /** Whoever made one of a project's works. */ onMaker: (id: string) => void; /** The marks and talk under each. */ acts: { liked: (p: PageInfo) => boolean; onLike: (p: PageInfo) => void; comments: (p: PageInfo) => number; onComments: (p: PageInfo) => void } }): JSX.Element {
  const lib = page.startsWith('https://'), [m, setM] = useState<Made | null | undefined>(undefined);
  useEffect(() => { let on = true; void (lib ? api.built(page).then((b) => b && { ...b, picture: '', views: 0, remixes: 0, followers: 0 } as Made) : api.maker(page)).then((x) => { if (on) setM(x); }); return () => { on = false; }; }, [page]);
  useEffect(() => {
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape' && !document.querySelector('.hub-sheet')) { e.stopPropagation(); onClose(); } };
    addEventListener('keydown', key, true);
    return () => removeEventListener('keydown', key, true);
  }, [onClose]);
  useEffect(() => (hidden ? undefined : backCloses(onClose)), [hidden]);
  const line: (PageInfo & { loop?: string; pinned?: true })[] = (m?.pages ?? []).map((p) => ({ tiffin: '', ...p, likes: 0 }));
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
    if (signIn) { signIn(); return; }
    const on = !m.following, was = m;
    setM({ ...m, following: on || undefined, followers: m.followers + (on ? 1 : -1) } as Made);
    void api.follow(page, on).catch(() => setM(was));
  };
  const loves = (p: PageInfo): number => by.get(p.id)?.likes ?? 0;
  const words = (p: PageInfo): JSX.Element => { const t = titleParts(p.title), k = by.get(p.id); return <>
    <span className="card-name"><Named t={t.name} />{t.rest && <span className="card-rest">{t.rest}</span>}</span>
    <Paid by={p.paid} />
    {(k?.subtitle ?? p.subtitle) && <p className="maker-said">{k?.subtitle ?? p.subtitle}</p>}
    <div className="maker-line">{lib && p.maker && <button className="work-maker tap" type="button" onClick={() => onMaker(p.id)}><span>{p.maker.name}</span>{p.maker.picture ? <img className="work-face" src={p.maker.picture} alt="" referrerPolicy="no-referrer" /> : <span className="work-face" aria-hidden="true" style={{ background: tintOf(p.maker.name) }}>{p.maker.name.slice(0, 1)}</span>}</button>}
    {k && <div className="maker-acts">
      <button className="tap" type="button" aria-label="Like" aria-pressed={acts.liked(k)} onClick={() => acts.onLike(k)}><Heart on={acts.liked(k)} size={22} />{k.likes + (acts.liked(k) ? 1 : 0) > 0 && <b>{k.likes + (acts.liked(k) ? 1 : 0)}</b>}</button>
      <button className="tap" type="button" aria-label="Comments" onClick={() => acts.onComments(k)}><Bubble size={22} />{acts.comments(k) > 0 && <b>{acts.comments(k)}</b>}</button>
    </div>}</div></>; };
  const card = (p: (typeof line)[number]): JSX.Element => <>
    <button className="card tap" type="button" data-page={p.id} aria-label={p.title} style={cardLook(p)} onClick={() => onOpen(line, p.id)}>{p.slides ? <DeckFace p={p} s={p.slides} /> : p.loop && <Loop src={p.loop} />}</button>
    {m?.own ? <button className="maker-pin tap" type="button" role="switch" aria-checked={Boolean(p.pinned)} aria-label={`Pin ${p.title}`} onClick={() => pin(p.id, !p.pinned)}><span><Pin on={Boolean(p.pinned)} /></span></button>
      : p.pinned && <span className="maker-pin" aria-label="Pinned"><span><Pin on /></span></span>}</>;
  const slot = (p: (typeof line)[number]): JSX.Element => <div key={p.id} className="slot">{card(p)}{words(p)}
    {!wide && <button className="maker-more tap" type="button" aria-label={`About ${p.title}`} aria-haspopup="dialog" onClick={() => onMenu(p.id)}><LeadMore /></button>}</div>;
  const who = m && lib ? <>
    <span className="maker-face maker-hub" aria-hidden="true"><GitHub /></span>
    <div className="maker-who"><h2>{m.name}</h2><p className="maker-count"><span>{m.pages.length} work{m.pages.length === 1 ? '' : 's'}</span>{liked !== null && <><Heart size={15} /><b>{liked}</b></>}</p></div>
    <button className="maker-follow tap" type="button" onClick={() => onSource({ name: m.name, url: page }, true)}>GitHub</button></> : m && <>
    {m.picture ? <img className="maker-face" src={m.picture} alt="" referrerPolicy="no-referrer" /> : <span className="maker-face" aria-hidden="true" style={{ background: tintOf(m.name) }}>{m.name.slice(0, 1)}</span>}
    <div className="maker-who">
      <h2>@{m.name}</h2>
      <p className="maker-count" aria-label={`${m.pages.length} works, ${liked === null ? '' : `${liked} likes, `}${m.views} views, ${m.remixes} spin-offs, ${m.followers} followers`}><span>{m.pages.length} work{m.pages.length === 1 ? '' : 's'}</span>{liked !== null && <><Heart size={15} /><b>{liked}</b></>}{m.own && <><Eye /><b>{m.views}</b>{m.remixes > 0 && <><Fork size={14} /><b>{m.remixes}</b></>}{m.followers > 0 && <><Followers /><b>{m.followers}</b></>}</>}</p>
    </div>
    {!m.own && signIn !== undefined && <button className="maker-follow tap" type="button" aria-pressed={Boolean(m.following)} onClick={follow}>{m.following ? 'Following' : 'Follow'}</button>}</>;
  const back = <button className="maker-close tap" type="button" aria-label="Back" onClick={onClose}><Back /></button>;
  const lead = line[0]?.pinned ? line[0] : [...line].sort((a, b) => loves(b) - loves(a))[0], rest = line.filter((p) => p !== lead), second = line.length > 1 && line.length !== 3 ? rest[0] : undefined;
  return <div className="maker" data-hidden={hidden ? '' : undefined} data-wide={wide && lead ? '' : undefined} data-lib={lib ? '' : undefined} role="dialog" aria-label={m ? (lib ? m.name : `@${m.name}`) : 'Maker'}>
    {back}
    {m === null ? <p className="maker-none">This maker's page is not open.</p> : wide && lead ? <div className="maker-mag">
      <div className="maker-row" data-n={second ? 'lead' : 'alone'}>
        <div className="maker-side"><header className="maker-head">{who}</header><div className="maker-lead" data-long={[...titleParts(lead.title).name].length > 14 ? '' : undefined}>{words(lead)}</div></div>
        <div className="slot" data-lead="">{card(lead)}<button className="lead-play" type="button" ref={pressed} aria-label={`Play ${lead.title}`} onClick={() => onPlay(line, lead.id)}><LeadPlay />Play</button></div>
        {second && slot(second)}
      </div>
      {rowsOf(rest.slice(second ? 1 : 0)).map((r, i) => <div key={r[0]!.id} className="maker-row" data-n={i ? 4 : r.length}>{r.map(slot)}</div>)}
    </div> : m && <><header className="maker-head">{who}</header><div className="maker-works" data-one={lib && line.length === 1 ? '' : undefined}>{line.map(slot)}</div></>}
  </div>;
}
