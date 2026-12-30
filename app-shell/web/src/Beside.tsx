/**
 * The work screen on a wide screen (sidework.ts): the work on the left, and on the right its name and its maker's words, what it is made
 * with, its versions and what came of them, and what people say. What a line holds comes down under it. The work itself is not drawn
 * here: it plays where it plays (the reel, or Pages), and this lies over it.
 */
import { Ring, useMinutes } from './Where.js';
import { minsOf, onlyYours } from './stands.js';
import { Sound } from './Sound.js';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type JSX, type KeyboardEvent, type PointerEvent } from 'react';
import { api, type Details, type Line, type LineNode, type PageInfo, type Remark } from './api.js';
import { useRound, useSlide } from './Deck.js';
import { bandsOf, clearestOf, handOf, kinOf, meltOf, partedAt, seatOf, standsOn, underOf, type Ground, type Hand, leaves } from './sidework.js';
import { Over, Tell, Was, type Came } from './Came.js';
import { andStands, busyOf, Dots, useHeld, type Stands } from './Door.js';
import { keepAsking } from './keep-asking.js';
import { SourceName, type Source } from './SourceName.js';
import { mark } from './Connect.js';
import { GL, softOf } from './glass.js';
import { markFor } from './agents.js';
import { Upright, Wide, Back, Bin, Bookmark, ByLink, Check, Chev, Flag, GitHub, Heart, Layers, Letters, Many, Mic, Nodes, One, Pen, LeadPlay, Share, TouchHand } from './icons.js';
import { tintOf } from './initial.js';
import { nameOf } from './madeby.js';
import { madeBy, type modelsOf } from './models.js';
import { titleParts } from './titleparts.js';
import { Paid } from './Paid.js';
import { BuildLine, BuildMore } from './Build.js';

export const num = (n: number): string => (n < 10_000 ? n.toLocaleString('en-US') : n < 1e6 ? `${+(n / 1000).toFixed(1)}K` : `${+(n / 1e6).toFixed(1)}M`);
const day = (at: number | null): string => (at ? new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '');
const RESTS = 70;
/** How long ago, in words; a day or more, the day itself. */
const since = (at: number): string => { const m = Math.floor((Date.now() - at) / 60_000), h = Math.floor(m / 60); return m < 1 ? 'Now' : m < 60 ? `${m} minute${m > 1 ? 's' : ''} ago` : h < 24 ? `${h} hour${h > 1 ? 's' : ''} ago` : day(at); };
/** An AI by its mark, on its own colour. */
export const Ai = ({ app, bare }: { app: string; bare?: boolean }): JSX.Element | null => { const d = markFor(app); return d ? <i className="by-ai" data-ai={bare ? undefined : /gpt|codex/i.test(app) ? 'gpt' : app.split(/[\s-]/)[0]!.toLowerCase()} aria-hidden="true">{mark(d)}</i> : null; };
export const Who = ({ name, picture }: { name: string; picture: string }): JSX.Element => (picture ? <img className="who" src={picture} alt="" referrerPolicy="no-referrer" /> : <i className="who" aria-hidden="true" style={{ background: tintOf(name) }}>{name.slice(0, 1).toUpperCase()}</i>);

const Model = ({ m }: { m: ReturnType<typeof modelsOf>[number] }): JSX.Element => <><Ai app={m.app} /><b>{m.name}</b>{m.levels.length > 0 && <em>{m.levels.join(', ')}</em>}</>;

type At = 'o' | 'v' | 's' | 'm';
/** Where a hand stands between two of its cards, and how far it is parted. */
interface Parted { f: number; a: number; run: number }
interface Card { key: string; picture?: string; color?: string }
const back = (c: Card | undefined): CSSProperties => ({ ...(c?.color ? { backgroundColor: c.color } : {}), ...(c?.picture ? { backgroundImage: `url("${c.picture}")` } : {}) });

