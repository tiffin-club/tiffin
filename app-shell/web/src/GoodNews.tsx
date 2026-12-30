import { useEffect, useRef, useState, type CSSProperties, type JSX } from 'react';
import { createPortal } from 'react-dom';
import type { GoodNews as News } from './api.js';
import { Who } from './Beside.js';
import { Heart, LeadPlay } from './icons.js';
import { backCloses } from './opener.js';

/*
 * One piece of good news, let down over the Lounge as the app opens (src/page/goodnews.ts): what others did with a person's work.
 * The picture plays; pushed up, or with the handle at its foot, it goes back up and the Lounge is there.
 */
const AWAY_MS = 420;

export function GoodNews({ news, onShown, onPlay, onLine, onClose }: { news: News; /** It is on the screen: only now has it been seen. */ onShown: () => void; onPlay: () => void; /** A work made from theirs: the two, with the rest of the line. */ onLine: () => void; onClose: () => void }): JSX.Element {
  const [going, setGoing] = useState(false), from = useRef<number | null>(null), done = useRef(false), box = useRef<HTMLDivElement>(null);
  // What is pressed begins at once, under the cloth as it goes up.
  const up = (then?: () => void): void => {
    if (done.current) return; done.current = true; setGoing(true); still(false); then?.();
    setTimeout(onClose, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : AWAY_MS);
  };
  const still = (on: boolean): void => { document.querySelector('.app')?.toggleAttribute('inert', on); };
  useEffect(() => {
    onShown(); still(true);
    box.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape' || e.key === 'ArrowUp') { e.preventDefault(); up(); } };
    addEventListener('keydown', key); const back = backCloses(() => up());
    return () => { removeEventListener('keydown', key); back(); still(false); };
  }, []);
  const bg = { background: news.cover ? `${news.color} center / cover url("${news.cover}")` : news.color } as CSSProperties;
  const who = news.who?.name ?? '';
  const says = news.kind === 'made' ? `${who} made one from yours` : news.kind === 'comment' ? `${who} said something` : `${news.n} ${news.n === 1 ? 'like' : 'likes'}`;
  const sheet = <div className="good" role="dialog" aria-modal="true" aria-label={`${says}, ${news.title}`} data-going={going ? '' : undefined} ref={box} tabIndex={-1}
    onPointerDown={(e) => { from.current = e.clientY; }} onPointerUp={(e) => { if (from.current !== null && from.current - e.clientY > 56) up(); from.current = null; }} onPointerCancel={() => { from.current = null; }}>
    <button className="good-pic tap" type="button" aria-label={`Play ${news.title}`} style={bg} onClick={() => up(onPlay)}><span><LeadPlay />Play</span></button>
    <div className="good-say">
      <p>{news.who ? <Who {...news.who} /> : <Heart on size={20} />}<b>{says}</b></p>
      <h2>{news.title}</h2>
      {news.text && <q>{news.text}</q>}
      {news.of && <button className="good-line tap" type="button" onClick={() => up(onLine)}>From {news.of.title}</button>}
    </div>
    <button className="good-up tap" type="button" aria-label="To the Lounge" onClick={() => up()}><i /></button>
  </div>;
  // Outside the app it covers, which is inert under it.
  return typeof document === 'undefined' ? sheet : createPortal(sheet, document.body);
}
