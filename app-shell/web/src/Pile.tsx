import type { CSSProperties, JSX } from 'react';
import type { PageInfo, Pile as Piled } from './api.js';

/*
 * A work with others in its line stands on them (docs/SPIN-OFF-LINE.md): their pictures come out from under it, and a press plays the work
 * with its versions over the whole screen (Tree.tsx).
 */
/** Lays the line of a work under it. */
export type Spread = (page: PageInfo) => void;

/** The others, the nearest first, each a picture or its colour. */
export const under = (pile: Piled): JSX.Element[] => pile.of.map((o, i) => <i key={i} style={{ '--k': i + 1, background: o.cover ? `${o.color} center / cover url("${o.cover}")` : o.color } as CSSProperties} />).reverse();

export function Pile({ page, pile, still, className, mine, open, onSpread }: { page: PageInfo; pile: Piled; /** The person's own work: its versions. */ mine?: boolean; /** Something lies over it: no key reaches it. */ still?: boolean; className: string; /** The line lies under the work now: a press puts it away. */ open?: boolean; onSpread: Spread }): JSX.Element {
  return <button className={`${className} tap`} type="button" tabIndex={still ? -1 : undefined} aria-expanded={open} aria-label={mine ? 'Versions' : `${page.title} and ${pile.n} more of its line`} title={mine ? 'Versions' : 'Spin-offs'}
    onClick={() => onSpread(page)}>{under(pile)}</button>;
}
