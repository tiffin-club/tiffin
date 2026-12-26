import { useLayoutEffect, useRef, type JSX } from 'react';
import type { PageInfo, Pile as Piled } from './api.js';
import { Bubble, Canopy, Chapters, Check, Focus, Going, Heart, Keep, Kept, More, Publish, Share, Turn } from './icons.js';
import { forkLabel } from './fork.js';
import { risesOf, type Tap } from './wave.js';
import { Pile, type Spread } from './Pile.js';

/** What a tap on a work's place in the Lounge says it is, on the rail and in ⋯. */
export const publishSays = (p: { on: boolean; waits?: boolean; goes?: number; asks?: boolean }): string => (p.on ? 'In the Lounge' : p.goes ? 'Going to the Lounge. Tap to stop' : p.waits ? 'Going to the Lounge' : p.asks ? 'Kept in Mine' : 'Send to the Lounge');

/**
 * Beside the page: like (its count only when there is one), the Lounge's comments, sending the person's own page to the
 * Lounge (or making a Lounge page theirs), share, turning it over, and More. Restored from the rail #723 took away (owner
 * 2026-12-20: "이전의 직관적인 레일"), ported from Campsite's FeedRail; Share now stands where Focus's own button stood.
 */
export function Rail({ page, liked, onLike, publish, onTurn, turned = false, onShare, shared = false, onMore, said, onFork, onOpen, onChapters, onTalk, onSpread, versions, arrive, leaving = false }: {
  /** The Lounge's reel: the work's line, spread, where others stand with it there. */ onSpread?: Spread;
  /** Focus, a work of the person's that is all its tiffin holds: its versions, where Chapters would stand (mine-open.ts standsOn). */ versions?: Piled;
  /** Focus, the person's own page, where the place has agents: the curtain comes down over it to change it (StageTalk.tsx). */ onTalk?: () => void;
  page: PageInfo; liked: boolean; onLike: () => void;
  /** The person's own page: sent to the Lounge (on), and the tap that sends it or takes it back (owner 12-13). */ publish?: { on: boolean; /** Sent, and not there until its check passes. */ waits?: boolean; /** Goes there by itself at this time; the tap stops it. */ goes?: number; /** Kept in Mine until its maker says; the tap asks. */ asks?: boolean; onTap: () => void };
  /** Turns the page over: on the rail itself, never only in More. Left out for a page with no back (the bridge's 'face'). */ onTurn?: () => void;
  /** The page shows its back. */ turned?: boolean;
  /** Out of the app with its link: the system's share sheet, or the link copied where there is none (share.ts). None for a journal page, which is never shared. */ onShare?: () => void;
  /** The link went (shared or copied): Share turns into a check for a moment (P1-3, by shape). */ shared?: boolean;
  onMore: () => void;
  /** The Lounge's comments: how many, and the tap that opens them. */ said?: { count: number; onOpen: () => void };
  /** A Lounge page made the person's own (fork.ts says where it is offered). */ onFork?: () => void;
  /** The reel's rail, outside Focus (a quick tap, owner 2026-12-20): opens its page in Focus, where Turn over would stand. */ onOpen?: () => void;
  /** Focus: the tiffin's chapters, all of them side by side (ChapterSheet.tsx; owner 12-20, plan item 3). */ onChapters?: () => void;
  /** The tap that brings the rail up: its icons rise in its ripple's order (wave.ts). */ arrive?: Tap | null;
  /** Put away: it fades and answers nothing, until App.tsx takes it off after RAIL_OUT_MS. */ leaving?: boolean;
}): JSX.Element {
  const likes = page.likes + (liked ? 1 : 0);
  const ref = useRef<HTMLDivElement>(null);
  // Before the first paint: each icon's place in the ripple's order.
  useLayoutEffect(() => {
    const el = ref.current; if (!el || !arrive) return;
    const parts = Array.from(el.children) as HTMLElement[];
    const rises = risesOf(arrive, parts.map((c) => { const b = c.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }));
    parts.forEach((c, i) => { c.style.animationDelay = `${rises[i]}ms`; });
  }, [arrive]);
  // P1-16 (audit 12-21): every icon is named on hover too, by the same words a screen reader hears.
  return <div className="rail" ref={ref} data-arrive={arrive ? '' : undefined} data-leaving={leaving ? '' : undefined} inert={leaving}>
    <button className="tap" type="button" aria-label="Like" title="Like" aria-pressed={liked} onClick={onLike}><Heart on={liked} /></button>
    <span>{likes > 0 ? likes.toLocaleString('en-US') : ''}</span>
    {said && <><button className="tap" type="button" aria-label="Comments" title="Comments" onClick={said.onOpen}><Bubble /></button>
      <span>{said.count > 0 ? said.count.toLocaleString('en-US') : ''}</span></>}
    {onFork && <button className="tap" type="button" data-bare aria-label={forkLabel()} title={forkLabel()} onClick={onFork}><Keep size={26} /></button>}
    {publish && <button className="tap" type="button" data-bare data-on={publish.on ? '' : undefined} aria-label={publishSays(publish)} title={publishSays(publish)} aria-pressed={publish.on || publish.waits === true} onClick={publish.onTap}>{publish.goes ? <Going at={publish.goes} /> : publish.asks ? <Kept /> : <Publish on={publish.on} waits={publish.waits} />}</button>}
    {onShare && <button className="tap" type="button" data-bare data-done={shared ? '' : undefined} aria-label="Share" title="Share" onClick={onShare}>{shared ? <Check /> : <Share size={26} />}</button>}
    {onChapters && <button className="tap" type="button" data-bare aria-label="Chapters" title="Chapters" onClick={onChapters}><Chapters /></button>}
    {onSpread && versions && <Pile className="rail-pile" page={page} pile={versions} near={false} mine onSpread={onSpread} />}
    {onSpread && !versions && page.pile && <Pile className="rail-pile" page={page} pile={page.pile} near onSpread={onSpread} />}
    {onOpen && <button className="tap" type="button" data-bare aria-label="Open" title="Open" onClick={onOpen}><Focus /></button>}
    {onTurn && <button className="tap" type="button" data-bare data-sound="flip" aria-label="Turn over" title="Turn over" aria-pressed={turned} onClick={onTurn}><Turn /></button>}
    {onTalk && <button className="tap" type="button" data-bare aria-label="Change with Hermes" title="Change with Hermes" onClick={onTalk}><Canopy size={26} /></button>}
    <button className="tap" type="button" data-bare aria-label="More" title="More" onClick={onMore}><More /></button>
  </div>;
}
