import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { More } from '../web/src/More.js';

const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const page = { id: 'weather', title: 'Low tide, first light', tiffin: 'Coast' } as never;
const noop = (): void => undefined;

/*
 * Owner 12-13 (screenshot of More over a page): a sheet across the whole foot, with the page's name again, is too much.
 * More opens a small menu where the ⋯ is, as iOS opens a button's menu: only its rows, grown out of the button.
 */
describe('More is a menu at its button, not a sheet over the foot', () => {
  const html = renderToStaticMarkup(createElement(More, { page, favorite: false, reported: false, onFavorite: noop, onReport: noop, onClose: noop }));
  it('carries only its rows: no grip, no second title', () => {
    expect(html).toMatch(/class="more-menu rows"/);
    expect(html).not.toMatch(/sheet-grip|sheet-head|Low tide, first light<\/b>/);
    expect(html).toMatch(/Favorite/);
    expect(html).toMatch(/Report/);
  });
  it('stands beside the ⋯ (the rail\'s last button) and grows out of it', () => {
    const rule = css.match(/\.more-menu \{[^}]*\}/)?.[0] ?? '';
    expect(rule).toMatch(/right: calc\(12px \+ 48px/);
    expect(rule).toMatch(/bottom: calc\(var\(--safe-bottom\) \+ 76px \+ 16px\)/);
    expect(rule).toMatch(/transform-origin: (100% 100%|bottom right|right bottom)/);
    expect(css).not.toMatch(/\.more-veil \{[^}]*background: rgba\(0, 0, 0, \.4\)/);
  });
});
