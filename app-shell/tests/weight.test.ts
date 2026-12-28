import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loungePages } from '../src/page/bundle.js';
import { weighDue } from '../src/page/weight.js';
import { fakeClock, html, world } from './look-world.js';

/** What a page weighs is kept beside it and told by the Lounge's list, so the app fetches a heavy one only on screen (web/src/inplace.ts). */
beforeEach(fakeClock);
afterEach(() => { vi.useRealTimers(); });

const file = (n: number) => ({ name: 'a.bin.json', base64: Buffer.from(JSON.stringify('x'.repeat(n))).toString('base64') });
const made = async () => {
  const w = world({ phone: 0, rest: 0 }, { CSIDE: undefined });
  const id = ((await w.put({ html: html(), assets: [file(20_000)] })).out[0] as { id: string }).id;
  const kept = (): { bytes: number | null; bytes_at: number | null } => w.raw.prepare('SELECT bytes, bytes_at FROM pages WHERE id = ?').get(id) as never;
  return { w, id, kept };
};

describe('what a page weighs', () => {
  it('is read as it goes up and told by the Lounge', async () => {
    const { w, id, kept } = await made();
    expect(kept().bytes).toBeGreaterThan(20_000);
    w.raw.prepare('UPDATE pages SET lounge_at = 1 WHERE id = ?').run(id);
    expect((await loungePages(w.db)).map((p) => p.bytes)).toEqual([kept().bytes]);
  });
  it('is read on the clock for a page from before, or one changed since, and once', async () => {
    const { w, id, kept } = await made(), env = w.env as never, was = kept().bytes;
    w.raw.prepare('UPDATE pages SET bytes = NULL, bytes_at = NULL WHERE id = ?').run(id);
    expect([await weighDue(env), kept().bytes, await weighDue(env)]).toEqual([1, was, 0]);
    w.raw.prepare('UPDATE pages SET updated_at = bytes_at + 1 WHERE id = ?').run(id);
    expect(await weighDue(env, 50, Date.now() + 10)).toBe(1);
  });
});
