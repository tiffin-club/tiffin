import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

const { More } = (await import(/* @vite-ignore */ new URL('../web/src/More.tsx', import.meta.url).href)) as { More: (p: Record<string, unknown>) => null };
const src = readFileSync(new URL('../web/src/More.tsx', import.meta.url), 'utf8');
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const page = { id: 'weather', title: 'Low tide, first light', tiffin: 'Coast' };
const noop = (): void => undefined;

/*
 * Owner 12-13 (screenshots of More over a page): a sheet across the whole foot, naming the page again, is too much; then the
 * menu left a wide gap at the right. More opens a small menu at the ⋯, as iOS opens a button's menu, in groups of rows.
 */
describe('More is a menu at its button, not a sheet over the foot', () => {
  const html = renderToStaticMarkup(createElement(More, { page, favorite: false, reported: false, onFavorite: noop, onReport: noop, onClose: noop, onHide: noop, onDelete: noop }));
  it('carries only its rows: no grip, no second title', () => {
    expect(html).toMatch(/class="more-menu"/);
    expect(html).not.toMatch(/sheet-grip|sheet-head|Low tide, first light<\/b>/);
    expect(html).toMatch(/Favorite/);
    // Like, the Lounge, Share and Turn over are the rail's (owner 2026-12-20); the menu keeps the rest.
    expect(html).not.toMatch(/Copy link|>Share<|>Like<|Previous|Next/);
  });
  // Owner 12-21 ("pseudo transparent glassy apple native", then "좁게 만들고 디테일은 더 자연스럽게"): narrow iOS glass grown
  // out of the ⋯ at the rail's own edge; Details grow the same glass upward, never a second panel swapped in.
  it('stands over the ⋯ at the rail\'s own edge as narrow glass, and grows out of it', () => {
    const rule = css.match(/\.more-menu \{[^}]*\}/)?.[0] ?? '';
    expect(rule).toMatch(/right: 12px;/);
    expect(rule).toMatch(/bottom: calc\(var\(--safe-bottom\) \+ 24px \+ 48px \+ 8px\)/);
    expect(rule).toMatch(/width: 280px;/);
    expect(rule).toMatch(/transform-origin: calc\(100% - 24px\) 100%/);
    expect(rule).toMatch(/backdrop-filter: blur\(30px\) saturate\(2\)/);
    expect(rule).toMatch(/background: var\(--menu-glass\)/);
    expect(css).toMatch(/@supports not \(\(-webkit-backdrop-filter: blur\(1px\)\) or \(backdrop-filter: blur\(1px\)\)\) \{ \.more-menu \{ background: var\(--raised\); \} \}/);
    expect(css).not.toMatch(/\.more-veil \{[^}]*background: rgba/);
  });
  it('grows Details out of the menu: the glass is uncovered upward and the lines rise in, unless motion is reduced', () => {
    expect(src).toMatch(/clipPath: `inset\(\$\{by\}px 0 0 0 round 24px\)`/);
    expect(src).toMatch(/matchMedia\('\(prefers-reduced-motion: reduce\)'\)\.matches/);
    expect(css).toMatch(/\.more-menu\[data-details\] > \* \{ animation: more-rise 280ms var\(--ease\) both; \}/);
    expect(css).toMatch(/\.more-menu\[data-details\] > \* \{ animation: none; \}/);
  });


});

describe('what More offers depends on whose page it is', () => {
  it('while the server is asked, neither the owner\'s rows nor a report show (nothing shows and then goes)', () => {
    const html = renderToStaticMarkup(createElement(More, { page, favorite: false, reported: false, onFavorite: noop, onReport: noop, onClose: noop, onHide: noop, onDelete: noop }));
    expect(html).not.toMatch(/Report|Hide from Mine|Delete/);
  });
  it('a report is for someone else\'s page; hide and delete for one\'s own only, never both', () => {
    expect(src).toMatch(/\{own === null && <div className="rows"><ReportRow/);
    expect(src).toMatch(/\{own && \(\(onHide && !own\.hidden\) \|\| onToMine \|\| onDelete\) && <div className="rows">/);
    // Hidden from Mine (D3): its owner gets it back from More, and Hide is armed on the first tap, like Delete.
    expect(src).toMatch(/\{own\?\.hidden && <div className="rows">[\s\S]*?api\.hidePage\(page\.id, false\)[\s\S]*?Show in Mine/);
    expect(src).toMatch(/export function HideRow[\s\S]*?reportTap\(armed\) === 'arm'/);
  });
});

describe('how the owner\'s page was made reads whole', () => {
  it('each part of the line keeps together, so "48 s" never breaks in two', () => {
    expect(src).toMatch(/madeByLine\(own\.made\)\.split\(' · '\)\.map/);
    expect(css).toMatch(/\.more-menu \.made-by span \{ display: inline-block; max-width: 100%; overflow-wrap: anywhere; \}/);
  });
  it('a part longer than the menu wraps inside it, never cut at the edge ("Uploaded by Claude Code (session chec")', () => {
    expect(css).not.toMatch(/\.more-menu \.made-by span \{[^}]*white-space: nowrap/);
  });
});

describe('the groups meet on the same hairline as the rows (owner 12-13: no black band under a group)', () => {
  it('a group after a group is parted by one hairline inset to the words, not a band; rows inside a group are not ruled', () => {
    expect(css).toMatch(/\.more-menu \.rows \+ \.rows::before, \.more-menu \.about \+ \.rows::before \{ content: ''; position: absolute; top: 0; left: 56px; right: 0; height: 1px; background: var\(--line\); \}/);
    expect(css).toMatch(/\.more-menu \.row \+ \.row \{ box-shadow: none; \}/);
    expect(css).not.toMatch(/\.more-menu \.rows \+ \.rows \{[^}]*border-top: 8px/);
  });

});
