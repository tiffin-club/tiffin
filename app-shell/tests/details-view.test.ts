import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DetailsView } from '../web/src/More.js';
import type { Line } from '../web/src/api.js';

/* A page's Details (the upload pivot, D6): its owner sees views, people and the link; anyone else neither. */
describe('Details', () => {
  it('shows the owner views, people and the link; anyone else neither', async () => {
    const base = { saved: 3, likes: 4, comments: 1, files: { n: 5, bytes: 18_432 }, by: { source: 'Claude Code', models: ['claude-opus-5-6'] } };
    const owner = renderToStaticMarkup(createElement(DetailsView, { d: { ...base, views: 12, people: 9, byLink: 10, byLounge: 2, link: { on: true, key: 'g1.x' } }, onLink: () => undefined, exportFrom: '/api/pages/pg_x/export' }));
    // The counts are one line of words, not a row of figures (owner 12-21).
    expect(owner).toContain('<p class="counts">12 views · 9 people · 4 likes · 3 saved · 1 comment</p>');
    expect(owner).not.toMatch(/class="facts?"/);
    expect(owner).toContain('10 by link · 2 from the Lounge');
    expect(owner).toContain('Made with <span>Claude Opus 5.6</span>');
    expect(owner).toContain('Uploaded by Claude Code');
    expect(owner).toContain('5 files · 18 KB');
    // Stopping the link is last and alone, as iOS keeps a destructive row (owner 12-21).
    expect(owner).toMatch(/New link.*<a class="row tap" href="\/api\/pages\/pg_x\/export" download="">.*Export as sent<\/a>.*Stop link/);
    const other = renderToStaticMarkup(createElement(DetailsView, { d: base }));
    expect(other).not.toMatch(/views|people|by link|Stop link|New link|Export/i);
    expect(other).toContain('<p class="counts">4 likes · 3 saved · 1 comment</p>');
  });
  it('leaves a count of nothing out, and says so once when the owner\'s page has no view yet', () => {
    const none = { saved: 0, likes: 0, comments: 0, files: { n: 1, bytes: 900 }, by: null };
    expect(renderToStaticMarkup(createElement(DetailsView, { d: { ...none, views: 0, people: 0, byLink: 0, byLounge: 0 } }))).toMatch(/<p class="counts">No views yet<\/p>(?!.*by link)/);
    expect(renderToStaticMarkup(createElement(DetailsView, { d: none }))).not.toContain('class="counts"');
    expect(renderToStaticMarkup(createElement(DetailsView, { d: { ...none, views: 1, people: 1, likes: 1 } }))).toContain('1 view · 1 person · 1 like');
  });
});

/* P1-3 (2026-12-21): a page remixed from a template says which, to anyone who opens its Details. */
describe('Details of a remix', () => {
  it('names the template it came from', () => {
    const d = { saved: 0, likes: 0, comments: 0, files: { n: 1, bytes: 900 }, by: null, remixedFrom: { id: 'pg_s', title: 'Tide clock' } };
    expect(renderToStaticMarkup(createElement(DetailsView, { d }))).toContain('<small class="made-by">Spin-off of Tide clock</small>');
    expect(renderToStaticMarkup(createElement(DetailsView, { d: { ...d, remixedFrom: undefined } }))).not.toContain('Spin-off');
  });
});

/* Made with (owner 2026-12-22, CONTEXT.md): the model an agent named, by its provider's name, on a line of its own. */
describe('Details of what a page was made with', () => {
  const view = (by: { source: string; models: string[] } | null): string => renderToStaticMarkup(createElement(DetailsView, { d: { saved: 0, likes: 0, comments: 0, files: { n: 1, bytes: 900 }, by } }));
  it('names the model above who uploaded the page', () => {
    expect(view({ source: 'Claude', models: ['claude-opus-5-6'] })).toMatch(/<small class="made-by">Made with <span>Claude Opus 5\.6<\/span><\/small><small class="made-by"><span>Uploaded by Claude<\/span>/);
  });
  it('breaks a line between two models, never inside a name', () => {
    expect(view({ source: 'Claude', models: ['claude-opus-5-6', 'gpt-5.2-codex'] })).toContain('Made with <span>Claude Opus 5.6</span> + <span>GPT-5.2-Codex</span></small>');
  });
  it('has no such line where no agent named one: no guess from the app, and no word that it is unknown', () => {
    for (const by of [{ source: 'ChatGPT', models: [] }, { source: 'Claude', models: ['Claude'] }, null]) expect(view(by)).not.toMatch(/Made with|unknown/i);
  });
});

/* On staging, 12-22: someone signed out read "Uploaded by you" on a page another person had put up themself. */
describe('Details of a page its maker put up with no agent', () => {
  const d = { saved: 0, likes: 0, comments: 0, files: { n: 2, bytes: 77_702 }, by: { source: 'person', models: [] } };
  it('says you to its maker, and nothing of it to anyone else', () => {
    expect(renderToStaticMarkup(createElement(DetailsView, { d: { ...d, views: 0, people: 0 } }))).toContain('Uploaded by you</span> · <span>2 files');
    const other = renderToStaticMarkup(createElement(DetailsView, { d }));
    expect(other).not.toMatch(/Uploaded by/);
    expect(other).toContain('<small class="made-by"><span>2 files · 76 KB</span></small>');
  });
});

