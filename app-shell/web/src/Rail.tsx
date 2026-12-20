import type { JSX } from 'react';
import type { PageInfo } from './api.js';
import { Bubble, Focus, Fork, Heart, More, Publish, Share, Turn } from './icons.js';
import { forkLabel } from './fork.js';

/**
 * Beside the page: like (its count only when there is one), the Lounge's comments, sending the person's own page to the
 * Lounge (or making a Lounge page theirs), share, turning it over, and More. Restored from the rail #723 took away (owner
 * 2026-12-20: "이전의 직관적인 레일"), ported from Campsite's FeedRail; Share now stands where Focus's own button stood.
 */
export function Rail({ page, liked, onLike, publish, onTurn, turned = false, onShare, onMore, said, onFork, onOpen }: {
  page: PageInfo; liked: boolean; onLike: () => void;
  /** The person's own page: sent to the Lounge (on), and the tap that sends it or takes it back (owner 12-13). */ publish?: { on: boolean; onTap: () => void };
  /** Turns the page over: on the rail itself, never only in More. Left out for a page with no back (the bridge's 'face'). */ onTurn?: () => void;
  /** The page shows its back. */ turned?: boolean;
  /** Out of the app with its link: the system's share sheet, or the link copied where there is none (share.ts). None for a journal page, which is never shared. */ onShare?: () => void;
  onMore: () => void;
  /** The Lounge's comments: how many, and the tap that opens them. */ said?: { count: number; onOpen: () => void };
  /** A Lounge page made the person's own (fork.ts says where it is offered). */ onFork?: () => void;
  /** A card's rail, outside Focus (a quick tap, owner 2026-12-20): opens its page in Focus, where Turn over would stand. */ onOpen?: () => void;
}): JSX.Element {
  const likes = page.likes + (liked ? 1 : 0);
  return <div className="rail">
    <button className="tap" type="button" aria-label="Like" aria-pressed={liked} onClick={onLike}><Heart on={liked} /></button>
    <span>{likes > 0 ? likes.toLocaleString('en-US') : ''}</span>
    {said && <><button className="tap" type="button" aria-label="Comments" onClick={said.onOpen}><Bubble /></button>
      <span>{said.count > 0 ? said.count.toLocaleString('en-US') : ''}</span></>}
    {onFork && <button className="tap" type="button" data-bare aria-label={forkLabel()} title={forkLabel()} onClick={onFork}><Fork /></button>}
    {publish && <button className="tap" type="button" data-bare data-on={publish.on ? '' : undefined} aria-label={publish.on ? 'In the Lounge' : 'Send to the Lounge'} aria-pressed={publish.on} onClick={publish.onTap}><Publish on={publish.on} /></button>}
    {onShare && <button className="tap" type="button" data-bare aria-label="Share" onClick={onShare}><Share size={26} /></button>}
    {onOpen && <button className="tap" type="button" data-bare aria-label="Open" onClick={onOpen}><Focus /></button>}
    {onTurn && <button className="tap" type="button" data-bare data-sound="flip" aria-label="Turn over" aria-pressed={turned} onClick={onTurn}><Turn /></button>}
    <button className="tap" type="button" data-bare aria-label="More" onClick={onMore}><More /></button>
  </div>;
}
