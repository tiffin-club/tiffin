import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type JSX } from 'react';
import type { PageInfo } from './api.js';
import { badgesOf, inkOn } from './badge.js';
import { Bubble, Focus, Fork, Heart, More, Share, Turn } from './icons.js';
import type { Said } from './Pages.js';
import { forkLabel } from './fork.js';
import { runOf } from './run.js';
import { sweeper } from './swipe.js';

/** Beside the page: like (its count only when there is one), share, the way over to the page's back, and More. Ported from Campsite's FeedRail. */
export function Rail({ page, liked, onLike, onShare, onTurn, turned = false, onMore, said, onFork, onFocus, play = false }: { page: PageInfo; liked: boolean; onLike: () => void; onShare: () => void; /** Turns the page over: on the front itself, never only in More. Left out for a page with no back (the bridge's 'face'). */ onTurn?: () => void; /** The page shows its back. */ turned?: boolean; onMore: () => void; /** The Lounge's comments: how many, and the tap that opens them. */ said?: { count: number; onOpen: () => void }; /** A Lounge tiffin made the person's own (spec 12-11, Lounge Fork): fork.ts says where it is offered. */ onFork?: () => void; /** The page takes the whole screen (focus.ts); `play` is set where the page says it is played with the hands, and the button then shows it. */ onFocus: () => void; play?: boolean }): JSX.Element {
  const likes = page.likes + (liked ? 1 : 0);
  return <div className="rail">
    <button className="tap" type="button" aria-label="Like" aria-pressed={liked} onClick={onLike}><Heart on={liked} /></button>
    <span>{likes > 0 ? likes.toLocaleString('en-US') : ''}</span>
    {said && <><button className="tap" type="button" aria-label="Comments" onClick={said.onOpen}><Bubble /></button>
      <span>{said.count > 0 ? said.count.toLocaleString('en-US') : ''}</span></>}
    {onFork && <button className="tap" type="button" data-bare aria-label={forkLabel()} title={forkLabel()} onClick={onFork}><Fork /></button>}
    <button className="tap" type="button" data-bare aria-label="Share" onClick={onShare}><Share /></button>
    {onTurn && <button className="tap" type="button" data-bare data-sound="flip" aria-label="Turn over" aria-pressed={turned} onClick={onTurn}><Turn /></button>}
    <button className="tap" type="button" data-bare data-play={play ? '' : undefined} aria-label="Focus" onClick={onFocus}><Focus /></button>
    <button className="tap" type="button" data-bare aria-label="More" onClick={onMore}><More /></button>
  </div>;
}

/** What is playing, at the page's foot: its tiffin, its title, and where it sits among the pages. */
export function Info({ pages, at, railed = false, onAt }: { pages: PageInfo[]; at: number; railed?: boolean; /** A dot is a way to its page. */ onAt?: (i: number) => void }): JSX.Element | null {
  const p = pages[at];
  if (!p) return null;
  return <div className="info" data-railed={railed ? '' : undefined} aria-live="polite">
    <span className="from">{p.tiffin}</span>
    <span className="title">{p.title}</span>
    {pages.length > 1 && <span className="dots">{pages.map((q, i) => <button key={q.id} type="button" className="tap" aria-label={`Page ${i + 1}: ${q.title}`} aria-current={i === at ? 'true' : undefined} onClick={() => { if (i !== at) onAt?.(i); }}><i data-on={i === at ? '' : undefined} /></button>)}</span>}
  </div>;
}

/**
 * Mine's tiffins, as Campsite's camp rail had its camps: a neutral disk each, the newest first. A tap
 * turns only that tiffin's pages; the same tap again turns all of them. The name is the page's foot (Info), not a label.
 */
export function Tiffins({ pages, on, onPick, feed }: { pages: PageInfo[]; on: string | null; onPick: (tiffin: string) => void; /** Where a sweep that begins on the rail goes: to the page (Pages `feed`), so the thumb need not start above the rail. */ feed?: { current: ((m: Said) => void) | null } }): JSX.Element | null {
  const tiffins = pages.filter((p, i) => pages.findIndex((q) => q.tiffin === p.tiffin) === i);
  const badges = badgesOf(tiffins.map((p) => p.tiffin));
  // A sweep along the screen moves the pick too: the picked disk comes into view.
  const nav = useRef<HTMLElement>(null);
  const sweep = useRef(sweeper());
  useEffect(() => { nav.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }, [on]);
  // The picked name's own width, measured once it is picked: longer than the band, it moves inside it (src/run.ts).
  const name = useRef<HTMLElement>(null);
  const [run, setRun] = useState<ReturnType<typeof runOf>>(null);
  useLayoutEffect(() => { setRun(on && name.current ? runOf(name.current.scrollWidth) : null); }, [on, pages]);
  if (!tiffins.length) return null;
  return <nav className="tiffins" aria-label="Your tiffins" ref={nav}
    onTouchStart={(e) => { const t = e.touches[0]; if (e.touches.length === 1 && t) sweep.current.start(t.clientX, t.clientY, e.timeStamp); }}
    onTouchMove={(e) => { const t = e.touches[0], d = t && sweep.current.move(t.clientX, t.clientY, e.timeStamp); if (d) feed?.current?.({ tiffin: 'drag', ...d }); }}
    onTouchEnd={(e) => { const d = sweep.current.end(e.timeStamp); if (d) feed?.current?.({ tiffin: 'release', ...d }); }}
    onTouchCancel={() => { const d = sweep.current.cancel(); if (d) feed?.current?.({ tiffin: 'release', ...d }); }}>
    {tiffins.map((p, i) => {
      const picked = on === p.tiffin, runs = picked && run;
      return <button key={p.tiffin} className="tap disk" type="button" aria-label={p.tiffin} title={p.tiffin} aria-pressed={picked} data-runs={runs ? '' : undefined}
        style={{ '--tint': p.color, '--ink-on': inkOn(p.color), ...(runs ? { '--by': `${run.by}px`, '--ms': `${run.ms}ms` } : {}) } as CSSProperties}
        onClick={(e) => { onPick(p.tiffin); e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }}>
        <b>{badges[i]}</b><span aria-hidden><i ref={picked ? name : undefined}>{p.tiffin}</i></span>
      </button>;
    })}
  </nav>;
}
