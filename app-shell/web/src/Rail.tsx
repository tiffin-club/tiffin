import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type JSX } from 'react';
import type { PageInfo } from './api.js';
import { badgesOf, inkOn } from './badge.js';
import { Back, Bubble, Focus, Fork, Heart, More, Plus, Publish, Turn } from './icons.js';
import { footStep, pitchOf } from './foot.js';
import { sweeper } from './swipe.js';
import { forkLabel } from './fork.js';
import { runOf } from './run.js';
import { dayMark } from './day.js';

/** Beside the page: like (its count only when there is one), share, the way over to the page's back, and More. Ported from Campsite's FeedRail. */
export function Rail({ page, liked, onLike, publish, onTurn, turned = false, onMore, said, onFork, onFocus, play = false, focused = false }: { page: PageInfo; liked: boolean; onLike: () => void; /** The person's own page in Mine: sent to the Lounge (on), and the tap that sends it or takes it back (owner 12-13). Sharing elsewhere is in More. */ publish?: { on: boolean; onTap: () => void }; /** Turns the page over: on the front itself, never only in More. Left out for a page with no back (the bridge's 'face'). */ onTurn?: () => void; /** The page shows its back. */ turned?: boolean; onMore: () => void; /** The Lounge's comments: how many, and the tap that opens them. */ said?: { count: number; onOpen: () => void }; /** A Lounge tiffin made the person's own (spec 12-11, Lounge Fork): fork.ts says where it is offered. */ onFork?: () => void; /** The page takes the whole screen (focus.ts); `play` is set where the page says it is played with the hands, and the button then shows it. */ onFocus: () => void; play?: boolean; /** In focus, with the marks up (up.ts): the button leads out of it. */ focused?: boolean }): JSX.Element {
  const likes = page.likes + (liked ? 1 : 0);
  return <div className="rail">
    <button className="tap" type="button" aria-label="Like" aria-pressed={liked} onClick={onLike}><Heart on={liked} /></button>
    <span>{likes > 0 ? likes.toLocaleString('en-US') : ''}</span>
    {said && <><button className="tap" type="button" aria-label="Comments" onClick={said.onOpen}><Bubble /></button>
      <span>{said.count > 0 ? said.count.toLocaleString('en-US') : ''}</span></>}
    {onFork && <button className="tap" type="button" data-bare aria-label={forkLabel()} title={forkLabel()} onClick={onFork}><Fork /></button>}
    {publish && <button className="tap" type="button" data-bare data-on={publish.on ? '' : undefined} aria-label={publish.on ? 'In the Lounge' : 'Send to the Lounge'} aria-pressed={publish.on} onClick={publish.onTap}><Publish on={publish.on} /></button>}
    {onTurn && <button className="tap" type="button" data-bare data-sound="flip" aria-label="Turn over" aria-pressed={turned} onClick={onTurn}><Turn /></button>}
    <button className="tap" type="button" data-bare data-play={play ? '' : undefined} aria-label="Focus" aria-pressed={focused} onClick={onFocus}><Focus out={!focused} /></button>
    <button className="tap" type="button" data-bare aria-label="More" onClick={onMore}><More /></button>
  </div>;
}

/** What is playing, at the page's foot: its tiffin, its title, and where it sits among the pages. The whole foot turns the page (foot.ts):
 * a sweep along it, the arrows at its ends, a dot. Each goes the one way a key does (`onTurn`, `onAt`: Pages), never straight to a page. */
