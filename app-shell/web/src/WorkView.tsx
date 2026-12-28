/**
 * The work screen: the work plays in its own frame (styles.css, data-view) and around it stand who made it, what they said of it, and
 * what a person can do with it. The AI's button is Focus's own (App.tsx). A press on the work, or Play, gives it the whole screen.
 */
import type { JSX } from 'react';
import { Back, Bubble, Check, Heart, Keep, More, PlayMark, Share } from './icons.js';
import { titleParts } from './titleparts.js';
import type { PageInfo } from './api.js';

const Face = ({ who }: { who: NonNullable<PageInfo['maker']> }): JSX.Element => (who.picture ? <img src={who.picture} alt="" referrerPolicy="no-referrer" /> : <i aria-hidden="true">{who.name.slice(0, 1)}</i>);

export function WorkView({ page, liked, onLike, said, onBack, onMore, onPlay, onMaker, onSave, onShare, shared = false }: {
  page: PageInfo; liked: boolean; onLike: () => void; said?: { count: number; onOpen: () => void };
  onBack: () => void; onMore: () => void; onPlay: () => void; onMaker?: () => void; onSave?: () => void; onShare?: () => void; shared?: boolean;
}): JSX.Element {
  const likes = page.likes + (liked ? 1 : 0), name = titleParts(page.title).name;
  return <div className="view">
    <button className="view-back tap" type="button" aria-label="Back" onClick={onBack}><Back /></button>
    <div className="view-head"><h1>{name}</h1>{page.maker && <button type="button" onClick={onMaker}><Face who={page.maker} />{page.maker.name}</button>}</div>
    <button className="view-more tap" type="button" aria-label="More" onClick={onMore}><More /></button>
    <button className="view-play tap" type="button" aria-label={`Play ${name}`} onClick={onPlay}><PlayMark />Play</button>
    {page.subtitle && <p className="view-said">{page.subtitle}</p>}
    <div className="view-acts">
      <button className="tap" type="button" aria-label="Like" aria-pressed={liked} onClick={onLike}><Heart on={liked} size={22} />{likes > 0 && <b>{likes.toLocaleString('en-US')}</b>}</button>
      {said && <button className="tap" type="button" aria-label="Comments" onClick={said.onOpen}><Bubble size={22} />{said.count > 0 && <b>{said.count.toLocaleString('en-US')}</b>}</button>}
      {onSave && <button className="tap" type="button" aria-label="Save" title="Save" onClick={onSave}><Keep size={22} /></button>}
      {onShare && <button className="tap" type="button" aria-label="Share" title="Share" onClick={onShare}>{shared ? <Check /> : <Share size={22} />}</button>}
    </div>
  </div>;
}
