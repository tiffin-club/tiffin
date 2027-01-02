import { useEffect, useRef, useState, type CSSProperties, type JSX } from 'react';
import { createPortal } from 'react-dom';
import type { GoodNews as News } from './api.js';
import { Who } from './Beside.js';
import { Heart, LeadPlay } from './icons.js';
import { backCloses } from './opener.js';

/*
 * One piece of good news, on a striped cloth let down from above as the app opens (src/page/goodnews.ts): what others did with
 * a person's work. The cloth pushes the Lounge down and shows its head under the hem. The picture plays; pushed up, or with the
 * handle at the hem, the cloth goes back up and the Lounge is there.
 */
const AWAY_MS = 420;

/** How far down the cloth hangs: the Lounge's head stays in sight under it. */
export const drop = (w: number, h: number): number => (h <= 500 ? h - 52 : w < 700 ? Math.min(h - 112, 640) : Math.min(h - 200, 660));

/** The cloth: stripes that open downward from above the screen, and a scalloped, bowed hem. */
export function cloth(w: number, h: number): { stripes: string[]; hem: string; top: number } {
  const n = w < 600 ? 7 : w < 1000 ? 9 : 13, bow = w < 600 ? 14 : 26, dip = w < 600 ? 13 : 18, ay = w < 600 ? -190 : -240;
  const y = (x: number): number => Math.round(h - 34 + Math.sin(Math.PI * x / w) * bow);
  let hem = `M0 ${y(0)}`;
  const stripes = Array.from({ length: n }, (_, i) => {
    const x0 = Math.round(w * i / n), x1 = Math.round(w * (i + 1) / n), m = Math.round((x0 + x1) / 2), q = `Q${m} ${y(m) - dip} ${x1} ${y(x1)}`;
    hem += q;
    return `M${w / 2} ${ay}L${x0} ${y(x0)}${q}Z`;
  });
  return { stripes, hem, top: y(w) - 10 };
}

export function GoodNews({ news, onShown, onPlay, onLine, onClose }: { news: News; /** It is on the screen: only now has it been seen. */ onShown: () => void; onPlay: () => void; /** A work made from theirs: the two, with the rest of the line. */ onLine: () => void; onClose: () => void }): JSX.Element {
  const [going, setGoing] = useState(false), from = useRef<number | null>(null), done = useRef(false), box = useRef<HTMLDivElement>(null);
  // What is pressed begins at once, under the cloth as it goes up.
  const up = (then?: () => void): void => {
    if (done.current) return; done.current = true; setGoing(true); still(false); then?.();
    setTimeout(onClose, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : AWAY_MS);
  };
  const still = (on: boolean): void => { document.querySelector('.app')?.toggleAttribute('inert', on); };
  const [size, setSize] = useState<[number, number]>(() => (typeof innerWidth === 'undefined' ? [390, 844] : [innerWidth, innerHeight]));
  const [w, h] = [size[0], drop(...size)], c = cloth(w, h);
  useEffect(() => { const on = (): void => setSize([innerWidth, innerHeight]); addEventListener('resize', on); return () => removeEventListener('resize', on); }, []);
  // The Lounge is pushed down under the hem, and rises as the cloth does.
  useEffect(() => {
    const app = document.querySelector<HTMLElement>('.app'); if (!app) return;
    app.toggleAttribute('data-pushed', !going);
    app.style.setProperty('--pushed', `${h - 34}px`);
    return () => { app.removeAttribute('data-pushed'); };
  }, [h, going]);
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
  const sheet = <div className="good" role="dialog" aria-modal="true" aria-label={`${says}, ${news.title}`} data-going={going ? '' : undefined} ref={box} tabIndex={-1} style={{ '--cloth-h': `${h}px` } as CSSProperties}
    onPointerDown={(e) => { from.current = e.clientY; }} onPointerUp={(e) => { if (from.current !== null && from.current - e.clientY > 56) up(); from.current = null; }} onPointerCancel={() => { from.current = null; }}>
    <svg className="good-cloth" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <path className="p0" d={`M0 0H${w}V${c.top}H0Z`} />{c.stripes.map((d, i) => <path className={i % 2 ? 'p1' : 'p0'} d={d} key={i} />)}<path className="hemline" d={c.hem} />
    </svg>
    <div className="good-in">
      {news.of && <button className="good-line tap" type="button" aria-label={`From ${news.of.title}. See the family`} style={{ background: news.of.cover ? `${news.of.color} center / cover url("${news.of.cover}")` : news.of.color }} onClick={() => up(onLine)} />}
      <button className="good-pic tap" type="button" aria-label={`Play ${news.title}`} style={bg} onClick={() => up(onPlay)}><span><LeadPlay />Play</span></button>
      <div className="good-say">
        <p>{news.who ? <Who {...news.who} /> : <Heart on size={20} />}</p>
        <h2>{says}</h2>
        <p>{news.title}</p>
        {news.text && <q>{news.text}</q>}
      </div>
    </div>
    <button className="good-up tap" type="button" aria-label="To the Lounge" onClick={() => up()}><i /></button>
  </div>;
  // Outside the app it covers, which is inert under it.
  return typeof document === 'undefined' ? sheet : createPortal(sheet, document.body);
}
