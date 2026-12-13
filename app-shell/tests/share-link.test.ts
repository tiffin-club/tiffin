import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { linkedOf } from '../web/src/reach.js';

const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');

/* Owner 12-13: a copied link must show its page, to whoever opens it (page.test.ts holds what the server tells). */
describe('a page a link names, that no feed brought', () => {
  it('is the opener\'s own, or someone else\'s to see, or gone', () => {
    expect(linkedOf('pg_a', { look: { tiffin: 'Sea', color: '#123', title: 'Tide' }, own: { tiffin: 'Sea', color: '#123', title: 'Tide' } }))
      .toEqual({ page: { id: 'pg_a', title: 'Tide', tiffin: 'Sea', color: '#123', likes: 0 }, own: true });
    expect(linkedOf('pg_a', { look: { tiffin: 'Sea', color: '#123', title: 'Tide' } }))
      .toEqual({ page: { id: 'pg_a', title: 'Tide', tiffin: 'Sea', color: '#123', likes: 0 }, own: false });
    expect(linkedOf('pg_a', null)).toBeNull();
    expect(linkedOf('pg_a', { error: 'NOT_FOUND' })).toBeNull();
  });
  it('someone else\'s opens in the Lounge, never in the opener\'s Mine; their own in Mine', () => {
    expect(app).toMatch(/if \(found\.own\) \{ lone\.current = found\.page;/);
    expect(app).toMatch(/else \{ guest\.current = found\.page;[^}]*hop\.current = 'lounge'; setTab\('lounge'\)/);
    expect(app).toMatch(/tab === 'lounge' && guest\.current \? withPage\(got, guest\.current\)/);
  });
  it('a person\'s page in the Lounge has no comments (they take store pages only)', () => {
    expect(app).toMatch(/said=\{t === 'lounge' && !pg\.id\.startsWith\('pg_'\)/);
  });
  it('a link to a page that is gone says so, instead of landing on another page without a word', () => {
    expect(app).toMatch(/if \(!found\) \{ sharedLeft\.current = null; notify\(\{ title: 'That page is gone' \}\); return; \}/);
  });
});