function Row({ hand, cards, name, on, up: lifted, dim, tells, onPoint, onPress }: { hand: Hand; cards: readonly Card[]; name: string; /** The one that stands out, and whether it is lifted. */ on: number; up: boolean; dim?: (i: number) => boolean; tells: string; onPoint: (i: number | null) => void; onPress: (i: number) => void }): JSX.Element {
  const down = useRef<{ x: number; far: boolean } | null>(null), up = useRef<number | null>(null);
  const row = useRef<HTMLDivElement>(null), over = useRef<Parted>({ f: on, a: 0, run: 0 }), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // The hand is gone through as cards are, and keeps up with what points at it; where it stands is not React's.
  useLayoutEffect(() => {
    const e = row.current, o = over.current; if (!e) return;
    const lay = (): void => { for (const c of e.querySelectorAll<HTMLElement>('i')) { const t = c.dataset.i === undefined ? { x: hand.p * o.f, y: -8 * o.a, z: 2 * hand.n } : partedAt(hand, Number(c.dataset.i), o.f, still ? 0 : o.a); c.style.transform = t.x || t.y ? `translate(${t.x}px, ${t.y}px)` : ''; c.style.zIndex = String(t.z); } };
    const to = on < 0 ? o.f : on, open = lifted ? 1 : 0; cancelAnimationFrame(o.run);
    if (o.f < 0 || still || (!open && !o.a)) { o.f = to; o.a = open; lay(); return; }
    let was = performance.now();
    const step = (now: number): void => { const q = 1 - Math.exp(-Math.min(50, Math.max(0, now - was)) / 55); was = now; o.f += (to - o.f) * q; o.a += (open - o.a) * q; const done = Math.abs(to - o.f) * hand.p < .2 && Math.abs(open - o.a) < .01; if (done) { o.f = to; o.a = open; } lay(); if (!done) o.run = requestAnimationFrame(step); };
    o.run = requestAnimationFrame(step); return () => cancelAnimationFrame(o.run);
  }, [hand.n, hand.p, hand.w, on, lifted && on >= 0, still]);
  const at = (e: PointerEvent<HTMLElement>): number => underOf(hand, e.clientX - e.currentTarget.getBoundingClientRect().left);
  const key = (e: KeyboardEvent): void => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); onPress(Math.max(0, on)); return; }
    const n = ({ ArrowLeft: on - 1, ArrowRight: on + 1, Home: 0, End: hand.n - 1 } as Record<string, number>)[e.key];
    if (n === undefined) return;
    e.preventDefault(); e.stopPropagation(); onPoint(Math.max(0, Math.min(hand.n - 1, n)));
  };
  return <div ref={row} className="kin-row" role="slider" tabIndex={0} aria-label={name} aria-valuemin={1} aria-valuemax={hand.n} aria-valuenow={Math.max(0, on) + 1} aria-valuetext={tells}
    style={{ width: hand.end, height: hand.h, '--w': `${hand.w}px`, '--h': `${hand.h}px` } as CSSProperties} onKeyDown={key}
    onPointerDown={(e) => { if (e.button) return; down.current = { x: e.clientX, far: false }; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* gone already */ } onPoint(at(e)); }}
    onPointerMove={(e) => { const d = down.current; if (d && e.pointerType !== 'mouse' && Math.abs(e.clientX - d.x) > 10) d.far = true; if (d || e.pointerType === 'mouse') onPoint(at(e)); }}
    onPointerLeave={() => { if (!down.current) onPoint(null); }} onPointerCancel={() => { down.current = null; onPoint(null); }}
    onPointerUp={(e) => { const d = down.current; down.current = null; if (d && !d.far) up.current = at(e); else if (d) onPoint(null); }}
    // Pressed by the click and not by the lift: what it opens may lie under the finger, and the click would press that.
    onClick={() => { const i = up.current; up.current = null; if (i !== null) onPress(i); }}
    onBlur={() => onPoint(null)}>
    {hand.cards.map((i) => <i key={i} data-i={i} data-dim={dim?.(i) ? '' : undefined} style={{ left: hand.p * i, ...back(cards[i]) }} />)}
    {on >= 0 && <i className="kin-up" style={back(cards[on])} />}
  </div>;
}

