import type { JSX } from 'react';
import type { PageInfo } from './api.js';
import { faceOf } from './badge.js';
import { Back } from './icons.js';

/** Where a turn leads: the chapter beside, or, across a tiffin's end, another tiffin's page, which shows its face. */
export type Beside = { title: string; tiffin?: { name: string; color: string; cover?: string } };

/*
 * Where the page playing stands, and the ways on from it (owner 12-22: 38 nameless segments along the top said neither which
 * work was playing nor where the next one was, and lay over the page's own words). At the foot, beside ✕: the work's name, its
 * tiffin and its place in it, which opens the tiffin laid out; and a button to each side, for the sweep at the screen's edge.
 * A way that leads into another tiffin shows that tiffin's face before it is taken. It comes and goes with the rail and ✕.
 */
export function Place({ page, line, at, n, prev, next, onTurn, onAll }: {
  page: PageInfo; /** Opened from Living: what changed in it, where its tiffin's name stands. */ line?: string; /** The page among its tiffin's chapters, from 0 (-1 where it is not yet known), of `n`. */ at: number; n: number;
  prev: Beside | null; next: Beside | null; onTurn: (step: 1 | -1) => void;
  /** Lays the tiffin out; none for a tiffin with nothing more to show. */ onAll?: () => void;
}): JSX.Element {
  const way = (to: Beside | null, step: 1 | -1): JSX.Element => {
    const label = to ? `${step < 0 ? 'Previous' : 'Next'}${to.tiffin ? ' tiffin' : ''}: ${to.tiffin?.name ?? to.title}` : '';
    return <button className="place-way tap" type="button" data-step={step} disabled={!to} aria-label={label || (step < 0 ? 'Previous' : 'Next')} title={label || undefined} onClick={() => onTurn(step)}>
      <Back />{to?.tiffin && <i style={faceOf(to.tiffin, '').look} />}
    </button>;
  };
  const words = <><b>{page.title}</b><span><em>{line || page.tiffin}</em>{n > 1 && at >= 0 && <span>{at + 1}/{n}</span>}</span></>;
  return <nav className="place" aria-label="Chapters">
    {way(prev, -1)}
    {onAll ? <button className="place-on tap" type="button" aria-label={`${page.title}, ${at >= 0 ? `chapter ${at + 1} of ${n} of ` : ''}${page.tiffin}. Every chapter`} onClick={onAll}>{words}</button> : <div className="place-on">{words}</div>}
    {way(next, 1)}
  </nav>;
}
