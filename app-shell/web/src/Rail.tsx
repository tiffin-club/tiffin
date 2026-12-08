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
export function Info({ pages, at }: { pages: PageInfo[]; at: number }): JSX.Element | null {
  const p = pages[at];
  if (!p) return null;
  return <><i className="foot" aria-hidden="true" /><div className="info" aria-live="polite">
    <span className="from">{p.tiffin}</span>
    <span className="title">{p.title}</span>
    {pages.length > 1 && <span className="dots" aria-hidden="true">{pages.map((q, i) => <i key={q.id} data-on={i === at ? '' : undefined} />)}</span>}
  </div></>;
}
