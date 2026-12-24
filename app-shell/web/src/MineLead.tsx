import { type CSSProperties, type JSX, useEffect, useRef, useState } from 'react';
import type { PageInfo } from './api.js';
import { cardLook, inkOn } from './badge.js';
import { Brolly } from './Brolly.js';
import { InPlace } from './InPlace.js';
import { pressedOn } from './inplace.js';
import { inked, isShot, onShot } from './ready.js';

/*
 * Mine's first floor (shelves.ts leadOf): the page that just came for this person, the whole stage of it, playing, with the
 * shelves' edge under it. It is laid out at the stage's own size, so Focus takes the same frame as it stands and nothing in
 * it moves (inplace.ts). It says nothing of its own: the page says its name. Playing here is not looking at it: only Focus
 * tells the server. Scrolled away, it is held,
 * and gone from behind the header.
 */
export function MineLead({ page, tr, awake, over, onOpen, onStood, onNear }: {
  page: PageInfo; tr: string; /** Mine is shown and nothing plays or lies over it. */ awake: boolean; /** A list laid out takes its place. */ over: boolean; onOpen: () => void;
  /** It is on screen, or no longer. */ onStood: (on: boolean) => void; /** Its floor is the one shown, played or not. */ onNear: (on: boolean) => void;
}): JSX.Element {
  const box = useRef<HTMLElement>(null), slot = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(true);
  useEffect(() => {
    const io = new IntersectionObserver((es) => setNear(es.at(-1)!.intersectionRatio > .5), { threshold: [.5] });
    io.observe(box.current!); return () => io.disconnect();
  }, []);
  const on = awake && near;
  useEffect(() => { onStood(on); }, [on]);
  useEffect(() => { onNear(near && !over); return () => onNear(false); }, [near, over]);
  return <section className="mlead" aria-label={page.tiffin} ref={box} data-away={near ? undefined : ''}>
    <div className="mlead-page" ref={slot} data-shot={isShot(page.cover) ? '' : undefined} style={{ ...cardLook(page), ...(page.cover ? {} : inked(page.color)), color: inkOn(page.color) } as CSSProperties}>
      {page.cover ? null : <Brolly />}<InPlace key={page.id} p={page} quiet={!on} />
      {page.cover && <span className="still-on" data-shot={isShot(page.cover) ? '' : undefined} style={onShot(page.color) as CSSProperties} aria-hidden="true"><Brolly /></span>}{!page.cover && <b className="mlead-title" aria-hidden="true">{page.title}</b>}<i className="mlead-edge" /></div>
    <button className="mlead-hit" data-key={tr} type="button" aria-label={page.title} onClick={() => { pressedOn(slot.current); onOpen(); }} />
  </section>;
}
