import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DetailsView } from '../web/src/More.js';

/* A page's Details (the upload pivot, D6): its owner sees views, people and the link; anyone else neither. */
describe('Details', () => {
  it('shows the owner views, people and the link; anyone else neither', async () => {
    const base = { saved: 3, likes: 4, comments: 1, files: { n: 5, bytes: 18_432 }, by: { source: 'Claude Code', models: ['claude-x'] } };
    const owner = renderToStaticMarkup(createElement(DetailsView, { d: { ...base, views: 12, people: 9, byLink: 10, byLounge: 2, link: { on: true, key: 'g1.x' } }, onLink: () => undefined, exportFrom: '/api/pages/pg_x/export' }));
    expect(owner).toMatch(/<b>12<\/b><span>Views<\/span>.*<b>9<\/b><span>People<\/span>.*<b>3<\/b><span>Saved<\/span>/);
    expect(owner).toContain('10 by link · 2 from the Lounge');
    expect(owner).toContain('Uploaded by Claude Code · claude-x');
    expect(owner).toContain('5 files · 18 KB');
    expect(owner).toMatch(/Stop link.*New link.*<a class="row tap" href="\/api\/pages\/pg_x\/export" download="">.*Export as sent<\/a>/);
    const other = renderToStaticMarkup(createElement(DetailsView, { d: base }));
    expect(other).not.toMatch(/Views|People|by link|Stop link|New link|Export/);
    expect(other).toMatch(/<b>3<\/b><span>Saved<\/span>/);
  });
});

/* P1-3 (2026-12-21): a page remixed from a template says which, to anyone who opens its Details. */
describe('Details of a remix', () => {
  it('names the template it came from', () => {
    const d = { saved: 0, likes: 0, comments: 0, files: { n: 1, bytes: 900 }, by: null, remixedFrom: { id: 'pg_s', title: 'Tide clock' } };
    expect(renderToStaticMarkup(createElement(DetailsView, { d }))).toContain('<small class="made-by">Remixed from Tide clock</small>');
    expect(renderToStaticMarkup(createElement(DetailsView, { d: { ...d, remixedFrom: undefined } }))).not.toContain('Remixed');
  });
});
