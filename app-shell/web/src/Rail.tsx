import type { JSX } from 'react';
import type { PageInfo } from './api.js';
import { Heart, More, Share } from './icons.js';

/** Beside the page: like (its count only when there is one), share, and the page's back. Ported from Campsite's FeedRail. */
export function Rail({ page, liked, onLike, onShare, onMore }: { page: PageInfo; liked: boolean; onLike: () => void; onShare: () => void; onMore: () => void }): JSX.Element {
  const likes = page.likes + (liked ? 1 : 0);
  return <div className="rail">
    <button className="tap" type="button" aria-label="Like" aria-pressed={liked} onClick={onLike}><Heart on={liked} /></button>
    <span>{likes > 0 ? likes.toLocaleString('en-US') : ''}</span>
    <button className="tap" type="button" aria-label="Share" onClick={onShare}><Share /></button>
    <span />
    <button className="tap" type="button" aria-label="Turn this page over" onClick={onMore}><More /></button>
  </div>;
}

/** What is playing, at the page's foot: its tiffin, its title, and where it sits among the pages. */
export function Info({ pages, at, railed = false }: { pages: PageInfo[]; at: number; railed?: boolean }): JSX.Element | null {
  const p = pages[at];
  if (!p) return null;
  return <><i className="foot" aria-hidden="true" /><div className="info" data-railed={railed ? '' : undefined} aria-live="polite">
    <span className="from">{p.tiffin}</span>
    <span className="title">{p.title}</span>
    {pages.length > 1 && <span className="dots" aria-hidden="true">{pages.map((q, i) => <i key={q.id} data-on={i === at ? '' : undefined} />)}</span>}
  </div></>;
}

/**
 * Mine's tiffins, as Campsite's camp rail had its camps: a disk each, in its first page's color, the newest first. A tap
 * turns only that tiffin's pages; the same tap again turns all of them. The name is the page's foot (Info), not a label.
 */
export function Tiffins({ pages, on, onPick }: { pages: PageInfo[]; on: string | null; onPick: (tiffin: string) => void }): JSX.Element | null {
  const tiffins = pages.filter((p, i) => pages.findIndex((q) => q.tiffin === p.tiffin) === i);
  if (!tiffins.length) return null;
  return <nav className="tiffins" aria-label="Your tiffins">
    {tiffins.map((p) => <button key={p.tiffin} className="tap disk" type="button" aria-label={p.tiffin} title={p.tiffin} aria-pressed={on === p.tiffin} style={{ background: p.color }} onClick={(e) => { onPick(p.tiffin); e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }}>
      <b>{[...p.tiffin.trim()][0]?.toUpperCase() ?? ''}</b><span aria-hidden>{p.tiffin}</span>
    </button>)}
  </nav>;
}
