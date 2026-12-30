import { DeckFace } from './Deck.js';
import { useEffect, useState, type JSX } from 'react';
import { tintOf } from './initial.js';
import { api, type Maker as Made, type PageInfo } from './api.js';
import { cardLook } from './badge.js';
import { Back, Bubble, Eye, Followers, Fork, Heart, LeadMore, LeadPlay, Pin } from './icons.js';
import { Loop } from './Loop.js';
import { backCloses } from './opener.js';
import { pressed } from './Strip.js';
import { titleParts } from './titleparts.js';
import { Named } from './Named.js';
import { CameFrom, Grown } from './Grown.js';
import { Paid } from './Paid.js';
import { Where } from './Where.js';
import type { Does, Stand } from './stands.js';

/** How the works of a page stand on a wide screen under its first row: four to a row. */
export function rowsOf<T>(rest: readonly T[]): T[][] { return Array.from({ length: Math.ceil(rest.length / 4) }, (_, i) => rest.slice(i * 4, i * 4 + 4)); }

/**
 * A maker's public page, @name: opened by a tap on the name under one of their Lounge works. Their face, name and counts, then
 * their Lounge works, two a row on a phone. On a wide screen the most loved of them stands large beside who they are, its words
 * under their name. Up to three works its maker pinned stand first (CONTEXT.md Pin): on their own page each carries a pin to
 * switch, on anyone else's a pinned one wears it. It shows only what the Lounge already shows; it is asked by a work, never by an id.
 * It is never empty: who it is and what of theirs this device holds stand there at once, before the server answers and where it has no
 * page to give. On their own, their works that are not in the Lounge follow, each with the one switch that sends it (Where.tsx).
 */
