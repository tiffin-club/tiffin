import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type JSX, type PointerEvent, type ReactNode } from 'react';
import { api, type Cover, type LineNode, type PageInfo } from './api.js';
import type { Ask } from './asking.js';
import { faceOf, shotFor } from './badge.js';
import { BENCH, type BenchAt } from './bench.js';
import { mouse, Picture, type Card } from './CoverGrid.js';
import { dayName } from './dates.js';
import { Heart, Lock } from './icons.js';
import { Soft } from './Light.js';
import { lineOfCover } from './mine-open.js';
import { behind, lean } from './hand.js';
import { AT, HANDS, numbersOf, Small, Up, useOrder, versionsSaid, type Plays } from './Piles.js';
import { onlyYours, told, type Does, type Stand } from './stands.js';
import { Face as AiFace } from './AskTalk.js';
import { Where } from './Where.js';

/*
 * Mine on a wide window: where one works. One work of theirs lies framed on the bench and stays there, with what was said to it in a strip
 * under it; the shelf beside it goes by, and what is rested on there lies on the bench.
 */

/** Goes over from one picture into the next: the last one leaves once the new one covers it. */
function Over({ of, ms, className, draw }: { of: string; ms: number; className: string; draw: (of: string) => ReactNode }): JSX.Element {
  const [all, setAll] = useState([of]);
  if (all.at(-1) !== of) setAll([all.at(-1)!, of]);
  return <div className={className} aria-hidden="true">{all.map((p, i) => <div key={p} className="over" style={i ? { animationDuration: `${ms}ms` } : undefined} onAnimationEnd={(e) => { if (e.target === e.currentTarget) setAll((a) => a.slice(-1)); }}>{draw(p)}</div>)}</div>;
}
const isPicture = (p: string): boolean => /^(?:\/|https?:|data:|blob:)/.test(p);
/** A picture taken upright, in a frame that lies: itself in the middle, and on both sides the same turned over, out of focus. */
const framed = (p: string): ReactNode => (!isPicture(p) ? <i className="bench-flat" style={{ background: p }} /> : <><Soft picture={p} n={8} className="bench-far" />
  <div className="bench-wide"><Soft picture={p} n={3} /><Soft picture={p} n={3} /><Soft picture={p} n={3} /></div><img src={p} alt="" draggable={false} onLoad={(e) => e.currentTarget.toggleAttribute('data-lies', e.currentTarget.naturalWidth > 1.2 * e.currentTarget.naturalHeight)} /></>);
const lit = (p: string): ReactNode => (!isPicture(p) ? <i className="bench-flat" style={{ background: p }} /> : <Soft picture={p} n={8} />);

interface Row { key: string; name: string; when: string; picture?: string; color: string; likes?: number; now?: boolean; go: () => void }
interface Does2 { onPlay: (c: Cover) => void; onMore: (id: string) => void; onChange: ((c: Cover) => void) | undefined; onVersion: (c: Cover, n: LineNode) => void; onChapter: (c: Cover, id: string) => void; onWhere: (p: PageInfo, does: Does) => void; onSwitch: ((id: string | null) => void) | undefined }

/** What was asked for already, by the work and when it changed last. */
const lines = new Map<string, LineNode[]>();
function useVersions(c: Cover): LineNode[] | undefined {
  const key = `${c.id}@${c.latest}`, asks = c.own && !(c.count > 1 && !c.lined), [, came] = useState(0);
  useEffect(() => {
    if (!asks || lines.has(key)) return;
    let is = true;
    const t = window.setTimeout(() => void api.line(c.id, null).then((l) => { if (!l) return; lines.set(key, l.nodes.filter((n) => n.page_id === c.id && n.version !== null).sort((a, b) => b.version! - a.version!)); if (is) came((n) => n + 1); }, () => undefined), BENCH.rest);
    return () => { is = false; clearTimeout(t); };
  }, [key, asks]);
  return asks ? lines.get(key) : undefined;
}

