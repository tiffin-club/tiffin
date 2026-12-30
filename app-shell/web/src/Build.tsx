/**
 * What a work took to make, on its own screens: one quiet line beside what made it, and under a press the rest, with what Est. means.
 * It takes the numbers and nothing of the screen it is on: wherever a screen lists what a work is made with, it goes there.
 */
import type { JSX } from 'react';
import { EST, tookOf, tookSaid, type Build, type Took } from './took.js';
import { Chev, Hourglass } from './icons.js';

/** How many of them the line itself says. */
const FIRST = 2;
export const Says = ({ t }: { t: Took }): JSX.Element => <span className="took">{t.est && <i className="est">Est.</i>}<b>{t.value}</b>{t.unit && ` ${t.unit}`}</span>;

export function BuildLine({ b, open, onOpen }: { b: Build | undefined; open: boolean; onOpen: () => void }): JSX.Element | null {
  const all = tookOf(b); if (!b || !all.length) return null;
  const says = all.slice(0, FIRST).map((t) => <Says key={t.key} t={t} />);
  // With nothing more to say there is nothing to press.
  if (all.length <= FIRST && b.est_cost_usd === undefined && !b.note) return <span data-took=""><Hourglass />{says}</span>;
  return <button className="beside-line" type="button" data-took="" aria-expanded={open} aria-label={`It took ${tookSaid(b)}`} onClick={onOpen}><Hourglass />{says}<Chev /></button>;
}

/** What the line holds, under it: the numbers it does not say, and in words what they are. */
export function BuildMore({ b }: { b: Build }): JSX.Element {
  const rest = tookOf(b).slice(FIRST);
  return <div className="build-more" role="group" aria-label="What it took to make">
    {rest.length > 0 && <dl>{rest.map((t) => <div key={t.key}><dt>{t.unit}</dt><dd>{t.value}</dd></div>)}</dl>}
    {b.note && <p>{b.note}</p>}
    {b.est_cost_usd !== undefined && <small><span>{EST}</span>{b.pricing_basis && <span>{b.pricing_basis}</span>}</small>}
  </div>;
}