export function Maker({ page, from, who, mine, onOpen, onClose, signIn, known = [], hidden = false, wide, onPlay, onMenu, onGrown, onLine, acts }: { /** One of their works. */ page: string; /** That work, where this device holds it, and the name and face it is shown with. */ from?: PageInfo; who?: { name: string; picture: string }; /** Their own page: what of theirs is not in the Lounge, where each stands, and what sends it. */ mine?: { works: PageInfo[]; stand: (p: PageInfo) => Stand; onWhere: (p: PageInfo, does: Does) => void }; onOpen: (pages: PageInfo[], id: string) => void; onClose: () => void; /** Signed out: what Follow does, on the way to signing in; none, and Follow is not shown. Signed in: null. */ signIn: (() => void) | null | undefined; /** The Lounge works this device holds: a tile's line and numbers come from them. */ known?: PageInfo[]; /** A work opened from here stands over it. */ hidden?: boolean; /** There is room beside a work. */ wide: boolean; /** Plays one at once, filling the screen. */ onPlay: (pages: PageInfo[], id: string) => void; /** More about one, on a phone. */ onMenu: (id: string) => void; /** A work of a branch is played; the whole line of one is opened. */ onGrown: (ids: string[], id: string) => void; onLine: (p: PageInfo) => void; /** The marks and talk under each. */ acts: { liked: (p: PageInfo) => boolean; onLike: (p: PageInfo) => void; comments: (p: PageInfo) => number; onComments: (p: PageInfo) => void } }): JSX.Element {
  const [m, setM] = useState<Made | null | undefined>(undefined);
  // What did not come through is asked for again, with what is known of them standing meanwhile. Sent to the Lounge from here, a work of theirs is asked for again too.
  const sent = mine?.works.length;
  useEffect(() => {
    let on = true, t = 0, wait = 1000;
    const ask = (): void => { void api.maker(page).then((x) => { if (on) setM(x); }, () => { if (on) t = window.setTimeout(ask, wait = Math.min(wait * 2, 15_000)); }); };
    ask(); return () => { on = false; clearTimeout(t); };
  }, [page, sent]);
  useEffect(() => {
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    addEventListener('keydown', key, true);
    return () => removeEventListener('keydown', key, true);
  }, [onClose]);
  useEffect(() => (hidden ? undefined : backCloses(onClose)), [hidden]);
  const theirs = who ? known.filter((p) => p.maker?.name === who.name && p.maker.picture === who.picture) : [], held = mine?.works ?? [];
  const line: (PageInfo & { loop?: string; pinned?: true })[] = m ? m.pages.map((p) => ({ tiffin: '', ...p, likes: 0 })) : theirs.length || mine || !from ? theirs : [from];
  const by = new Map(known.map((p) => [p.id, p]));
  // Said only when every one of their works is held: a part of the sum would be a wrong number.
  const liked = m && m.pages.every((p) => by.has(p.id)) ? m.pages.reduce((n, p) => n + (by.get(p.id)?.likes ?? 0), 0) : null;
  // The pin turns at once; the page is asked again so the pinned stand first and a fourth lets the oldest go.
  const pin = (id: string, on: boolean): void => {
    setM((x) => x && { ...x, pages: x.pages.map((q) => (q.id === id ? { ...q, pinned: on || undefined } as typeof q : q)) });
    void api.pin(id, on).catch(() => undefined).then(() => api.maker(page)).then((x) => { if (x) setM(x); }, () => undefined);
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
    <div className="maker-line">{k && <div className="maker-acts">
      <button className="tap" type="button" aria-label="Like" aria-pressed={acts.liked(k)} onClick={() => acts.onLike(k)}><Heart on={acts.liked(k)} size={22} />{k.likes + (acts.liked(k) ? 1 : 0) > 0 && <b>{k.likes + (acts.liked(k) ? 1 : 0)}</b>}</button>
      <button className="tap" type="button" aria-label="Comments" onClick={() => acts.onComments(k)}><Bubble size={22} />{acts.comments(k) > 0 && <b>{acts.comments(k)}</b>}</button>
    </div>}</div></>; };
  const card = (p: (typeof line)[number]): JSX.Element => <>
    <button className="card tap" type="button" data-page={p.id} aria-label={p.title} style={cardLook(p)} onClick={() => onOpen(line, p.id)}>{p.slides ? <DeckFace p={p} s={p.slides} /> : p.loop && <Loop src={p.loop} />}</button>
    {m?.own ? <button className="maker-pin tap" type="button" role="switch" aria-checked={Boolean(p.pinned)} aria-label={`Pin ${p.title}`} onClick={() => pin(p.id, !p.pinned)}><span><Pin on={Boolean(p.pinned)} /></span></button>
      : p.pinned && <span className="maker-pin" aria-label="Pinned"><span><Pin on /></span></span>}</>;
  // What it came of over the work, and what grew of it under, as the Lounge draws it (Grown.tsx).
  const branchOf = (id: string) => m?.pages.find((x) => x.id === id)?.branch ?? by.get(id)?.branch;
  const came = (p: (typeof line)[number]): JSX.Element | null => { const f = branchOf(p.id)?.from; return f ? <CameFrom from={f} onPlay={onGrown} /> : null; };
  const grew = (p: (typeof line)[number]): JSX.Element | null => { const b = branchOf(p.id); return b?.kids.length ? <Grown of={p.title} branch={b} still={hidden} onPlay={onGrown} onAll={() => onLine(p)} /> : null; };
  const slot = (p: (typeof line)[number]): JSX.Element => <div key={p.id} className="slot">{came(p)}{card(p)}{words(p)}{grew(p)}
    {!wide && <button className="maker-more tap" type="button" aria-label={`About ${p.title}`} aria-haspopup="dialog" onClick={() => onMenu(p.id)}><LeadMore /></button>}</div>;
  const keeps = held.map((p) => <div key={p.id} className="slot" data-held=""><button className="card tap" type="button" data-page={p.id} aria-label={p.title} style={cardLook(p)} onClick={() => onOpen([p], p.id)}>{p.slides && <DeckFace p={p} s={p.slides} />}</button>
    <span className="card-name"><Named t={titleParts(p.title).name} /></span><Where stand={mine!.stand(p)} onDo={(does) => mine!.onWhere(p, does)} /></div>);
  const is = m ?? who, whose = is && <>
    {is.picture ? <img className="maker-face" src={is.picture} alt="" referrerPolicy="no-referrer" /> : <span className="maker-face" aria-hidden="true" style={{ background: tintOf(is.name) }}>{is.name.slice(0, 1)}</span>}
    <div className="maker-who">
      <h2>@{is.name}</h2>
      {m && m.pages.length > 0 && <p className="maker-count" aria-label={`${m.pages.length} works, ${liked === null ? '' : `${liked} likes, `}${m.views} views, ${m.remixes} spin-offs, ${m.followers} followers`}><span>{m.pages.length} work{m.pages.length === 1 ? '' : 's'}</span>{liked !== null && <><Heart size={15} /><b>{liked}</b></>}{m.own && <><Eye /><b>{m.views}</b>{m.remixes > 0 && <><Fork size={14} /><b>{m.remixes}</b></>}{m.followers > 0 && <><Followers /><b>{m.followers}</b></>}</>}</p>}
    </div>
    {m && !m.own && !mine && signIn !== undefined && <button className="maker-follow tap" type="button" aria-pressed={Boolean(m.following)} onClick={follow}>{m.following ? 'Following' : 'Follow'}</button>}</>;
  const back = <button className="maker-close tap" type="button" aria-label="Back" onClick={onClose}><Back /></button>;
  const lead = line[0]?.pinned ? line[0] : [...line].sort((a, b) => loves(b) - loves(a))[0], rest = line.filter((p) => p !== lead), second = line.length > 1 && line.length !== 3 ? rest[0] : undefined;
  return <div className="maker" data-hidden={hidden ? '' : undefined} data-wide={wide && lead ? '' : undefined} role="dialog" aria-label={is ? `@${is.name}` : 'Maker'}>
    {back}
    {wide && lead ? <div className="maker-mag">
      <div className="maker-row" data-n={second ? 'lead' : 'alone'}>
        <div className="maker-side"><header className="maker-head">{whose}</header><div className="maker-lead" data-long={[...titleParts(lead.title).name].length > 14 ? '' : undefined}>{words(lead)}{came(lead)}</div></div>
        <div className="slot" data-lead="">{card(lead)}<button className="lead-play" type="button" ref={pressed} aria-label={`Play ${lead.title}`} onClick={() => onPlay(line, lead.id)}><LeadPlay />Play</button></div>
        {second && slot(second)}
      </div>
      {grew(lead)}
      {rowsOf(rest.slice(second ? 1 : 0)).map((r, i) => <div key={r[0]!.id} className="maker-row" data-n={i ? 4 : r.length}>{r.map(slot)}</div>)}
      {rowsOf(keeps).map((r, i) => <div key={i} className="maker-row" data-n={4}>{r}</div>)}
    </div> : <><header className="maker-head">{whose}</header><div className="maker-works">{line.map(slot)}{keeps}</div></>}
  </div>;
}
