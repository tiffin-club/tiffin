import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { askOf } from '../src/ask/asks.js';
import { fakeClock, html, world } from './look-world.js';

/*
 * A work an agent brings each day (owner 2026-12-27): a run its app starts by itself has none of the talk before it and nobody to ask, so
 * what it needs is handed over as the work goes up, and what the person said to the work comes back with the data it sends.
 */
beforeEach(fakeClock);
afterEach(() => { vi.useRealTimers(); });
type W = ReturnType<typeof world>;
const put = async (w: W, title: string, more: object = {}) => { const { out } = await w.call('publish_page', { subject: title, title, html: html(title), ...more }); await w.rest(); return { id: out.structuredContent!.page as string, says: out.content.map((c) => c.text).join('\n') }; };
const send = async (w: W, id: string, data: unknown) => { const { out } = await w.call('set_page_data', { id, data }); await w.rest(); return out.content.map((c) => c.text).join('\n'); };

describe('a work with data of its own', () => {
  it('comes with the words for a run its agent\'s app starts by itself, that name it and the order', async () => {
    const w = place(), { id, says } = await put(w, 'Morning', { data: { note: 'clear' } });
    expect(says).toMatch(new RegExp(`For tiffin work ${id}\\. 1\\. take_ask .*2\\. get_page_source .*3\\. .*set_page_data: id ${id}.*personal.*Never a new page`));
    expect((await put(w, 'A drawing')).says).not.toContain('For tiffin work');
  });
  it('gives back, with the data sent, what its maker said to it, and nothing said to another', async () => {
    const w = place(), a = (await put(w, 'Morning', { data: { note: 'clear' } })).id, b = (await put(w, 'Evening', { data: { note: 'dark' } })).id;
    expect(await send(w, a, { note: 'rain' })).not.toContain('take_ask');
    await w.timed(() => askOf(w.env, 'g_1', a, 'fewer words, more pictures', null));
    expect(await send(w, a, { note: 'wind' })).toMatch(/ak_[a-z0-9]{12}, on pg_\w+ \("Morning"\): "fewer words, more pictures"/);
    expect(await send(w, b, { note: 'stars' })).not.toContain('fewer words');
  });
});
const place = (): W => world({ phone: 1000, rest: 1000 });
