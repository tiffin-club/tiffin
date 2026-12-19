import { describe, expect, it, vi } from 'vitest';
import { builtWhole, shower, type Making } from '../src/page/make.js';
import type { Rail } from '../src/model/ask.js';
import { d1 } from './d1.js';
import { floorPage } from './floor.js';

/*
 * A page the look finds keepable is shown at once, whichever hand wrote it (staging 2026-12-12: three makes in a row
 * on the one-call hand told `page.shown` never, so the card linked a page and the stage stayed where it was).
 */
function world(play: Making['play']) {
  const shared = d1();
  shared.raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
  shared.raw.prepare("INSERT INTO runs (id, person_id, kind, lock, asked, rules, state, started_at) VALUES ('run_1', 'p1', 'make', 'make:p1', '{}', 'x', 'making', 0)").run();
  shared.raw.exec('PRAGMA foreign_keys = OFF'); // the page is a stand-in: only the run's pointer to it is under test
  const rail: Rail = { chat: async () => ({ text: floorPage('<script>window.tiffinTime=function(t,d){}</script>'), model: 'm', tokens: { in: 1, out: 1 }, read: ['https://news.example/a'] }) };
  const published: string[] = [], reads: (readonly string[])[] = [];
  const m: Making = {
    c: { env: { DB: shared.db } as never, run: { id: 'run_1', person_id: 'p1', started_at: 0 } as never, rails: { house: rail }, tell: () => undefined },
    a: {} as never, material: [], deciding: { user: [{ name: 'brief', text: 'x' }] }, shots: [], lookFiles: [],
    outgoing: (h) => ({ html: h, files: [] }),
    publish: async (h, read) => { published.push(h); reads.push(read); return { page: 'pg_one' }; },
    play,
    show: (read) => shower(m, read),
    st: { shown: null },
  };
  return { m, raw: shared.raw, published, reads };
}

describe('the one-call hand shows its first page', () => {
  it('opens the page the look found keepable, tells it on the run, and ends on that page', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const w = world(async (html, _fix, more) => { await more?.show?.(html); return { html, rounds: 0, looked: true }; });
    const out = await builtWhole(w.m);
    expect(out).toMatchObject({ page: 'pg_one' });
    expect(w.published).toHaveLength(1);
    // The pages the search read go with it: the links on the back face keep their sites.
    expect(w.reads).toEqual([['https://news.example/a']]);
    expect(w.raw.prepare("SELECT page_id FROM runs WHERE id = 'run_1'").get()).toEqual({ page_id: 'pg_one' });
    expect(log.mock.calls.map((c) => String(c[0])).some((l) => l.includes('"event":"page.shown"') && l.includes('pg_one'))).toBe(true);
    log.mockRestore();
  });

  it('shows once, and a page that was never found keepable is not shown', async () => {
    const twice = world(async (html, _fix, more) => { await more?.show?.(html); await more?.show?.(html); return { html, rounds: 1, looked: true }; });
    await builtWhole(twice.m);
    expect(twice.published).toHaveLength(1);
    const blind = world(async (html) => ({ html, rounds: 0, looked: false }));
    const out = await builtWhole(blind.m);
    expect('text' in out).toBe(true);
    expect(blind.published).toHaveLength(0);
  });
});
