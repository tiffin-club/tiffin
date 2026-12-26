import { createElement as h, type ReactElement } from 'react';
import { inkOn } from './badge.js';

/**
 * The one sign that a work is on its way: a slow light that goes over what stands there until it has drawn (styles.css
 * .passing). No figure, name, bar or wheel (owner 12-26). On a light colour, `on`, it is a shade, or it would not be seen.
 */
export function Passing({ on }: { on?: string }): ReactElement {
  return h('span', { className: 'passing', 'data-shade': on && inkOn(on) !== '#fff' ? '' : undefined, 'aria-hidden': true });
}