function Lies({ c, card, p, stand, asked, own, does }: { c: Cover; card: Card; p: PageInfo | undefined; stand: (Stand & { open: boolean }) | undefined; asked: string | undefined; own: PageInfo[]; does: Does2 }): JSX.Element {
  const { versions, spins } = numbersOf(c, own), nodes = useVersions(c), chapters = c.count > 1 && !c.lined ? lineOfCover(c) : undefined, [seen, setSeen] = useState<string | null>(null), rests = useRef(0);
  const own1 = c.cover ? shotFor(c.cover) : c.color;
  const rows: Row[] = chapters ? [...chapters].reverse().map((x) => ({ key: x.id, name: x.title, when: '', color: x.color, ...(x.cover ? { picture: x.cover } : {}), now: x.id === c.id, go: () => does.onChapter(c, x.id) }))
    : nodes ? nodes.map((n) => ({ key: String(n.version), name: n.words ?? n.changed ?? c.subject, when: n.at ? dayName(n.at) : '', color: c.color, ...(n.current && c.cover ? { picture: shotFor(c.cover) } : n.picture ? { picture: n.picture } : {}), ...(n.likes ? { likes: n.likes } : {}), now: n.current, go: () => does.onVersion(c, n) }))
    : [{ key: 'now', name: asked ?? c.subject, when: dayName(c.latest), color: c.color, ...(c.cover ? { picture: shotFor(c.cover) } : {}), now: true, go: () => does.onPlay(c) }];
  useEffect(() => { setSeen(null); return () => clearTimeout(rests.current); }, [c.id]);
  const rest = (r: Row | null): void => { clearTimeout(rests.current); if (!r) { setSeen(null); return; } rests.current = window.setTimeout(() => setSeen(r.picture ?? null), BENCH.rest); };
  const shows = seen ?? own1, at = (e: { target: EventTarget }): Row | undefined => rows.find((r) => r.key === (e.target as Element).closest<HTMLElement>('.bench-row')?.dataset.at);
  return <div className="bench">
    <Over of={shows} ms={BENCH.light} className="bench-light" draw={lit} />
    <div className="bench-frame"><Over of={shows} ms={BENCH.swap} className="bench-pic" draw={framed} /></div>
    <div key={c.tr} className="bench-in">
      <div className="bench-words">
        <div>
          <div className="bench-head"><h2>{card.name}</h2><button className="pile-more tap" type="button" aria-label={`About ${card.name}`} aria-haspopup="dialog" onClick={() => does.onMore(c.id)}><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg></button></div>
          {asked && <p className="bench-said">{asked}</p>}
          {p && stand && !c.yours && !p.journal && told(stand) ? <p className="pile-where"><Up id={p.id} onSwitch={does.onSwitch} /><Where key={p.id} stand={stand} onDo={(d) => does.onWhere(p, d)} /></p>
            : (stand && !stand.open) || c.yours ? <p className="pile-tag"><Lock />{onlyYours(stand, c.yours)}</p>
            : p && <button className="bench-got tap" type="button" aria-label={`${p.likes} likes, ${p.comments ?? 0} comments`} onClick={() => does.onMore(c.id)}><Heart size={20} />{p.likes}<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round"><path d="M5 5h14a1.500 1.500 0 0 1 1.500 1.500v8.500a1.500 1.500 0 0 1-1.500 1.500h-7.500L7.500 20v-3.500H5a1.500 1.500 0 0 1-1.500-1.500V6.500A1.500 1.500 0 0 1 5 5z" /></svg>{p.comments ?? 0}</button>}
        </div>
        <div className="bench-do">{does.onChange && c.own && !p?.journal && <button className="bench-change tap" type="button" onClick={() => does.onChange!(c)}>Change it</button>}<button className="bench-play tap" type="button" aria-label={`Play ${card.name}`} onClick={() => does.onPlay(c)}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M7 4.5v15l13-7.5z" /></svg>Play</button></div>
      </div>
      <h3>{chapters ? 'Chapters' : 'Versions'}<em>{chapters ? c.count : versions}</em>{spins > 0 && <>Spin-offs<em>{spins.toLocaleString('en')}</em></>}</h3>
      <div className="bench-strip" onPointerOver={(e) => { if (e.pointerType === 'mouse') rest(at(e) ?? null); }} onPointerLeave={() => rest(null)} onFocus={(e) => { if (e.target.matches(':focus-visible')) setSeen(at(e)?.picture ?? null); }} onBlur={() => rest(null)}>
        {rows.map((r) => <button key={r.key} className="bench-row tap" type="button" data-at={r.key} data-now={r.now ? '' : undefined} onClick={r.go}><i style={faceOf({ color: r.color, ...(r.picture ? { cover: r.picture } : {}) }, '').look} /><span><b>{r.name}</b><small>{r.when}{r.likes !== undefined && <><Heart size={14} />{r.likes}</>}</small></span></button>)}
      </div>
    </div>
  </div>;
}

/** Holds what lies on the bench: the shelf is drawn once, however many are rested on. */
function Room({ at, on0, lies, shelf, lone }: { at: BenchAt; on0: string; lies: (tr: string) => JSX.Element; shelf: ReactNode; lone: boolean }): JSX.Element {
  const [had, setHad] = useState({ first: on0, on: on0 }), on = had.first === on0 ? had.on : on0, box = useRef<HTMLDivElement>(null), rests = useRef(0);
  const put = (tr: string | undefined): void => { if (tr) setHad({ first: on0, on: tr }); }, of = (e: { target: EventTarget }): string | undefined => (e.target as Element).closest<HTMLElement>('[data-tr]')?.dataset.tr;
  useLayoutEffect(() => { for (const e of box.current?.querySelectorAll('[data-tr]') ?? []) e.toggleAttribute('data-on', (e as HTMLElement).dataset.tr === on); });
  useEffect(() => () => clearTimeout(rests.current), []);
  const over = (e: PointerEvent): void => { clearTimeout(rests.current); const tr = e.pointerType === 'mouse' ? of(e) : undefined; if (tr && tr !== on) rests.current = window.setTimeout(() => put(tr), BENCH.rest); };
  return <section className="mshelf mbench" aria-label="Mine" data-lone={lone ? '' : undefined} style={{ '--v': at.v, '--m': `${at.m}px`, '--bw': `${at.w}px`, '--fh': `${at.h}px`, '--cs': at.hands, '--ds': at.small } as CSSProperties}>
    {lies(on)}
    <div ref={box} className="bench-shelf" onPointerOver={over} onPointerLeave={() => clearTimeout(rests.current)} onFocus={(e) => { if (e.target.matches(':focus-visible')) put(of(e)); }}>{shelf}</div>
  </section>;
}

export function Bench({ at, covers, received, show, plays, asks, own, stands, foot, rows, ...does }: Does2 & { /** Beside a work that stands alone. */ rows?: ReactNode; at: (lone: boolean) => BenchAt; covers: (Cover | null)[]; received?: Card; show: (c: Cover) => Card; plays: Plays; asks: readonly Ask[]; own: PageInfo[]; stands: (p: PageInfo) => Stand & { open: boolean }; /** What stands under the last of the shelf. */ foot?: ReactNode }): JSX.Element {
  const one = covers.length + Number(Boolean(received) && !covers.includes(null)) < 2, lone = one && !rows, seat = at(lone), { mine, first, same, months } = useOrder(covers, received, own, stands, Math.ceil(HANDS / seat.hands) * seat.hands);
  const saidOf = (c: Cover): string | undefined => asks.find((a) => a.page === c.id || a.as === c.id)?.words ?? c.words, all = [...first.filter((c): c is Cover => c !== null), ...same, ...months.flatMap(([, l]) => l)], shows = (tr: string): Cover => all.find((c) => c.tr === tr) ?? all[0]!;
  const cell = (c: Cover | null): JSX.Element => {
    const card = c ? show(c) : received!, back = c ? behind(c).map((f) => faceOf(f, '').look) : card.faces.slice(1).map((f) => f.look), p = mine(c), st = p && stands(p);
    return <div className="pile cover" key={card.key} data-tr={c?.tr}>
      <button className="pile-hand tap" type="button" data-key={card.key} aria-label={card.label} style={{ '--an': `${lean(back.length + 1)}deg` } as CSSProperties} {...mouse(card, { plays: plays.of(card.key), over: plays.over, out: plays.out })} onClick={(e) => (card.all ? card.all(e.currentTarget.getBoundingClientRect()) : card.go())}>
        {back.map((look, k) => <i key={k} className="pile-back" style={{ '--j': k + 1, ...look } as CSSProperties} />).reverse()}
        <span className="pile-front"><Picture c={card} plays={plays.of(card.key)} /></span>
      </button>
      <b className="bench-name">{card.name}</b>
      {card.ai ? <span className="pile-ai"><i className="ask-mark cover-ai" data-has={card.ai.has} aria-hidden="true"><AiFace app={card.ai.name} /></i>{AT[card.ai.has]}</span>
        : <span className="bench-is">{st && !st.open && <Lock />}{c?.yours ? 'New' : st?.st === 'held' && told(st) ? 'Held' : !c ? card.count ?? card.day : c.lined || c.count < 2 ? versionsSaid(numbersOf(c, own).versions) : card.count && `${card.count} · ${card.day}`}</span>}
    </div>;
  };
  const old = (c: Cover): JSX.Element => <div key={c.tr} data-tr={c.tr}><Small c={c} card={show(c)} plays={plays} /></div>;
  return <Room at={seat} lone={lone} on0={all[0]!.tr} lies={(tr) => { const c = shows(tr), p = mine(c); return <Lies c={c} card={show(c)} p={p} stand={p && stands(p)} asked={saidOf(c)} own={own} does={does} />; }} shelf={<>
    {one ? rows : <div className="bench-hands">{first.map(cell)}</div>}
    {same.length > 0 && <div className="olds same">{same.map(old)}</div>}
    {months.map(([name, works]) => <div className="mon" key={name}><h3>{name}</h3><div className="olds">{works.map(old)}</div></div>)}
    {foot}
  </>} />;
}
