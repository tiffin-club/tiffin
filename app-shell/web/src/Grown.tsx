import { useEffect, useRef, useState, type CSSProperties, type JSX } from 'react';
/** As many as a work's line opens (LINE_WORKS, src/page/line.ts): past that no number is said. */
const LINE_SHOWS = 24;
import type { Branch, Twig } from './api.js';
import { Who } from './Beside.js';

/*
 * What grew of a work, under it (docs/SPIN-OFF-LINE.md): a line comes down out of its picture and each work made from it opens at an
 * end, with the first made from that one at its shoulder. Every picture plays; past the ones drawn, the number opens the whole line.
 */
const bg = (w: Twig): CSSProperties => ({ background: w.cover ? `${w.color} center / cover url("${w.cover}")` : w.color });
const playOf = (w: Twig): string => (w.maker ? `Play ${w.title}, ${w.maker}` : `Play ${w.title}`);

export function Grown({ of, branch, still, onPlay, onAll }: { /** The work above. */ of: string; branch: Branch; /** Something lies over it: no key reaches it. */ still?: boolean; onPlay: (ids: string[], id: string) => void; onAll: () => void }): JSX.Element {
  const drawn = branch.kids.flatMap((k) => (k.next ? [k.id, k.next.id] : [k.id])), more = branch.n - drawn.length, tab = still ? -1 : undefined;
  // It grows once, when it is first seen.
  const box = useRef<HTMLElement>(null), [up, setUp] = useState(false);
  useEffect(() => {
    if (up || !box.current) return;
    const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) setUp(true); }, { rootMargin: '0px 0px -15% 0px' });
    io.observe(box.current); return () => io.disconnect();
  }, [up]);
  return <section className="grown" ref={box} data-up={up ? '' : undefined} style={{ '--n': branch.kids.length } as CSSProperties} aria-label={`Grown from ${of}`}>
    <ul>{branch.kids.map((k, i) => <li key={k.id} style={{ '--i': i } as CSSProperties}>
      <button className="grown-pic tap" type="button" tabIndex={tab} aria-label={playOf(k)} style={bg(k)} onClick={() => onPlay(drawn, k.id)} />
      {k.next && <button className="grown-next tap" type="button" tabIndex={tab} aria-label={playOf(k.next)} style={bg(k.next)} onClick={() => onPlay(drawn, k.next!.id)} />}
      <span className="grown-by"><Who name={k.maker} picture={k.face ?? ''} /><b>{k.maker}</b></span>
    </li>)}</ul>
    {more > 0 && <button className="grown-all tap" type="button" tabIndex={tab} onClick={onAll}>{branch.n < LINE_SHOWS ? `${more} more` : 'More'}</button>}
  </section>;
}

/** What a work came of, over it: its picture plays. */
export function CameFrom({ from: f, onPlay }: { from: NonNullable<Branch['from']>; onPlay: (ids: string[], id: string) => void }): JSX.Element {
  return <button className="maker-from tap" type="button" aria-label={`From ${f.title}, ${f.maker}`} onClick={() => onPlay([f.id], f.id)}><i style={{ background: f.cover ? `${f.color} center / cover url("${f.cover}")` : f.color }} /><span>From {f.maker}</span></button>;
}
