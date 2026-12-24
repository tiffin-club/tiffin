import { createElement as h, type ReactElement } from 'react';
import { inkOn } from './badge.js';

/**
 * tiffin on his way with the work (owner 12-24): his own walk from the film, thirteen drawings, on the spot (styles.css
 * .walker). `on` is the plain colour he stands on; on a dark one, or over a picture (none given), a line of light goes round him.
 */
export function Walker({ on }: { on?: string }): ReactElement {
  return h('span', { className: 'walker', 'data-night': !on || inkOn(on) === '#fff' ? '' : undefined, 'aria-hidden': true });
}
