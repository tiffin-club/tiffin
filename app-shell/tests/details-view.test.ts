import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DetailsView, FirstAndNow } from '../web/src/More.js';
import type { PageVersion } from '../web/src/api.js';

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
    expect(renderToStaticMarkup(createElement(DetailsView, { d }))).toContain('<small class="made-by">Branched from Tide clock</small>');
    expect(renderToStaticMarkup(createElement(DetailsView, { d: { ...d, remixedFrom: undefined } }))).not.toContain('Branched');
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

/* Its maker sees the page as it first was beside the page now (tests/first-look.test.ts keeps the pictures). */
describe('first and now, in Details', () => {
  const v = (version: number, picture?: string): PageVersion => ({ version, title: 'T', by: 'person', via: 'http', message: null, at: 0, files: 0, current: false, kept: false, ...(picture ? { picture } : {}) });
  const show = (list: PageVersion[]): string => renderToStaticMarkup(createElement(FirstAndNow, { list }));
  it('stand side by side once the page has changed and both have a picture', () => {
    expect(show([v(3, '/now'), v(2), v(1, '/first')])).toMatch(/src="\/first".*First.*src="\/now".*Now/);
    expect([show([v(1, '/now')]), show([v(2, '/now'), v(1)])]).toEqual(['', '']);
  });
});
