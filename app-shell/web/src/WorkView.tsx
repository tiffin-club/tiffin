/**
 * The work screen: the work plays in its own frame (styles.css, data-view) and around it stand who made it, what they said of it, and
 * what a person can do with it. The AI's button is Focus's own (App.tsx). A press on the work, or Play, gives it the whole screen; the hand, the whole screen and the work itself.
 */
import { useLayoutEffect, useRef, type JSX } from 'react';
import { leaves } from './sidework.js';
import { Back, Bubble, Check, Heart, More, LeadPlay, Share, TouchHand } from './icons.js';
import { tintOf } from './initial.js';
import { titleParts } from './titleparts.js';
import type { Line, PageInfo } from './api.js';
import { LineFan } from './LineFan.js';
import { Paid } from './Paid.js';
import { Sound } from './Sound.js';
import { Did, Over, Tell, Was, type Came } from './Came.js';

const Face = ({ who }: { who: NonNullable<PageInfo['maker']> }): JSX.Element => (who.picture ? <img src={who.picture} alt="" referrerPolicy="no-referrer" /> : <i aria-hidden="true" style={{ background: tintOf(who.name) }}>{who.name.slice(0, 1)}</i>);

export function WorkView({ page, said, liked, onLike, talk, onBack, onMore, onPlay, onTouch, onMaker, onRestore, onShare, shared = false, line, own = false, onLine, came, was = false, onWas }: {
  /** What it came from and what came of it; a press opens all of it. */ line?: Line | null; own?: boolean; onLine?: () => void;
  page: PageInfo; /** Its maker's words, or what an earlier version of it was asked. */ said?: string; liked: boolean; onLike: () => void; talk?: { count: number; onOpen: () => void };
  onBack: () => void; onMore: () => void; onPlay: () => void; /** Into the work with the hands, in one press. */ onTouch: () => void; onMaker?: () => void; /** An earlier version of their own: it is the work again. */ onRestore?: () => void; onShare?: () => void; shared?: boolean;
  /** It has just changed. */ came?: Came; was?: boolean; onWas: (on: boolean) => void;
}): JSX.Element {
  const likes = page.likes + (liked ? 1 : 0), name = titleParts(page.title).name;
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { const e = root.current; return () => leaves(e, '.view-hand, .view-play, .view-acts'); }, []);
  return <div className="view" ref={root}>
    <button className="view-back tap" type="button" aria-label="Back" onClick={onBack}><Back /></button>
    <div className="view-head"><h1>{name}</h1>{(page.maker || page.paid) && <span className="view-by">{page.maker && <button type="button" onClick={onMaker}><Face who={page.maker} />{page.maker.name}</button>}<Paid by={page.paid} /></span>}</div>
    <button className="view-more tap" type="button" aria-label="More" onClick={onMore}><More /></button>
    <button className="view-hand tap" type="button" aria-label="Touch the work" onClick={onTouch}><TouchHand /></button>
    <button className="view-play tap" type="button" aria-label={`Play ${name}`} onClick={onPlay}><LeadPlay />Play</button>
    <Sound className="view-sound" />
    {came?.picture && <><Over picture={came.picture} on={was} className="view-over" /><Was key={came.of} picture={came.picture} className="view-was" on={was} onOn={onWas} /></>}
    {came ? <Did came={came} /> : said && <p className="view-said">{said}</p>}
    {!came && onLine && <LineFan line={line ?? null} page={page} own={own} onOpen={onLine} />}
    {came ? <Tell key={came.of} came={came} className="view-tell" /> : onRestore ? <button className="view-again tap" type="button" onClick={onRestore}>Go back to this one</button> : <div className="view-acts">
      <button className="tap" type="button" aria-label="Like" aria-pressed={liked} onClick={onLike}><Heart on={liked} size={22} />{likes > 0 && <b>{likes.toLocaleString('en-US')}</b>}</button>
      {talk && <button className="tap" type="button" aria-label="Comments" onClick={talk.onOpen}><Bubble size={22} />{talk.count > 0 && <b>{talk.count.toLocaleString('en-US')}</b>}</button>}
      {onShare && <button className="tap" type="button" aria-label="Share" title="Share" onClick={onShare}>{shared ? <Check /> : <Share size={22} />}</button>}
    </div>}
  </div>;
}