export function Info({ pages, at, railed = false, onAt, onTurn, takes, onTake }: { pages: PageInfo[]; at: number; railed?: boolean; /** The subject's takes (takes.ts): how many, and which is shown. */ takes?: { at: number; n: number }; /** A mark is a way to its take. */ onTake?: (i: number) => void; /** A dot is a way to its page. */ onAt?: (i: number) => void; /** The arrows and a sweep along the foot: on (+1) or back (-1), as a key turns it. */ onTurn?: (s: 1 | -1) => void }): JSX.Element | null {
  const foot = useRef<HTMLDivElement>(null);
  const sweep = useRef(sweeper());
  /** A sweep that locked is not also a tap on the dot or arrow it began on. */
  const swept = useRef(false);
  const [width, setWidth] = useState(286);
  useLayoutEffect(() => {
    const el = foot.current;
    if (!el) return;
    const read = (): void => setWidth(el.clientWidth || 286);
    read();
    const ro = new ResizeObserver(read); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const p = pages[at];
  const mark = p ? dayMark(p.day) : null;
  if (!p) return null;
  const many = pages.length > 1, pitch = pitchOf(width, pages.length);
  const tap = (f: () => void) => (): void => { if (swept.current) { swept.current = false; return; } f(); };
  return <div className="info" ref={foot} data-railed={railed ? '' : undefined} data-many={many ? '' : undefined} aria-live="polite"
    onPointerDown={(e) => { swept.current = false; sweep.current.start(e.clientX, e.clientY, e.timeStamp); }}
    onPointerMove={(e) => { const d = sweep.current.move(e.clientX, e.clientY, e.timeStamp); if (d && typeof d.dx === 'number') { swept.current = true; foot.current?.setAttribute('data-sweep', ''); } }}
    onPointerUp={(e) => { foot.current?.removeAttribute('data-sweep'); const d = sweep.current.end(e.timeStamp); if (d && typeof d.dx === 'number') { const s = footStep(d, width); if (s) onTurn?.(s); } }}
    onPointerCancel={() => { foot.current?.removeAttribute('data-sweep'); sweep.current.cancel(); swept.current = false; }}>
    {many && <button type="button" className="tap arrow" aria-label="Previous page" onClick={tap(() => onTurn?.(-1))}><Back /></button>}
    {takes && takes.n > 1 && <span className="takes">{Array.from({ length: takes.n }, (_, i) => <button key={i} type="button" className="tap" aria-label={`Take ${i + 1} of ${takes.n}`} aria-current={i === takes.at ? 'true' : undefined} onClick={tap(() => { if (i !== takes.at) onTake?.(i); })}><i data-on={i === takes.at ? '' : undefined} /></button>)}</span>}
    <span className="line"><span className="from">{p.by && <i className="by" role="img" aria-label={`Curated by ${p.by.name}`} style={p.by.picture ? { backgroundImage: `url(${JSON.stringify(p.by.picture)})` } : undefined}>{p.by.picture ? null : p.by.name.slice(0, 1)}</i>}{mark && <i className="day" data-today={mark.today ? '' : undefined} role="img" aria-label={mark.label}>{mark.n}</i>}<span className="name">{p.tiffin}</span>{p.uploaded && <span className="uploaded">Uploaded</span>}</span><span className="title">{p.title}</span></span>
    {many && (pitch === null
      ? <span className="count">{at + 1} / {pages.length}</span>
      : <span className="dots" style={{ '--pitch': `${pitch}px` } as CSSProperties}>{pages.map((q, i) => <button key={q.id} type="button" className="tap" aria-label={`Page ${i + 1}: ${q.title}`} aria-current={i === at ? 'true' : undefined} onClick={tap(() => { if (i !== at) onAt?.(i); })}><i data-on={i === at ? '' : undefined} /></button>)}</span>)}
    {many && <button type="button" className="tap arrow" data-next aria-label="Next page" onClick={tap(() => onTurn?.(1))}><Back /></button>}
  </div>;
}

/**
 * Mine's tiffins, as Campsite's camp rail had its camps: a neutral disk each, the newest first. A tap
 * turns only that tiffin's pages; the same tap again turns all of them. The name is the page's foot (Info), not a label.
 */
export function Tiffins({ pages, on, onPick, onNew }: { pages: PageInfo[]; on: string | null; onPick: (tiffin: string) => void; /** The + at the rail's end: the talk opens on a new tiffin. */ onNew?: () => void }): JSX.Element | null {
  const tiffins = pages.filter((p, i) => pages.findIndex((q) => q.tiffin === p.tiffin) === i);
  const badges = badgesOf(tiffins.map((p) => p.tiffin));
  // A sweep along the screen moves the pick too: the picked disk comes into view.
  const nav = useRef<HTMLElement>(null);
  useEffect(() => { nav.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }, [on]);
  // The picked name's own width, measured once it is picked: longer than the band, it moves inside it (src/run.ts).
  const name = useRef<HTMLElement>(null);
  const [run, setRun] = useState<ReturnType<typeof runOf>>(null);
  useLayoutEffect(() => { setRun(on && name.current ? runOf(name.current.scrollWidth) : null); }, [on, pages]);
  if (!tiffins.length) return null;
  // On the rail only the rail scrolls (owner 12-13): no sweep that begins here goes across to the Lounge or turns the page.
  const stop = (e: { stopPropagation: () => void }): void => e.stopPropagation();
  return <nav className="tiffins" aria-label="Your tiffins" ref={nav}
    onTouchStart={stop} onTouchMove={stop} onTouchEnd={stop} onTouchCancel={stop} onPointerDown={stop} onPointerMove={stop} onPointerUp={stop}>
    <div className="disks">{tiffins.map((p, i) => {
      const picked = on === p.tiffin, runs = picked && run;
      return <button key={p.tiffin} className="tap disk" type="button" aria-label={p.tiffin} title={p.tiffin} aria-pressed={picked} data-runs={runs ? '' : undefined}
        style={{ '--tint': p.color, '--ink-on': inkOn(p.color), ...(runs ? { '--by': `${run.by}px`, '--ms': `${run.ms}ms` } : {}) } as CSSProperties}
        onClick={(e) => { onPick(p.tiffin); e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }}>
        <b>{badges[i]}</b><span aria-hidden><i ref={picked ? name : undefined}>{p.tiffin}</i></span>
      </button>;
    })}</div>
    {onNew && <button className="tap new" type="button" aria-label="New tiffin" title="New tiffin" onClick={onNew}><Plus /></button>}
  </nav>;
}
