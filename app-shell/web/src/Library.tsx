import { keepAsking } from './keep-asking.js';
import { CameFrom, Grown } from './Grown.js';
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type JSX } from 'react';
import { cloth } from './cloth.js';
import { MakeFirst } from './PasteAgent.js';
import { api, type Built, type PageInfo } from './api.js';
import { cardLook } from './badge.js';
import { DeckFace } from './Deck.js';
import { Heard } from './Heard.js';
import { Back, Bubble, Check, GitHub, Heart, LeadMore, LeadPlay, Out } from './icons.js';
import { tintOf } from './initial.js';
import { rowsOf, spreadOf, type Room } from './library-rows.js';
import { Named } from './Named.js';
import { backCloses } from './opener.js';
import { Paid } from './Paid.js';
import { pressed } from './Strip.js';
import { titleParts } from './titleparts.js';
import { Nums } from './Tree.js';

/** Where somebody stood in it as they went on to a person's page. */
export interface Stood { y: number; list: boolean }
const held = new Map<string, Built>();
const onSize = (f: () => void): (() => void) => { addEventListener('resize', f); return () => removeEventListener('resize', f); };
const onSizeNow = (f: () => void): (() => void) => { f(); return onSize(f); };
const Face = ({ p }: { p: { name: string; picture: string } }): JSX.Element => (p.picture ? <img className="who" src={p.picture} alt="" referrerPolicy="no-referrer" /> : <i className="who" aria-hidden="true" style={{ background: tintOf(p.name) }}>{p.name.slice(0, 1).toUpperCase()}</i>);

/** What its steward says of it, written where it stands: Enter, or a press elsewhere, keeps it; Escape leaves it as it was. */
function Words({ of, words, onSaid }: { of: string; words: string; onSaid: (words: string) => void }): JSX.Element {
  const at = useRef<HTMLParagraphElement>(null), was = useRef(words);
  useLayoutEffect(() => { if (document.activeElement !== at.current) at.current!.textContent = words; was.current = words; }, [words]);
  const keep = (): void => { const said = at.current!.textContent!.replace(/\s+/g, ' ').trim().slice(0, 120); at.current!.textContent = said; if (said !== was.current) void api.stewardSays(of, said).then((r) => onSaid(r.words), () => { at.current && (at.current.textContent = was.current); }); };
  return <p ref={at} dir="auto" role="textbox" aria-label="Your words" contentEditable="plaintext-only" suppressContentEditableWarning spellCheck={false} onBlur={keep}
    onKeyDown={(e) => { if (e.nativeEvent.isComposing) return; e.stopPropagation(); e.nativeEvent.stopImmediatePropagation(); if (e.key === 'Escape') at.current!.textContent = was.current; if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); at.current!.blur(); } }} />;
}

/** Nothing is made yet: the stage stands with its curtain down. */
function Stage(): JSX.Element {
  const at = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => onSizeNow(() => { const c = at.current!, W = c.parentElement!.clientWidth, h = Math.round(innerHeight * (innerWidth < 600 ? .56 : .6)); c.style.height = `${h + 40}px`; cloth().still(c, W, h); }), []);
  return <canvas className="lib-stage" ref={at} aria-hidden="true" />;
}

/**
 * An open source project's own page: everything in the Lounge made with it, as an issue of a magazine. Its name stands over the work people
 * love most, or one of whoever runs it, and under the name whose it is, a way to GitHub. Where somebody said they run it and GitHub said so
 * (src/page/steward.ts), a mark stands beside the name, and a press on it says who. The people who made the works stand at the top right.
 * With no work yet a curtain hangs there, over the name and a way to make the first.
 */
