import { describe, expect, it } from 'vitest';
import { forgetPages, publishPage, updatePage } from '../src/page/bundle.js';
import { CHANGES_PER_DAY } from '../src/track/quota.js';
import { html, world } from './look-world.js';

/* Changing a page spends none of the day's new pages; one page has a day's changes of its own (src/track/quota.ts). */
const quiet = (more: Record<string, unknown> = {}) => world({ phone: 0, rest: 0 }, { CSIDE: undefined, PAGES_PER_DAY: undefined, ...more });
type W = ReturnType<typeof world>;
const put = (w: W, n: number) => publishPage(w.env, 'g_1', { subject: 'Banff', title: `Page ${n}`, html: html(`Page ${n}`) }, fetch, 'app:Claude');
const change = (w: W, id: string, n: number) => updatePage(w.env, 'g_1', id, { html: html(`Change ${n}`) }, fetch, 'app:Claude');

describe('the day of a person who changes their work often', () => {
  it('one new page and 50 changes leave the other 39 new pages of the day', async () => {
    const w = quiet(), [first] = await put(w, 0), id = (first as { id: string }).id;
    for (let n = 1; n <= 50; n++) expect((await change(w, id, n))[1]).toBe(200);
    for (let n = 1; n <= 39; n++) expect((await put(w, n))[1]).toBe(200);
    expect(await put(w, 40)).toEqual([{ error: 'PAGE_LIMIT' }, 429]);
    expect((await change(w, id, 51))[1]).toBe(200);
  });

  it('a page is changed so many times a day, by the setting where there is one, and no other page waits for it', async () => {
    expect(CHANGES_PER_DAY).toBe(100);
    const w = quiet({ CHANGES_PER_DAY: '3' }), ids: string[] = [];
    for (const n of [0, 1]) ids.push(((await put(w, n))[0] as { id: string }).id);
    for (let n = 1; n <= 3; n++) expect((await change(w, ids[0]!, n))[1]).toBe(200);
    expect(await change(w, ids[0]!, 4)).toEqual([{ error: 'CHANGE_LIMIT' }, 429]);
    expect((await change(w, ids[1]!, 5))[1]).toBe(200);
    await forgetPages(w.env, 'g_1');
    expect(w.raw.prepare("SELECT COUNT(*) AS n FROM spend WHERE key LIKE 'change:%'").get()).toEqual({ n: 0 });
  });
});