interface FamilyOf { line: Line | null; page: PageInfo; /** The version on the left. */ at: number | null; big: boolean; W: number; others: readonly PageInfo[]; onPeek: (picture: string | null) => void; onVersion: (n: LineNode) => void; onWork: (id: string) => void; onWhole: () => void }
function Family({ line, page, at, big, W, others, onPeek, onVersion, onWork, onWhole }: FamilyOf): JSX.Element | null {
  const kin = useMemo(() => kinOf(line, page.id), [line, page.id]), [on, setOn] = useState<[At, number] | null>(null), wait = useRef(0);
  const { versions: vs, spins, org } = kin, alone = vs.length < 2 && !spins.length && !org;
  const w = big ? 96 : 68, s = big ? 64 : 46, G = big ? 40 : 26, ox = org ? s + (big ? 44 : 32) : 0;
  const V = handOf(vs.length, w, W - ox), S = spins.length ? handOf(spins.length, s, W) : null, sx = S && S.end + ox <= W ? ox : 0, bands = S ? bandsOf(V, S, spins.map((x) => x.of), ox, sx, G) : [];
  const own = at === null ? vs.findIndex((n) => n.version === null) : -1, now = Math.max(0, own >= 0 ? own : vs.findIndex((n) => (at === null ? n.current : n.version === at)));
  useEffect(() => { setOn(null); return () => clearTimeout(wait.current); }, [page.id]);
  const point = (d: At, i: number | null, picture?: string): void => {
    if (i === null) { if (on) { clearTimeout(wait.current); setOn(null); onPeek(null); } return; }
    if (on?.[0] === d && on[1] === i) return;
    clearTimeout(wait.current); setOn([d, i]);
    if (!picture) onPeek(null); else if (on) onPeek(picture); else wait.current = window.setTimeout(() => onPeek(picture), RESTS);
  };
  const press = (go: () => void): void => { clearTimeout(wait.current); setOn(null); go(); };
  if (alone) {
    if (!others.length) return null;
    const M = handOf(others.length, w, W), i = on?.[0] === 'm' ? on[1] : -1, o = others[i];
    return <div className="kin"><div className="kin-head"><p className="kin-cap">{o ? <><b>{titleParts(o.title).name}</b>{o.likes > 0 && <em><Heart size={14} />{num(o.likes)}</em>}</> : <>More from <b>{page.maker?.name}</b></>}</p></div>
      <Row hand={M} cards={others.map((p) => ({ key: p.id, picture: p.cover, color: p.color }))} name={`More from ${page.maker?.name ?? ''}`} on={i} up tells={o ? `${i + 1} of ${M.n}, ${o.title}` : ''} onPoint={(n) => point('m', n, n === null ? undefined : others[n]?.cover)} onPress={(n) => press(() => onWork(others[n]!.id))} /></div>;
  }
  const v = on?.[0] === 'v' ? vs[on[1]] : undefined, q = on?.[0] === 's' ? spins[on[1]] : undefined, lit = on?.[0] === 'v' ? on[1] : q?.of, said = v && (v.words ?? v.changed ?? 'The first one');
  const by = v?.by?.startsWith('app:') ? v.by.slice(4) : null, likes = (id: string): number => others.find((p) => p.id === id)?.likes ?? 0;
  return <div className="kin" data-at={on?.[0]}>
    <div className="kin-head" style={{ maxWidth: Math.max(ox + V.end, 320) }}>
      <p className="kin-cap">{on?.[0] === 'o' && org ? <>{org.maker && <Who name={org.maker} picture="" />}<b>{titleParts(org.title).name}</b><em>{org.maker}</em></>
        : v ? <>{by && <Ai app={nameOf(by)} />}<b>{said}</b><em>{v.at === null ? 'Only you' : day(v.at)}</em></>
          : vs.length > 1 || !org ? <>Versions <b>{num(vs.length)}</b></> : <>From <b>{titleParts(org.title).name}</b></>}</p>
      <button className="kin-whole tap" type="button" aria-label="The whole line" title="The whole line" onClick={onWhole}><Nodes /></button>
    </div>
    <div className="kin-line">
      {org && <button className="kin-org" type="button" aria-label={`From ${org.title}${org.maker ? `, ${org.maker}` : ''}`} style={{ '--w': `${s}px`, '--h': `${s * 1.25}px`, '--g': `${ox - s}px`, ...back({ key: '', picture: org.picture }) } as CSSProperties}
        onPointerEnter={() => point('o', 0, org.picture)} onPointerLeave={() => point('o', null)} onFocus={() => point('o', 0, org.picture)} onBlur={() => point('o', null)} onClick={() => press(() => onWork(org.page_id))} />}
      <Row hand={V} cards={vs.map((n) => ({ key: n.handle, picture: n.picture, color: page.color }))} name="Versions" on={on?.[0] === 'v' ? on[1] : now} up={on?.[0] === 'v'} tells={`${(on?.[0] === 'v' ? on[1] : now) + 1} of ${vs.length}${said ? `, ${said}` : ''}`}
        onPoint={(i) => point('v', i, i === null ? undefined : vs[i]?.picture)} onPress={(i) => press(() => onVersion(vs[i]!))} />
    </div>
    {S && <>
      <svg className="kin-bands" width={W} height={G} aria-hidden="true">{bands.map((b) => <path key={b.i} d={b.d} data-on={lit === b.i ? '' : undefined} />)}</svg>
      <div style={{ paddingLeft: sx }}><Row hand={S} cards={spins.map((x) => ({ key: x.n.handle, picture: x.n.picture, color: page.color }))} name="Spin-offs" on={on?.[0] === 's' ? on[1] : -1} up tells={q ? `${on![1] + 1} of ${S.n}, ${q.n.title}${q.n.maker ? `, ${q.n.maker}` : ''}` : ''}
        dim={(i) => lit !== undefined && bands.some((b) => b.i === lit) && spins[i]!.of !== lit} onPoint={(i) => point('s', i, i === null ? undefined : spins[i]?.n.picture)} onPress={(i) => press(() => onWork(spins[i]!.n.page_id))} /></div>
      <p className="kin-cap">{q ? <>{q.n.maker && <Who name={q.n.maker} picture="" />}<b>{titleParts(q.n.title).name}</b><em>{q.n.maker}</em>{likes(q.n.page_id) > 0 && <em><Heart size={14} />{num(likes(q.n.page_id))}</em>}</> : <>Spin-offs <b>{num(kin.made)}</b></>}</p>
    </>}
  </div>;
}