export function Library({ url, wide, hidden = false, was, out, onClose, onOpen, onPlay, onMenu, onGrown, onLine, onMaker, acts }: { url: string; /** There is room beside a work. */ wide: boolean; /** A work opened from here stands over it. */ hidden?: boolean; was?: Stood | null; /** Signed out: the way in, and back to here. */ out?: () => void; onClose: () => void; onOpen: (pages: PageInfo[], id: string) => void; onPlay: (pages: PageInfo[], id: string) => void; /** More about one, on a phone. */ onMenu: (id: string) => void; /** A work of a branch is played; the whole line of one is opened. */ onGrown: (ids: string[], id: string) => void; onLine: (p: PageInfo) => void; /** Somebody's page, by one of their works. */ onMaker: (id: string, stood: Stood) => void; acts: { liked: (p: PageInfo) => boolean; onLike: (p: PageInfo) => void; comments: (p: PageInfo) => number; onComments: (p: PageInfo) => void } }): JSX.Element {
  const [b, setB] = useState<Built | null | undefined>(() => held.get(url)), [who, setWho] = useState(false), [list, setList] = useState(was?.list ?? false), box = useRef<HTMLDivElement>(null);
  const room: Room = useSyncExternalStore(onSize, () => (wide ? (innerWidth >= 1200 ? 'big' : 'side') : innerWidth >= 600 ? 'mid' : 'small'));
  useEffect(() => keepAsking(() => api.built(url), (x) => { held.set(url, x); setB(x); }, () => setB((h) => h ?? null)), [url]);
  useLayoutEffect(() => { if (was) box.current!.scrollTop = was.y; }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent): void => { if (e.key !== 'Escape' || hidden || (e.target as Element | null)?.closest?.('[contenteditable]')) return; e.stopPropagation(); if (list) setList(false); else onClose(); };
    addEventListener('keydown', key, true); return () => removeEventListener('keydown', key, true);
  }, [onClose, list, hidden]);
  useEffect(() => (hidden ? undefined : backCloses(onClose)), [hidden]);
  useEffect(() => (list ? backCloses(() => setList(false)) : undefined), [list]);
  const [owner, repo] = url.replace(/^https:\/\/[^/]+\//, '').split('/') as [string, string], works = (b?.pages ?? []).map((p) => ({ ...p, tiffin: p.tiffin ?? '' })), [lead, ...rest] = works, run = b?.stewards ?? [];
  const go = (id: string): void => onMaker(id, { y: box.current?.scrollTop ?? 0, list });
  const hub = (words: string, name: string): JSX.Element => <a className="lib-hub" href={url} target="_blank" rel="noopener noreferrer nofollow ugc" aria-label={name}><GitHub /><span>{words}</span><Out /></a>;
  const pic = (p: PageInfo): JSX.Element => <button className="card tap" type="button" data-page={p.id} aria-label={p.title} style={cardLook(p)} onClick={() => onOpen(works, p.id)}>{p.slides && <DeckFace p={p} s={p.slides} />}</button>;
  const words = (p: PageInfo): JSX.Element => { const t = titleParts(p.title), likes = p.likes + (acts.liked(p) ? 1 : 0), said = acts.comments(p); return <div className="lib-say">
    <div className="lib-name"><h3><Named t={t.name} />{t.rest && <span className="card-rest">{t.rest}</span>}</h3>{!wide && <button className="lib-more tap" type="button" aria-label={`About ${p.title}`} aria-haspopup="dialog" onClick={() => onMenu(p.id)}><LeadMore /></button>}</div>
    <Paid by={p.paid} />{p.subtitle && <p>{p.subtitle}</p>}
    <div className="lib-foot">{p.maker && <button className="lib-by tap" type="button" aria-label={`By ${p.maker.name}`} onClick={() => go(p.id)}><Face p={p.maker} /><span>{p.maker.name}</span></button>}
      <button className="tap" type="button" aria-label="Like" aria-pressed={acts.liked(p)} onClick={() => acts.onLike(p)}><Heart on={acts.liked(p)} size={20} />{likes > 0 && <b>{likes.toLocaleString('en-US')}</b>}</button>
      <button className="tap" type="button" aria-label="Comments" onClick={() => acts.onComments(p)}><Bubble size={20} />{said > 0 && <b>{said}</b>}</button>
      {p === lead && <button className="lib-play" type="button" ref={pressed} aria-label={`Play ${p.title}`} onClick={() => onPlay(works, p.id)}><LeadPlay />Play</button>}</div></div>; };
  const [asking, setAsking] = useState(false), claim = (): void => { if (out) { out(); return; } setAsking(true); void api.steward(url).then((r) => location.assign(r.go), () => setAsking(false)); };
  const yours = b?.asks && <button className="lib-yours" type="button" aria-busy={asking} aria-label={`Is ${b.name} yours? Say so on GitHub`} onClick={claim}>Yours?</button>;
  // The same branch as the Lounge and a maker's page draw (Grown.tsx).
  const came = (p: PageInfo): JSX.Element | null => (p.branch?.from ? <CameFrom from={p.branch.from} onPlay={onGrown} /> : null);
  const grew = (p: PageInfo): JSX.Element | null => (p.branch?.kids.length ? <Grown of={p.title} branch={p.branch} still={hidden} onPlay={onGrown} onAll={() => onLine(p)} /> : null);
  const slot = (p: PageInfo): JSX.Element => <div key={p.id} className="slot">{came(p)}{pic(p)}{words(p)}{grew(p)}</div>;
  const head = b && <header className="lib-head"><span>{b.works ? `${b.works.toLocaleString('en-US')} work${b.works === 1 ? '' : 's'} made with` : 'Made with'}</span>
    <h2>{b.name}{run.length > 0 && <button className="lib-is" type="button" aria-expanded={who} aria-label={`Maintained by ${run.map((s) => s.name).join(', ')}, as GitHub says`} onClick={() => setWho(!who)}><Check /></button>}</h2>
    {who && <div className="lib-who">{run.map((s) => <button key={s.name + s.picture} type="button" disabled={!s.page} onClick={() => go(s.page!)}><Face p={s} /><span><b>{s.name}</b><em>Maintainer on GitHub</em></span></button>)}</div>}
    {hub(owner, `${owner} on GitHub`)}
    {run.map((s) => (s.words || s.me) && <div key={s.name + s.picture} className="lib-voice"><button type="button" aria-label={s.name} disabled={!s.page} onClick={() => go(s.page!)}><Face p={s} /></button>{s.me ? <Words of={url} words={s.words ?? ''} onSaid={(words) => { const now = { ...b, stewards: run.map((x) => (x === s ? { ...x, words } : x)) }; held.set(url, now); setB(now); }} /> : <p dir="auto">{s.words}</p>}</div>)}</header>;
  return <div className="maker lib" ref={box} data-hidden={hidden ? '' : undefined} data-lib="" data-room={room} role="dialog" aria-label={b?.name ?? repo}>
    <button className="maker-close tap" type="button" aria-label="Back" onClick={onClose}><Back /></button>
    {b === null ? <section className="lib-none"><header className="lib-head"><span>Made with</span><h2>{repo}</h2>{hub(owner, `${owner} on GitHub`)}</header></section> : b && !lead ? <><Stage /><section className="lib-none">{head}<div className="lib-acts"><MakeFirst url={url} out={out} />{yours}</div></section></> : b && lead && <>
      {b.makers.length > 1 && <button className="lib-hands tap" type="button" aria-label="Who made them" aria-expanded={list} onClick={() => setList(true)}>{b.makers.slice(0, wide ? 4 : 2).map((m) => <Face key={m.page} p={m} />)}</button>}
      <section className="lib-cover">{wide ? <><div className="lib-side">{head}{words(lead)}{came(lead)}</div>{pic(lead)}</> : <>{head}{came(lead)}{pic(lead)}{words(lead)}</>}</section>
      {grew(lead)}
      {run.some((s) => s.me) && <Heard url={url} name={b.name} works={works} onOpen={(id) => onOpen(works, id)} />}
      {room === 'small' ? spreadOf(rest).map((s) => <section key={s.of[0]!.id} className="lib-set" data-as={s.as}>{s.of.map(slot)}</section>)
        : rowsOf(rest, room).map((r) => <section key={r[0]!.id} className="lib-row" data-few={r.length < 3 ? '' : undefined} style={{ '--n': r.length } as CSSProperties}>{r.map(slot)}</section>)}
      <footer className="lib-end">{hub(`${owner}/${repo}`, `${repo} by ${owner}, on GitHub`)}{yours}</footer>
    </>}
    {list && b && <><div className="lib-veil" onClick={() => setList(false)} /><div className="tree-with lib-with" role="dialog" aria-label="Who made them"><div className="wl">{b.makers.map((m) => { const top = m.top.flatMap((id) => works.find((p) => p.id === id) ?? []).reverse(); return <button key={m.page} type="button" onClick={() => go(m.page)}><Face p={m} /><span><b>{m.name}</b>{top.length > 0 && <span>{titleParts(top.at(-1)!.title).name}</span>}<Nums likes={m.likes} said={m.comments} /></span><span className="tp">{top.map((p, j) => <i key={p.id} style={{ ...cardLook(p), '--j': top.length - 1 - j } as CSSProperties} />)}</span></button>; })}</div></div></>}
  </div>;
}
