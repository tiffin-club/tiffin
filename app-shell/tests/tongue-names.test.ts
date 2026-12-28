import { describe, expect, it } from 'vitest';
import { SESS } from '../src/account/auth.js';
import { pages } from '../src/page/bundle.js';
import { feed } from '../src/page/feed.js';
import { linkKey } from '../src/page/link.js';
import { found } from '../web/src/find.js';
import { CALLS_A_DAY } from '../src/tongue/keep.js';
import { ENGINE } from '../src/tongue/translate.js';
import { linkedOf } from '../web/src/reach.js';
import { world, put } from './tongue-world.js';

/** A work's name and its one line where the app lists it, in the tongue of who asks; its own name goes beside it. */
const ORIGIN = 'https://staging.tiffin.club', MAKER = 'm'.repeat(32);
type Listed = { id: string; title: string; written?: string; subtitle?: string };
async function open() {
  const w = world({ VAULT_SECRET: btoa('x'.repeat(32)) } as never), env = { ...w.env, APP_ORIGIN: ORIGIN } as never;
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(MAKER)))].map((b) => b.toString(16).padStart(2, '0')).join('');
  w.raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(hash, 'p1', Date.now() + 1e9);
  const ask = (path: string, maker: boolean) => new Request(ORIGIN + path, maker ? { headers: { cookie: `${SESS}=${MAKER}` } } : {});
  return { ...w,
    listed: async (q: string, maker = false) => ((await (await feed(ask('/api/feed?tab=' + q, maker), env))!.json()) as { pages: Listed[] }).pages.map(({ id, title, written, subtitle }) => ({ id, title, ...(written ? { written } : {}), ...(subtitle ? { subtitle } : {}) })),
    lone: async (path: string, maker = false) => (await (await pages(ask('/api/pages/' + path, maker), env))!.json()) as { look: Listed; own?: Listed },
    line: (id: string, s: string) => w.raw.prepare('UPDATE pages SET subtitle = ? WHERE id = ?').run(s, id) };
}
const ID = 'pg_aaaaaaaaaaaa';

describe('a work\'s name', () => {
  it('is in the tongue of who asks for the Lounge, with its line, and its own beside it', async () => {
    const w = await open(); w.page(ID, { lounge: true }); w.line(ID, '물질하는 하루'); await w.make(ID, 'ja');
    expect(await w.listed('lounge&hl=ja-JP')).toEqual([{ id: ID, title: put('Ja', '해녀의 한 숨'), written: '해녀의 한 숨', subtitle: put('Ja', '물질하는 하루') }]);
    for (const q of ['lounge', 'lounge&hl=ko', 'lounge&hl=pt', 'lounge&hl=%22']) expect(await w.listed(q), q).toEqual([{ id: ID, title: '해녀의 한 숨', subtitle: '물질하는 하루' }]);
  });
  it('is its own until it is made, and again once the work has changed', async () => {
    const w = await open(); w.page(ID, { lounge: true });
    expect(await w.listed('lounge&hl=ja')).toEqual([{ id: ID, title: '해녀의 한 숨' }]);
    await w.make(ID, 'ja'); w.version(ID, 2);
    expect(await w.listed('lounge&hl=ja')).toEqual([{ id: ID, title: '해녀의 한 숨' }]);
  });
  it('stands as it was made while a new engine makes it again', async () => {
    const w = await open(); w.page(ID, { lounge: true }); await w.make(ID, 'ja');
    w.raw.prepare("UPDATE page_words SET engine = 'before'").run();
    for (const [k, v] of w.kept) if (k.startsWith('tongues/')) w.kept.set(k, v.replace(`"engine":"${ENGINE}"`, '"engine":"before"'));
    w.raw.prepare("INSERT INTO spend (key, day, n) VALUES ('words', '2026-12-27', ?) ON CONFLICT(key, day) DO UPDATE SET n = excluded.n").run(CALLS_A_DAY);
    expect(await w.make(ID, 'ja')).toBe('later');
    expect([w.row(ID)!.engine, w.row(ID)!.state]).toEqual([ENGINE, 'waiting']);
    expect(await w.listed('lounge&hl=ja')).toEqual([{ id: ID, title: put('Ja', '해녀의 한 숨'), written: '해녀의 한 숨' }]);
  });
  it('is as its maker gave it in Mine', async () => {
    const w = await open(); w.page(ID, { lounge: true }); await w.make(ID, 'ja');
    expect((await w.listed('mine&hl=ja', true)).map((p) => [p.title, p.written])).toEqual([['해녀의 한 숨', undefined]]);
  });
  it('is told in their tongue to whoever opens it by its link, and as it is to its maker', async () => {
    const w = await open(); w.page(ID); await w.make(ID, 'ja'); const k = await linkKey(w.env as never, ID, 1);
    const seen = await w.lone(`${ID}?k=${k}&hl=ja`), own = await w.lone(`${ID}?hl=ja`, true);
    expect([seen.look.title, seen.look.written, seen.own]).toEqual([put('Ja', '해녀의 한 숨'), '해녀의 한 숨', undefined]);
    expect([own.look.title, own.own!.title, own.look.written]).toEqual(['해녀의 한 숨', '해녀의 한 숨', undefined]);
    expect(linkedOf(ID, { look: { ...seen.look, tiffin: 't', color: '#000' } })!.page).toMatchObject({ title: put('Ja', '해녀의 한 숨'), written: '해녀의 한 숨' });
  });
  it('is found by either', () => {
    const works = [{ id: 'a', title: '海女のひと息', written: '해녀의 한 숨', tiffin: 't' }, { id: 'b', title: 'Low tide', tiffin: 't' }];
    expect([found(works, '해녀'), found(works, '海女'), found(works, 'tide')].map((l) => l.map((p) => p.id))).toEqual([['a'], ['a'], ['b']]);
  });
});