/** How light a picture is at a place of the frame it fills, 0 to 1. */
const softs = new Map<string, HTMLCanvasElement>();
export function lightOn(picture: string | undefined, w: number, h: number, x: number, y: number): number {
  const c = picture && softs.get(picture); if (!c) return 0;
  const k = Math.max(w / c.width, h / c.height), at = (v: number, of: number, n: number): number => Math.max(0, Math.min(n - 1, Math.floor((v - of / 2) / k + n / 2))), [r, g, b] = c.getContext('2d')!.getImageData(at(x, w, c.width), at(y, h, c.height), 1, 1).data;
  return (r! * .3 + g! * .59 + b! * .11) / 255;
}
/** The clearest colour of a picture, asked for once. */
const grounds = new Map<string, Ground>();
/** The one it has already, at once: what stands on it has its colour from the first frame. */
export const groundHad = (picture: string | undefined): Ground | null => (picture && grounds.get(picture)) || null;
export function groundFrom(picture: string | undefined, color: string): Promise<Ground> {
  const plain = (): Ground => { const m = /^#?([0-9a-f]{6})$/i.exec(color); return standsOn(m ? [0, 2, 4].map((i) => parseInt(m[1]!.slice(i, i + 2), 16)) : [60, 60, 60]); };
  if (!picture) return Promise.resolve(plain());
  const had = grounds.get(picture); if (had) return Promise.resolve(had);
  const img = new Image(); img.src = picture;
  return img.decode().then(() => { const c = softOf(img) as HTMLCanvasElement, g = clearestOf(c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data); grounds.set(picture, g); softs.set(picture, c); return g; }).catch(plain);
}

/** Only its maker, whoever has its link, everyone, or everyone and to make their own of it. */
export type Level = 0 | 1 | 2 | 3;
export interface Reach { at: 0 | 1 | 2; /** It goes to everyone by itself then. */ goes?: number; /** What stands here is a change that waits for their word: theirs alone, over the work the others have. */ yours?: true }
/** What it says of who can open what stands here, in the words Mine has for it (stands.ts). */
export const reachSays = (r: Reach, reached: number = r.at): string => (r.yours ? onlyYours({ open: r.at > 0 }, true) : REACH[reached]!);
export const REACH = ['Only you', 'Link', 'Everyone', 'Spin-offs too'] as const, ReachMark = ({ at }: { at: number }): JSX.Element => (at > 1 ? <Many /> : at ? <ByLink /> : <One />);

type Opens = 'reach' | 'models' | 'built' | 'took' | 'say' | 'run';
/** The series a work is a part of: its name, its works in their order, and which of them this is. */
export interface RunOf { name: string; works: readonly PageInfo[]; at: number; onHop: (id: string) => void }
/** The works of a series as one hand: the one that stands here lies up, any other is a press away. */
function RunHand({ run, big, W, onPeek }: { run: RunOf; big: boolean; W: number; onPeek?: (picture: string | null) => void }): JSX.Element {
  const [on, setOn] = useState<number | null>(null), wait = useRef(0), H = handOf(run.works.length, big ? 96 : 68, W), i = on ?? run.at, o = on === null ? undefined : run.works[on];
  useEffect(() => { setOn(null); return () => clearTimeout(wait.current); }, [run.works[run.at]?.id]);
  const point = (n: number | null): void => { if (n === on) return; clearTimeout(wait.current); setOn(n); const p = n === null ? null : run.works[n]?.cover ?? null; if (p && on === null) wait.current = window.setTimeout(() => onPeek?.(p), RESTS); else onPeek?.(p); };
  return <div className="kin kin-run"><div className="kin-head"><p className="kin-cap">{o ? <><b>{titleParts(o.title).name}</b>{o.likes > 0 && <em><Heart size={14} />{num(o.likes)}</em>}</> : <b>{run.name}</b>}</p></div>
    <Row hand={H} cards={run.works.map((p) => ({ key: p.id, picture: p.cover, color: p.color }))} name={run.name} on={i} up={on !== null} tells={`${i + 1} of ${H.n}, ${run.works[i]?.title ?? ''}`} onPoint={point} onPress={(n) => { clearTimeout(wait.current); setOn(null); onPeek?.(null); if (n !== run.at) run.onHop(run.works[n]!.id); }} /></div>;
}
interface Known { details: Details | null; made?: ReturnType<typeof modelsOf>[number]; also: ReturnType<typeof modelsOf>; built: Source[]; reached: Level; setReach: (to: Level) => void }
/** What is known of a work, asked for as it stands: who can open it, what made it, and what it stands on. */
/** What was read of the works looked at last. */
const FACTS = new Map<string, Details>();
export function useFacts(page: PageInfo, viaKey: string | null, shown: LineNode | undefined, reach: Reach | undefined, onReach: (at: Level, remix: boolean) => void): Known {
  const [d, setD] = useState<{ of: string; d: Details | null } | null>(null), at = shown?.version ? `${page.id}@${shown.version}` : page.id, details = d?.of === at ? d.d : FACTS.get(at) ?? null;
  // What was read of it before stands at once, and is read anew; one that did not come is asked for again.
  useEffect(() => keepAsking(() => api.details(page.id, viaKey, shown?.version), (r) => { FACTS.delete(at); FACTS.set(at, r); if (FACTS.size > 60) FACTS.delete(FACTS.keys().next().value!); setD({ of: at, d: r }); }), [at, viaKey]);
  const [made, ...also] = madeBy(details?.by ?? page.madeWith, shown ? { model: shown.model, thinking: shown.thinking, ...(shown.by?.startsWith('app:') ? { app: shown.by.slice(4) } : {}) } : details?.by?.now);
  const built = [...(details?.repo ? [{ name: 'This work', url: details.repo }] : []), ...[...(details?.openSource ?? []), ...(details?.found ?? [])].map((o, i) => ({ ...o, works: details?.worksOn?.[i] ?? 0 }))], reached: Level = reach ? (reach.at === 2 && details?.allowRemix ? 3 : reach.at) : 0;
  const setReach = (to: Level): void => { const remix = to === 3; onReach(to, remix); if (to) { if (details && Boolean(details.allowRemix) !== remix) { const is = { ...details, allowRemix: remix }; FACTS.set(at, is); setD({ of: at, d: is }); } } };
  return { details, made, also, built, reached, setReach };
}
/** What people say that is loved most. */
export function useRemark(page: string, count: number, again: unknown): Remark | null {
  const [remark, setRemark] = useState<Remark | null>(null);
  useEffect(() => { setRemark(null); if (!count) return; let is = true; void api.comments(page).then((t) => { if (is) setRemark([...t.items].sort((a, b) => b.likes - a.likes || b.at - a.at)[0] ?? null); }, () => undefined); return () => { is = false; }; }, [page, count, again]);
  return remark;
}
/** On its way to everyone, and when. */
function OnItsWay({ at }: { at: number }): JSX.Element { useMinutes(at); return <><Ring stand={{ st: 'goes', at }} /><b>Lounge in {minsOf(at - Date.now())} min</b></>; }
/** Its two columns: who can open it or who made it, and what made it. */
/** Which slide stands, of how many. */
const Nth = ({ id, n }: { id: string; n: number }): JSX.Element => <span className="beside-day beside-nth"><Layers />{useSlide(id) + 1} / {n}</span>;

export function Facts({ page, f, open, onOpen, reach, onMaker, plays, told, run, lies }: { /** On its side or upright, where the screen stands upright. */ lies?: { on: boolean; onTap: () => void }; run?: RunOf; page: PageInfo; f: Known; open: Opens | null; onOpen: (what: Opens) => () => void; reach?: Reach; onMaker?: () => void; plays?: number; /** One version of it: who made it, and when. */ told?: { by: string | null; app: string | null; at: string | null } }): JSX.Element {
  const { made, also, built, reached } = f, n = f.details?.views ?? plays;
  const its = <><Paid by={page.paid} />{page.slides && !told && <Nth id={page.id} n={page.slides.n} />}{lies && <button className="beside-line" type="button" onClick={lies.onTap}>{lies.on ? <Upright /> : <Wide />}<b>{lies.on ? 'Portrait' : 'Landscape'}</b></button>}{run && <button className="beside-line beside-nth" type="button" aria-expanded={open === 'run'} aria-label={`${run.at + 1} of ${run.works.length} in ${run.name}`} onClick={onOpen('run')}><Layers /><b>{run.at + 1} / {run.works.length}</b><Chev /></button>}</>;
  return <div className="beside-meta">
    {told ? <span className="beside-col">{told.app && <span><Ai app={told.app} /><b>{told.by}</b></span>}<span className="beside-day">{told.at}</span>{its}</span>
      : reach ? <span className="beside-col"><button className="beside-line" type="button" aria-expanded={open === 'reach'} aria-label={`Who can open it: ${reachSays(reach, reached)}${reach.goes ? `, Lounge in ${minsOf(reach.goes - Date.now())} min` : ''}`} onClick={onOpen('reach')}>{reach.yours ? <><ReachMark at={0} /><b>{reachSays(reach)}</b></> : reach.goes ? <OnItsWay at={reach.goes} /> : <><ReachMark at={reach.at} /><b>{reachSays(reach)}</b></>}<Chev /></button>{n !== undefined && <span><LeadPlay /><b>{num(n)}</b> {n === 1 ? 'play' : 'plays'}</span>}{its}</span>
        : <span className="beside-col">{page.maker && <button className="beside-maker" type="button" onClick={onMaker}><Who name={page.maker.name} picture={page.maker.picture} /><span>{page.maker.name}</span></button>}{its}</span>}
    <span className="beside-col">{made && (also.length ? <button className="beside-line" type="button" aria-expanded={open === 'models'} aria-label={`${made.name}${made.levels.length ? `, ${made.levels.join(', ')}` : ''}, and ${also.length} more`} onClick={onOpen('models')}><Model m={made} /><i>+{also.length}</i><Chev /></button> : <span><Model m={made} /></span>)}
      <BuildLine b={f.details?.build} open={open === 'took'} onOpen={onOpen('took')} />
      {built.length > 0 && <button className="beside-line" type="button" aria-expanded={open === 'built'} aria-label={`Open source on GitHub, ${built.length}`} onClick={onOpen('built')}><GitHub /><b>Open source</b><i>{built.length}</i><Chev /></button>}</span>
  </div>;
}
/** What one of its lines holds, under it. */
export function Opened({ f, open, reach, run, big = false, W = 0, onPeek, onSource }: { onSource?: (b: Source) => void; f: Known; open: Opens | null; reach?: Reach; run?: RunOf; big?: boolean; W?: number; onPeek?: (picture: string | null) => void }): JSX.Element {
  return <>
    {open === 'reach' && reach && <div className="beside-reach" role="group" aria-label="Who can open it" data-n={f.reached}><i />{REACH.map((r, i) => <button key={r} type="button" aria-pressed={f.reached === i} onClick={() => f.setReach(i as Level)}>{r}</button>)}</div>}
    {open === 'models' && <div className="beside-list" data-of="models" role="list" aria-label="Also made with" tabIndex={0}>{f.also.map((m, i) => <span key={`${m.name} ${m.levels}`} role="listitem" style={{ '--n': i } as CSSProperties}><Model m={m} /></span>)}</div>}
    {open === 'took' && f.details?.build && <BuildMore b={f.details.build} />}
    {open === 'built' && <div className="beside-list">{f.built.map((b, i) => <SourceName key={b.name + b.url} b={b} n={i} onSource={onSource} />)}</div>}
    {open === 'run' && run && <RunHand run={run} big={big} W={W} onPeek={onPeek} />}
  </>;
}
/** The number of the others gives way to the model's name and its level, which are read whole. */
export function readWhole(e: HTMLElement): void { const much = e.querySelector<HTMLElement>('.beside-line i:not(.by-ai)'), said = much?.parentElement?.querySelector('em'); if (much) { much.hidden = false; much.hidden = Boolean(said && said.scrollWidth > said.clientWidth); } }

/** How far the panel is drawn off before the work plays. */
export const DRAWN = 96;
/** How far the work lies on under the panel, so that drawing it off shows more of the work and no bare ground. */
const UNDER = 128;
/** How long it takes to run off. */
const GONE = 420;
/** The panel's edge, taken and drawn aside to play; let go short of that, it goes back. Play does the same by a button and a key. */
function Seam({ root, onDrawn }: { root: { current: HTMLDivElement | null }; onDrawn: () => void }): JSX.Element {
  const from = useRef<number | null>(null), at = useRef(0);
  const draw = (to: number): void => { at.current = to; root.current?.style.setProperty('--pull', `${to}px`); };
  const end = (go: boolean): void => {
    if (from.current === null) return;
    from.current = null; root.current?.removeAttribute('data-pulling');
    // Far enough, it runs off the screen and the work plays under it; short of that it goes back.
    if (!go || at.current < DRAWN) { draw(0); return; }
    draw(innerWidth); setTimeout(() => { onDrawn(); draw(0); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : GONE);
  };
  return <i className="beside-seam" aria-hidden="true"
    onPointerDown={(e) => { if (!e.isPrimary || e.button) return; from.current = e.clientX; at.current = 0; root.current?.setAttribute('data-pulling', ''); e.currentTarget.setPointerCapture(e.pointerId); }}
    onPointerMove={(e) => { if (from.current !== null) draw(Math.max(0, e.clientX - from.current)); }}
    onPointerUp={() => end(true)} onPointerCancel={() => end(false)} />;
}

export function Beside({ page, viaKey, line, version, own, plays, liked, onLike, saved, onSave, onShare, shared, reported, onReport, onTrash, onBack, onPlay, onTouch, covers, onMaker, others, reach, onReach, written, comments, talkTo, onVersion, onRestore, onWork, onWhole, came, was = false, onWas, run, onSource }: {
  onSource: (b: Source) => void;
  run?: RunOf; page: PageInfo; viaKey: string | null; line: Line | null; /** The earlier version that plays, or none. */ version: number | null; own: boolean; plays?: number;
  liked: boolean; onLike: () => void; saved: boolean; onSave: () => void; onShare?: () => void; shared: boolean; reported: boolean; onReport: () => void; onTrash?: () => void;
  onBack: () => void; onPlay: () => void; /** Into the work with the hands, in one press. */ onTouch: () => void; /** A press on the work is this screen's: where it plays has no press of its own. */ covers: boolean; onMaker?: () => void; others: readonly PageInfo[];
  /** Its maker's own: who can open it. */ reach?: Reach; onReach: (at: Level, remix: boolean) => void; written?: { on: boolean; onTap: () => void };
  /** What people say, where they may: how many, and the thread itself. */ comments?: { count: number; thread: () => JSX.Element };
  talkTo?: { app: string | null; stands?: Stands | null; /** Written about it and not sent. */ draft?: string; onSay: () => void; onSpeak?: () => void };
  /** It has just changed. */ came?: Came; was?: boolean; onWas: (on: boolean) => void;
  onVersion: (n: LineNode) => void; onRestore: (n: LineNode) => void; onWork: (id: string) => void; onWhole: () => void;
}): JSX.Element {
  const [size, setSize] = useState<[number, number]>([innerWidth, innerHeight]), slides = version === null ? page.slides : undefined, round = useRound(page, slides), z = seatOf(...size, Boolean(slides));
  // The work's own frame, drawn by the Lounge or the stage, ends where the picture here does.
  useLayoutEffect(() => { document.documentElement.style.setProperty('--beside', `${z.x - 8 + (slides ? 0 : UNDER)}px`); }, [z.x, slides]);
  useEffect(() => { const on = (): void => setSize([innerWidth, innerHeight]); addEventListener('resize', on); return () => removeEventListener('resize', on); }, []);
  const [asked, setOpen] = useState<Opens | 'none' | null>(null), open: Opens | null = asked === 'none' ? null : asked ?? (run ? 'run' : null), [sure, setSure] = useState(false);
  const [ground, setGround] = useState<Ground | null>(null), [peek, setPeek] = useState<string | null>(null), hold = useRef(0), count = comments?.count ?? 0;
  useEffect(() => { setOpen(null); setSure(false); }, [page.id]);
  const remark = useRemark(page.id, count, open === 'say');
  useEffect(() => { if (!sure) return; const t = window.setTimeout(() => setSure(false), 4000); return () => clearTimeout(t); }, [sure]);
  const shown = version === null ? undefined : line?.nodes.find((n) => n.page_id === page.id && n.version === version), f = useFacts(page, viaKey, shown, reach, onReach), { details } = f, picture = shown?.picture ?? page.cover;
  useEffect(() => { let is = true; if (slides) { if (round) setGround((g) => ({ ...g, c: round.tray, ink: round.ink }) as Ground); return; } void groundFrom(picture, page.color).then((g) => { if (is) setGround(g); }); return () => { is = false; }; }, [picture, page.color, slides, round]);
  useEffect(() => { setPeek(null); return () => clearTimeout(hold.current); }, [page.id]);
  const name = titleParts(page.title).name, words = came && !shown ? came.said ?? '' : shown ? shown.words ?? shown.changed ?? '' : page.subtitle ?? details?.subtitle ?? '';
  const toggle = (what: Opens) => (): void => setOpen(open === what ? 'none' : what), says = open === 'say' && comments, by = shown?.by?.startsWith('app:') ? nameOf(shown.by.slice(4)) : null;

  // What does not fit is said shorter, the least needed first; what is opened comes down under what was pressed, and the name stays where it is while there is room.
  const box = useRef<HTMLDivElement>(null), stood = useRef<{ of: string; y: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const e = box.current; if (!e) return;
    const lay = (): void => {
      const under = e.querySelector<HTMLElement>('.beside-under')!, list = e.querySelector<HTMLElement>('.beside-list'), lim = z.foot - 28 - z.head, of = [page.id, version, ...size].join();
      under.style.height = '';
      readWhole(e);
      if (list) list.style.height = `${Math.min(list.scrollHeight, 110)}px`;
      // What people say takes the room the line had, or its own least, as far as there is any: nothing is said shorter for it.
      const least = Math.max((stood.current?.of === of && stood.current.h) || 0, 360); if (says) under.style.height = '44px';
      for (const n of ['0', '1', '2', '3', '4', '5']) { e.dataset.snug = n; if (e.offsetHeight <= lim) break; }
      if (list) { const r = list.dataset.of ? 32 : 44, room = list.offsetHeight + lim - e.offsetHeight, long = list.scrollHeight > room + 1; list.style.height = `${long ? Math.max(1, Math.floor((room - r / 2) / r)) * r + r / 2 : list.scrollHeight}px`; list.toggleAttribute('data-long', long); }
      const mid = Math.max(z.head, Math.round((z.foot - e.offsetHeight) / 2)), was = stood.current?.of === of ? stood.current : null, still = !asked || asked === 'none';
      if (still) stood.current = { of, y: mid, h: under.offsetHeight };
      if (says) under.style.height = `${Math.min(Math.max(lim - e.offsetHeight + under.offsetHeight, 0), least)}px`;
      e.style.top = `${still || !was ? mid : Math.max(z.head, Math.min(was.y, z.foot - 28 - e.offsetHeight))}px`;
    };
    lay(); const o = new ResizeObserver(lay); for (const c of e.children) if (!says || !c.matches('.beside-under')) o.observe(c);
    return () => o.disconnect();
  });
  // Escape puts away what was opened here before the app hears it, after what lies over it.
  useEffect(() => {
    if ((!asked || asked === 'none') && !sure) return;
    const key = (e: globalThis.KeyboardEvent): void => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(null); setSure(false); } };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [asked, sure]);
  const see = (p: string | null): void => { clearTimeout(hold.current); setPeek(p); };
  const older = own && shown, style = { '--ground': ground?.c ?? 'rgb(60 60 60)', '--on': ground?.ink ?? '#fff', '--no': ground?.ink === '#161614' ? '#fff' : '#161614', '--e': `${z.e}px`, '--b': `${z.b}px`, '--h': `${z.h}px`, '--x': `${z.x}px`, '--two': `${z.two ?? 0}px`, '--wide': `${z.w}px`, '--foot-y': `${z.foot}px` } as CSSProperties;
  const bright = document.documentElement.dataset.look !== 'dark', inkAt = (x: number, y: number): CSSProperties => { const l = ground ? lightOn(picture, z.x - 8, size[1], x, y) : 0; return (bright ? l * .8 + .2 : l * .93 + .07) > .52 ? { color: '#161614' } : {}; };
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { const e = root.current; return () => leaves(e, '.beside-hand, .beside-play, .beside-acts'); }, []);
  return <div className="beside" ref={root} data-big={z.big ? '' : undefined} data-two={z.two ? '' : undefined} data-ink={ground?.ink === '#161614' ? 'dark' : 'light'} data-ready={ground ? '' : undefined} style={style}>
    <div className="beside-work" data-seam={slides ? undefined : ''} aria-hidden="true">{came?.picture && <Over picture={came.picture} on={was} className="beside-over" />}{peek && <i key={peek} style={{ backgroundImage: `url("${peek}")` }} />}{slides && <b style={{ backgroundImage: meltOf('var(--ground)', (z.x - 104) / (z.x - 8), (z.x - 16) / (z.x - 8)) }} />}</div>
    <i className="beside-ground" data-seam={slides ? undefined : ''} aria-hidden="true" />
    {covers && <button className="beside-press" type="button" tabIndex={-1} aria-hidden="true" onClick={onPlay} />}
    {!slides && <Seam root={root} onDrawn={onPlay} />}
    <button className="beside-back tap" type="button" aria-label="Back" style={inkAt(z.e + z.b / 2, 28 + z.b / 2)} onClick={onBack}><Back /></button>
    <button className="beside-hand tap" type="button" style={inkAt(z.e + z.h / 2, z.foot + z.h / 2)} aria-label="Touch the work" onClick={onTouch}><TouchHand /></button>
    <button className="beside-play tap" type="button" style={inkAt(z.e + z.h + 12 + 64 * GL.q, z.foot + z.h / 2)} aria-label={`Play ${name}`} onClick={onPlay}><LeadPlay />Play</button>
    <Sound className="beside-sound" />
    {came?.picture && !shown && <Was key={came.of} picture={came.picture} className="beside-was" on={was} onOn={onWas} />}
    <div ref={box} className="beside-words">
      <h1 data-long={[...name].length > 26 ? '' : undefined}>{name}</h1>
      {written && <button className="beside-tongue tap" type="button" aria-pressed={written.on} onClick={written.onTap}><Letters />Original language</button>}
      {words && <p>{words}</p>}
      <Facts run={run} page={page} f={f} open={open} onOpen={toggle} reach={reach} onMaker={onMaker} plays={plays} told={older || came ? { by: shown ? by : came?.app ? nameOf(came.app) : null, app: shown ? by : came?.app ?? null, at: shown ? day(shown.at) : came?.at ? since(came.at) : null } : undefined} />
      <div className="beside-under">
        <Opened f={f} open={open} reach={reach} run={run} big={z.big} W={z.two ?? z.w} onPeek={see} onSource={onSource} />
        {!says && <Family line={line} page={page} at={version} big={z.big} W={z.two ?? z.w} others={others} onPeek={see} onWhole={onWhole} onWork={onWork}
          onVersion={(n) => { if (n.picture) { setPeek(n.picture); clearTimeout(hold.current); hold.current = window.setTimeout(() => setPeek(null), 1200); } onVersion(n); }} />}
        {comments && <button className="beside-say" type="button" aria-expanded={Boolean(says)} onClick={toggle('say')}>{!says && remark && <span className="beside-remark" dir="auto">{remark.text}</span>}
          <span>{!says && remark && <Who name={remark.name} picture={remark.picture} />}{count > 0 || says ? <>Comments{count > 0 && <> <b>{count}</b></>}</> : 'Say something'}{says && <Chev />}</span></button>}
        {says && comments.thread()}
      </div>
    </div>
    {came && !shown ? <Tell key={came.of} came={came} className="beside-tell" /> : older ? <button className="beside-again tap" type="button" onClick={() => onRestore(shown)}>Go back to this one</button>
      : <div className="beside-acts">{sure ? <button className="beside-sure" type="button" autoFocus onClick={onTrash}>Move to Trash</button> : <>
        <button type="button" aria-label="Like" title="Like" aria-pressed={liked} onClick={onLike}><Heart on={liked} size={22} />{page.likes + (liked ? 1 : 0) > 0 && <b>{num(page.likes + (liked ? 1 : 0))}</b>}</button>
        <button type="button" aria-label="Save" title="Save" aria-pressed={saved} onClick={onSave}><Bookmark on={saved} /></button>
        {onShare && <button type="button" aria-label="Share" title="Share" onClick={onShare}>{shared ? <Check /> : <Share size={22} />}</button>}
        {own ? onTrash && <button type="button" aria-label="Trash" title="Trash" onClick={() => setSure(true)}><Bin /></button> : <button type="button" aria-label={reported ? 'Reported' : 'Report'} title={reported ? 'Reported' : 'Report'} disabled={reported} onClick={onReport}>{reported ? <Check /> : <Flag />}</button>}</>}</div>}
    {talkTo && <div className="beside-talk" data-only={older || came ? '' : undefined}>
      <button type="button" aria-label={andStands('Say what to change', talkTo.stands)} title="Say what to change" data-busy={busyOf(talkTo.stands)} onClick={talkTo.onSay}>{(busyOf(talkTo.stands) && talkTo.stands!.who) || talkTo.app ? <Ai app={((busyOf(talkTo.stands) && talkTo.stands!.who) || talkTo.app)!} bare /> : <Pen />}{busyOf(talkTo.stands) === 'on' ? <Dots /> : talkTo.draft && <span>{talkTo.draft}</span>}</button>
      {talkTo.onSpeak && <button className="beside-mic" type="button" aria-label="Speak" title="Speak" onClick={talkTo.onSpeak}><Mic /></button>}
    </div>}
  </div>;
}
