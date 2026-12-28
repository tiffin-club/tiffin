import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SHELL_CSP } from '../src/shell.js';
import { pagesOf } from '../src/page/bundle.js';
import { BRIDGE_CLIENT } from '../src/play/bridge.gen.js';
import { AUDIO } from '../web/src/listened.js';
import { JPEG, seoulAt, world } from './squirrel-world.js';

/*
 * Owner 2026-12-20, Phase 4 M2: the journal is one private page in Mine (Open Decision 5), tiffin's own, with no link;
 * the person adds to today from it, sorts, writes and approves on its back, and listens on its front through the app.
 */
const b64 = (b: Uint8Array): string => btoa(String.fromCharCode(...b));
const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');

describe('the journal page', () => {
  it('is made once, in Mine, private, with no link, and draws the newest issue', async () => {
    const w = await world();
    const a = (await (await w.go('/api/squirrel/journal', 'POST', {})).json()) as { page: string; tiffin: string };
    expect(a.page).toMatch(/^pg_[a-z0-9]{16}$/);
    expect((await (await w.go('/api/squirrel/journal', 'POST', {})).json())).toEqual(a);
    expect(w.raw.prepare('SELECT origin, link_gen, lounge_at, title FROM pages WHERE id = ?').get(a.page)).toEqual({ origin: 'journal', link_gen: -1, lounge_at: null, title: 'Journal' });
    expect([...w.bucket.kept.keys()].sort()).toEqual([`pages/${a.page}/data.json`, `pages/${a.page}/index.html`]);
    for (const what of ['lounge', 'share', 'link']) {
      const r = await w.go(`/api/pages/${a.page}/${what}`, 'POST', {});
      expect([what, r.status, await r.json()]).toEqual([what, 409, { error: 'SQUIRREL_PRIVATE' }]);
    }
    expect((await w.go(`/api/pages/${a.page}/link`, 'POST', { stop: true })).status).toBe(200);
    // Mine marks it, so the rail and the menu offer no Lounge or Share for it.
    const mine = (await pagesOf(w.db, w.person, '')) as { id: string; journal?: true }[];
    expect(mine.find((x) => x.id === a.page)).toMatchObject({ journal: true });
    // Each of Mine's pages carries its tiffin's id, so Focus offers its chapters (after captures 12-21: a page of one's own opened by its link had none).
    expect((mine.find((x) => x.id === a.page) as { tr?: string } | undefined)?.tr).toMatch(/^tr_/);
    // The first line on an empty journal carries no revision: there is no issue yet.
    const first = await w.go(`/api/pages/${a.page}/command`, 'POST', { op: 'item.add', body: { op: 'item.add', kind: 'note', text: 'First line.', cid: 'f1' } });
    expect(await first.json()).toMatchObject({ ok: true, issue: { number: 1, items: [{ number: 1, kind: 'note' }] } });
    expect(read('../web/src/App.tsx')).toContain('publish={own && !page.journal ?');
  });
  it('takes a line and a photo for today, numbers them, and puts no journal file among the page\'s assets', async () => {
    const w = await world();
    const { page } = (await (await w.go('/api/squirrel/journal', 'POST', {})).json()) as { page: string };
    const add = (body: Record<string, unknown>) => w.go(`/api/pages/${page}/command`, 'POST', { op: 'item.add', body: { op: 'item.add', ...body } });
    const note = await add({ kind: 'note', text: 'A walk by the river.', cid: 'n1', capturedAt: seoulAt(9, 0) });
    expect(note.status).toBe(200);
    const thumb = new Uint8Array(900); thumb.set([0xff, 0xd8, 0xff, 0xe0]);
    const pic = await add({ kind: 'photo', photo: { base64: b64(JPEG), type: 'image/jpeg' }, thumb: { base64: b64(thumb) }, cid: 'p1', capturedAt: seoulAt(20, 41) });
    const got = (await pic.json()) as { ok: boolean; rev: number; issue: { items: { number: number; kind: string; thumb: string | null }[]; state: string } };
    expect(got.ok).toBe(true);
    expect(got.issue.items.map((i) => [i.number, i.kind])).toEqual([[1, 'note'], [2, 'photo']]);
    expect(got.issue.items[1]!.thumb).toMatch(/^data:image\/jpeg;base64,\/9j\//);
    expect(got.issue.state).toBe('drafted');
    expect([...w.bucket.kept.keys()].filter((k) => k.startsWith(`pages/${page}/assets/`))).toEqual([]);
    const data = JSON.parse(new TextDecoder().decode(w.bucket.kept.get(`pages/${page}/data.json`)!.data)) as { items: unknown[]; number: number };
    expect(data.items).toHaveLength(2);
    // The page's commands go to its newest issue; a command on someone else's page is refused.
    const items = got.issue.items as unknown as { itemId: string }[];
    const sorted = await w.go(`/api/pages/${page}/command`, 'POST', { op: 'triage.set', body: { op: 'triage.set', cid: 't1', rev: got.rev, itemId: items[0]!.itemId, category: 'A' } });
    expect(await sorted.json()).toMatchObject({ ok: true, rev: got.rev + 1 });
    const other = await world();
    expect((await other.go(`/api/pages/${page}/command`, 'POST', { op: 'item.add', body: { op: 'item.add', kind: 'note', text: 'x' } })).status).toBe(403);
  });
});

describe('the app around it', () => {
  it('lets the page command and ask for its voice, plays only the journal\'s own audio route, and allows media from itself', () => {
    expect(read('../src/play/bridge.client.js')).toContain('command: function(op, body) { return ask("command"');
    expect(BRIDGE_CLIENT).toMatch(/command:function\(t,e\)\{return [\w$]+\("command"/);
    expect(BRIDGE_CLIENT).toContain('tiffin:"listen"');
    expect(read('../web/src/Pages.tsx')).toMatch(/command: 'POST'/);
    expect(AUDIO.test('/api/issues/sqi_abcdefghijklmnop/audio?v=0123456789abcdef')).toBe(true);
    for (const bad of ['https://example.com/a.mp3', '/api/issues/sqi_abcdefghijklmnop/audio', '/play/pg_x/assets/a.mp3', 'blob:x']) expect(AUDIO.test(bad)).toBe(false);
    expect(SHELL_CSP).toContain("media-src 'self' blob:;");
  });
});
