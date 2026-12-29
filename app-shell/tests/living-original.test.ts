import { describe, expect, it } from 'vitest';
import { copyIdOf, originalOf } from '../src/page/copy.js';
import { floorPage } from './floor.js';
import { twinWorld } from './twin-world.js';
import { pressKeep } from './press-keep.js';

/* Owner 2026-12-24: comments, likes and views are kept on the original; its Lounge copy leads back to it. */
describe('the living original', () => {
  it('a comment, a like and a view under the copy are the original\'s', async () => {
    const w = await twinWorld(), p = await w.page('staging', 'S', 'T'), copy = await copyIdOf(p.id);
    expect((await w.go('staging', `/api/pages/${p.id}/share`, 'POST')).status).toBe(200);
    expect(await originalOf(w.envOf('staging').DB!, copy)).toBe(p.id);
    expect((await w.go('staging', '/api/comment', 'POST', { page: copy, text: 'hi' })).status).toBe(200);
    expect((await w.go('staging', '/api/mark', 'POST', { page: copy, kind: 'like', on: true })).status).toBe(200);
    expect(w.raw.prepare('SELECT page_id FROM comments UNION ALL SELECT page_id FROM marks').all().map((r) => ({ ...r as object }))).toEqual([{ page_id: p.id }, { page_id: p.id }]);
    for (const id of [p.id, copy]) {
      const d = await (await w.go('staging', `/api/pages/${id}/details`)).json() as { comments: number; likes: number; original?: { id: string } };
      expect([d.comments, d.likes, d.original?.id]).toEqual([1, 1, id === copy ? p.id : undefined]);
    }
    expect((await (await w.go('staging', `/api/comments?page=${copy}`)).json() as { count: number }).count).toBe(1);
    expect((await (await w.go('staging', '/api/marks')).json() as { like: string[] }).like.sort()).toEqual([p.id, copy].sort());
    const feed = await (await w.go('staging', '/api/feed?tab=lounge')).json() as { pages: { id: string; comments: number }[] };
    expect(feed.pages.find((x) => x.id === copy)?.comments).toBe(1);
  });
  it('a copy from before the column is matched when first asked for', async () => {
    const w = await twinWorld(), p = await w.page('staging', 'S', 'T'), copy = await copyIdOf(p.id);
    await w.go('staging', `/api/pages/${p.id}/share`, 'POST');
    w.raw.prepare('UPDATE pages SET copy_of = NULL').run();
    expect(await originalOf(w.envOf('staging').DB!, copy)).toBe(p.id);
    expect(w.raw.prepare('SELECT copy_of FROM pages WHERE id = ?').get(copy)).toMatchObject({ copy_of: p.id });
  });
});

describe('remix only where the maker allows it', () => {
  it('is on for a new work until the maker turns it off, by the tool or the app, and Details says which', async () => {
    const w = await twinWorld(), p = await w.page('staging', 'S', 'T');
    const details = async (): Promise<{ allowRemix?: boolean }> => (await w.go('staging', `/api/pages/${p.id}/details`)).json();
    expect((await details()).allowRemix).toBe(true);
    expect((await w.go('staging', `/api/pages/${p.id}/remixable`, 'POST', { on: false })).status).toBe(200);
    expect((await details()).allowRemix).toBe(false);
    // A change to the page lands by itself once it passes (2026-12-28): no keep to wait for.
    await w.tool('staging', 'update_page', { id: p.id, html: floorPage('<p>x</p>'), remix: true, change_description: 'c' });
    expect((await details()).allowRemix).toBe(true);
    expect((await w.go('staging', `/api/pages/${p.id}/remixable`, 'POST', { on: false })).status).toBe(200);
    expect((await details()).allowRemix).toBe(false);
  });
});