/* Owner 2026-12-24 (src/page/terms.ts): what a page sells, and whose work and money is in it. */
describe('Details of what a page sells and who is in it', () => {
  it('names the sponsor first, then the price as an American reads it and where it is sold', () => {
    const d = { saved: 0, likes: 0, comments: 0, files: { n: 1, bytes: 900 }, by: null, commerce: { product: 'Linen shirt', price: 120, currency: 'USD', url: 'https://shop.example.com/linen' }, provenance: { sponsor: 'Loom House', attribution: 'Photographs: Loom House', disclosure: 'Links earn a commission' } };
    expect(renderToStaticMarkup(createElement(DetailsView, { d }))).toMatch(/Sponsored by <span>Loom House<\/span>.*Links earn a commission.*Linen shirt · \$120 · <a href="https:\/\/shop\.example\.com\/linen" target="_blank" rel="[^"]*nofollow[^"]*">shop\.example\.com<\/a>.*Credits · Photographs: Loom House/);
    expect(renderToStaticMarkup(createElement(DetailsView, { d: { ...d, commerce: undefined, provenance: undefined } }))).not.toMatch(/Sponsored|Credits/);
  });
});

/* docs/SPIN-OFF-LINE.md: the page as it first was, as it is now and what was made from it are one picture, whole a button. */
describe('the line of a work, in Details', () => {
  const step = (handle: string, col: number, row: number, made_from: string | null = null) => ({ page_id: handle.split('@')[0]!, version: 1, handle, title: 'T', at: 0, current: false, changed: null, picture: `/${handle}`, made_from, col, row });
  const d = { saved: 0, likes: 0, comments: 0, files: { n: 1, bytes: 900 }, by: null }, show = (nodes: Line['nodes']): string => renderToStaticMarkup(createElement(DetailsView, { d, line: { at: nodes[0]!.handle, nodes, more: 0 }, onLine: () => undefined }));
  it('stands there once there is more than one step, with a way to each from what it was made from', () => {
    const three = show([step('pg_a@1', 0, 0), step('pg_a@2', 1, 0), step('pg_b@1', 1, 1, 'pg_a@1')]);
    expect(three).toMatch(/<button class="ln-row tap"[^>]*aria-label="The line of this work, 3 steps"/);
    expect([three.match(/<path /g)!.length, three.match(/<img /g)!.length]).toEqual([2, 3]);
    expect(show([step('pg_a@1', 0, 0)])).not.toContain('ln-row');
  });
});

/* Owner 2026-12-27: the GitHub repository a page is built from (src/page/repo.ts). */
describe('Details of a page with a repository', () => {
  const REPO = 'https://github.com/ana/harbour';
  const base = { saved: 0, likes: 0, comments: 0, files: { n: 1, bytes: 900 }, by: null }, view = (d: object, more: object = {}): string => renderToStaticMarkup(createElement(DetailsView, { d: { ...base, ...d }, ...more }));
  it('links to it by its name, for anyone', () => {
    expect(view({ repo: REPO })).toMatch(/GitHub · <a href="https:\/\/github\.com\/ana\/harbour" target="_blank" rel="noopener noreferrer nofollow ugc">ana\/harbour<\/a>/);
    expect(view({})).not.toMatch(/GitHub/);
  });
  it('lets its maker alone add or change it', () => {
    const own = { onRepo: async () => null };
    expect(view({}, own)).toContain('Add GitHub link'); expect(view({ repo: REPO }, own)).toContain('Change GitHub link');
    expect(view({ repo: REPO })).not.toMatch(/(Add|Change) GitHub link/);
  });
});

/* Owner 2026-12-28: the open source a page stands on, as its maker says it (src/page/terms.ts). */
describe('Details of what a page stands on', () => {
  const view = (openSource?: { name: string; url: string; license?: string }[]): string => renderToStaticMarkup(createElement(DetailsView, { d: { saved: 0, likes: 0, comments: 0, files: { n: 1, bytes: 900 }, by: null, ...(openSource ? { openSource } : {}) } }));
  it('names each project with its licence, says whose word it is, and opens its repository apart from tiffin', () => {
    const said = view([{ name: 'three.js', url: 'https://github.com/mrdoob/three.js', license: 'MIT' }, { name: 'Rapier', url: 'https://github.com/dimforge/rapier.js' }]);
    expect(said).toContain('Open source, as its maker lists it · <a href="https://github.com/mrdoob/three.js" target="_blank" rel="noopener noreferrer nofollow ugc">three.js</a> (MIT), <a href="https://github.com/dimforge/rapier.js"');
  });
  it('has no such line where nobody said', () => expect(view()).not.toContain('Open source'));
});
