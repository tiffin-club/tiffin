import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { connector } from '../src/connector/routes.js';
import { pages } from '../src/page/bundle.js';
import { mineTiffins } from '../src/page/chapters.js';
import { copyIdOf, shareCopy } from '../src/page/copy.js';
import { COVER_NAME } from '../src/page/covers.js';
import { feed } from '../src/page/feed.js';
import { LINE_WORKS, pilesOf, spunOf, type LineNode, type Pile } from '../src/page/line.js';
import { filesKey, filesOpen } from '../src/page/link.js';
import { allowRemix } from '../src/page/remix.js';
import { trashPage } from '../src/page/trash.js';
import { d1 } from './d1.js';
import { floorPage, stated } from './floor.js';
import { pressKeep } from './press-keep.js';

/*
 * The line of a work (docs/SPIN-OFF-LINE.md): what was made from what, and from which version, read from what tiffin keeps.
 * Its owner reads their own pages whole; anyone else is told only what is in the Lounge, and never that more was left out.
 */
const ORIGIN = 'https://staging.tiffin.club';
const sha = (t: string): string => createHash('sha256').update(t).digest('hex');
const enc = (s: string): Uint8Array => new TextEncoder().encode(s), dec = (b: Uint8Array | undefined): string => new TextDecoder().decode(b);
function bucket() {
  const kept = new Map<string, Uint8Array>(), etag = (k: string): string => createHash('md5').update(kept.get(k)!).digest('hex');
  return {
    put: async (k: string, v: unknown) => { kept.set(k, v instanceof Uint8Array ? new Uint8Array(v) : v instanceof ArrayBuffer ? new Uint8Array(v) : enc(String(v))); return { etag: etag(k) }; },
    get: async (k: string) => { const o = kept.get(k); return o ? { size: o.byteLength, etag: etag(k), httpMetadata: {}, arrayBuffer: async () => o.slice().buffer, text: async () => dec(o), json: async () => JSON.parse(dec(o)), body: new Blob([o]).stream() } : null; },
    head: async (k: string) => (kept.has(k) ? { size: kept.get(k)!.byteLength } : null),
    list: async (o: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(o.prefix)).map((key) => ({ key, size: kept.get(key)!.byteLength, etag: etag(key) })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
  } as unknown as R2Bucket;
}
type Who = 'p1' | 'p2';
/** Two people, each with an AI app and the tiffin app. */
async function world() {
  const { db, raw } = d1(), env = { DB: db, R2: bucket(), APP_ORIGIN: ORIGIN, PAGES_PER_DAY: 'off', VAULT_SECRET: btoa(String.fromCharCode(...new Uint8Array(32).fill(7))) };
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  for (const p of ['p1', 'p2']) {
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, '', 0)").run(p, p + '@x', p === 'p1' ? 'Ada One' : 'Bo Two');
    raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', ?, 'c_1', ?)").run(sha(p.repeat(16)), p, Date.now() + 3_600_000);
    raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(sha(p.repeat(8)), p, Date.now() + 3_600_000);
  }
  const says = async (who: Who, name: string, args: object) => (((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + who.repeat(16), 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) }), env as never)).json()) as { result: { content: { text: string }[]; isError?: boolean; structuredContent?: { page: string; made_from?: string[] } } }).result);
  let n = 0;
  const make = async (who: Who, title: string, more: object = {}): Promise<string> => {
    const r = await says(who, 'publish_page', { subject: title, title, html: floorPage(`<p>${title} ${++n}</p>`), ...stated, ...more }), id = /id: (pg_[a-z0-9]+)/.exec(r.content[0]!.text)?.[1];
    if (!id) throw new Error(r.content[0]!.text);
    raw.prepare('UPDATE pages SET made_at = ? WHERE id = ?').run(n, id);
    return id;
  };
  const change = async (who: Who, id: string, what: string) => { const r = await says(who, 'update_page', { id, html: floorPage(`<p>${what} ${++n}</p>`), change_description: what, ...stated }); if (r.isError) throw new Error(r.content[0]!.text); await pressKeep(env, id); };
  const app = async (who: Who | null, path: string, method = 'GET') => { const r = (await pages(new Request(ORIGIN + '/api/pages/' + path, { method, headers: { ...(who ? { cookie: 'tf_sess=' + who.repeat(8) } : {}), 'x-tiffin': '1' } }), env as never))!; return { status: r.status, body: await r.json() as { at: string | null; nodes: LineNode[]; more: number } & Record<string, unknown> }; };
  /** The line as one row of words a node: what it is, where it stands and what it came from. */
  const line = async (who: Who | null, id: string) => { const { status, body } = await app(who, id + '/line'); return status === 200 ? { at: body.at, more: body.more, nodes: body.nodes.map((x) => [x.handle, x.row, x.col, x.made_from]) } : status; };
  return { raw, env, says, make, change, app, line };
}

describe('the line of a work', () => {
  it('is told with a new page and each change to it, by the ids its original plays under', async () => {
    const w = await world(), a = await w.make('p1', 'Storm'), from = [a, await copyIdOf(a)];
    const put = await w.says('p1', 'publish_page', { subject: 'Shore', title: 'Shore', html: floorPage('<p>shore</p>'), ...stated, made_from: `${a}@1`, private: true });
    const b = put.structuredContent!.page, up = async (id: string) => (await w.says('p1', 'update_page', { id, html: floorPage('<p>wider</p>'), change_description: 'wider', ...stated })).structuredContent;
    expect([put.structuredContent, await up(b)]).toEqual([expect.objectContaining({ made_from: from }), expect.objectContaining({ page: b, made_from: from })]);
    expect(await up(a)).not.toHaveProperty('made_from');
  });

  it('counts what came of a work, by the version it left from, and tells nobody of what they may not see', async () => {
    const w = await world(), a = await w.make('p1', 'Storm'); await w.change('p1', a, 'wider'); await shareCopy(w.env, 'p1', a); await allowRemix(w.env.DB, 'p1', a, true);
    const came = (who: string | null) => spunOf(w.env, a, who);
    expect(await came(null)).toEqual({ spun: 0, at: {} });
    const b = await w.make('p1', 'Shore', { made_from: `${a}@1`, private: true }), c = await w.make('p1', 'Shoal', { made_from: `${a}@2`, private: true });
    expect([await came('p1'), await came('p2'), await came(null)]).toEqual([{ spun: 2, at: { 1: 1, 2: 1 } }, { spun: 0, at: {} }, { spun: 0, at: {} }]);
    await shareCopy(w.env, 'p1', b); expect(await came(null)).toEqual({ spun: 1, at: { 1: 1 } });
    // One made from that in turn left from the same version, and is told of only while the one between them is.
    const d = await w.make('p1', 'Reef', { made_from: `${b}@1`, private: true }); await shareCopy(w.env, 'p1', d);
    expect([await came(null), await came('p1')]).toEqual([{ spun: 2, at: { 1: 2 } }, { spun: 3, at: { 1: 2, 2: 1 } }]);
    await trashPage(w.env as never, 'p1', d, 'person'); expect(await came(null)).toEqual({ spun: 1, at: { 1: 1 } }); expect(c).toBeTruthy();
  });

  it('names the model that made each version, and Details the one of the version that stands', async () => {
    const w = await world(), a = await w.make('p1', 'Storm', { model: 'claude-opus-5-6', thinking: 'high' });
    const up = async (more: object): Promise<void> => { const r = await w.says('p1', 'update_page', { id: a, html: floorPage(`<p>${JSON.stringify(more)}</p>`), change_description: 'again', ...stated, ...more }); expect(r.isError).toBeFalsy(); await pressKeep(w.env, a); };
    await up({ model: 'claude-sonnet-5-6', thinking: 'medium' });
    const read = async (): Promise<unknown> => [(await w.app('p1', a + '/line')).body.nodes.map((n) => [n.version, n.model, n.thinking]), ((await w.app('p1', a + '/details')).body as unknown as { by: { now?: unknown } }).by.now];
    expect(await read()).toEqual([[[1, 'claude-opus-5-6', 'high'], [2, 'claude-sonnet-5-6', 'medium']], { model: 'claude-sonnet-5-6', thinking: 'medium' }]);
  });

  it('is every version of a page and what was made from it, from the version it came from', async () => {
    const w = await world(), a = await w.make('p1', 'Storm');
    await w.change('p1', a, 'thinner'); await w.change('p1', a, 'louder');
    const b = await w.make('p1', 'Shore', { made_from: `${a}@2`, private: true }), c = await w.make('p1', 'Sky', { made_from: a, private: true }), d = await w.make('p1', 'Sand', { made_from: `${b}@1`, private: true });
    const all = { more: 0, nodes: [
      [`${a}@1`, 0, 0, null], [`${a}@2`, 0, 1, null], [`${a}@3`, 0, 2, null],
      // What left last lies nearest, so the way down to the other crosses nothing.
      [`${c}@1`, 1, 3, `${a}@3`], [`${b}@1`, 2, 2, `${a}@2`], [`${d}@1`, 3, 3, `${b}@1`],
    ] };
    // The same line whichever of its pages is asked, standing on the one asked for.
    expect(await w.line('p1', a)).toEqual({ at: `${a}@3`, ...all });
    expect(await w.line('p1', d)).toEqual({ at: `${d}@1`, ...all });
    const { nodes } = (await w.app('p1', a + '/line')).body;
    expect(nodes.map((x) => [x.title, x.version, x.changed, x.current, x.by])).toEqual([['Storm', 1, null, false, 'app:Claude'], ['Storm', 2, 'thinner', false, 'app:Claude'], ['Storm', 3, 'louder', true, 'app:Claude'], ['Sky', 1, null, true, 'app:Claude'], ['Shore', 1, null, true, 'app:Claude'], ['Sand', 1, null, true, 'app:Claude']]);
    // Private pages: nobody else is told that there is anything to ask about.
    expect([await w.line('p2', b), await w.line(null, b), await w.line('p1', 'pg_' + '0'.repeat(20))]).toEqual([404, 404, 404]);
  });

  it('tells anyone else only what is in the Lounge, as it plays now, and never that more was left out', async () => {
    const w = await world(), a = await w.make('p1', 'Storm');
    await w.change('p1', a, 'secret first try');
    await allowRemix(w.env.DB, 'p1', a, true);
    await shareCopy(w.env, 'p1', a);
    const la = await copyIdOf(a), b = await w.make('p2', 'Shore', { made_from: la }), hidden = await w.make('p2', 'Unshown', { made_from: la }), c = await w.make('p2', 'Beyond', { made_from: hidden });
    for (const id of [b, c]) await shareCopy(w.env, 'p2', id);
    const [lb, lc] = await Promise.all([copyIdOf(b), copyIdOf(c)]);
    // Signed out: the Lounge's own ids, no version, no change line, and what came through a page nobody sees stands on its own.
    expect(await w.line(null, la)).toEqual({ at: la, more: 0, nodes: [[la, 0, 0, null], [lb, 1, 1, la]] });
    expect(await w.line(null, lc)).toEqual({ at: lc, more: 0, nodes: [[lc, 0, 0, null]] });
    const said = JSON.stringify([(await w.app(null, la + '/line')).body, (await w.app(null, lc + '/line')).body, (await w.app('p1', a + '/line')).body]);
    expect([said.includes(hidden), said.includes('Unshown'), JSON.stringify((await w.app('p2', la + '/line')).body).includes('secret')]).toEqual([false, false, false]);
    expect((await w.app(null, la + '/line')).body.nodes.map((x) => [x.maker, x.version, x.by, x.open])).toEqual([['Ada', null, undefined, true], ['Bo', null, undefined, true]]);
    // The maker of the original sees theirs whole, and the other's leaving the version it came from; its maker sees all of their own.
    await w.change('p1', a, 'later');
    expect((await w.line('p1', a) as { nodes: unknown[] }).nodes).toEqual([[`${a}@1`, 0, 0, null], [`${a}@2`, 0, 1, null], [`${a}@3`, 0, 2, null], [lb, 1, 2, `${a}@2`]]);
    expect((await w.line('p2', b) as { nodes: unknown[] }).nodes).toEqual([[la, 0, 0, null], [`${hidden}@1`, 1, 1, la], [`${c}@1`, 2, 2, `${hidden}@1`], [`${b}@1`, 3, 1, la]]);
    // Taken out of the Lounge, or thrown away, it is no longer told to anyone but its maker.
    await trashPage(w.env as never, 'p1', a, 'person');
    expect(await w.line(null, la)).toBe(404);
    expect(await w.line(null, lb)).toEqual({ at: lb, more: 0, nodes: [[lb, 0, 0, null]] });
  });

  it('keeps what a page was made from only where the person may make one from it, and says the same of any other', async () => {
    const w = await world(), a = await w.make('p1', 'Storm');
    await w.change('p1', a, 'second');
    await allowRemix(w.env.DB, 'p1', a, false);
    await shareCopy(w.env, 'p1', a);
    const la = await copyIdOf(a), tries = async (made_from: string) => (await w.says('p2', 'publish_page', { subject: 'x', title: 'x', html: floorPage('<p>x</p>'), ...stated, made_from }));
    const none = await tries('pg_none');
    expect(none.isError).toBe(true);
    // In the Lounge and not open, then a private one, then a version that is its maker's alone, then one that never was.
    for (const said of [la, a]) expect(await tries(said)).toEqual(none);
    await allowRemix(w.env.DB, 'p1', a, true);
    for (const said of [`${la}@1`, `${a}@1`, `${la}@9`, 'Storm']) expect(await tries(said)).toEqual(none);
    expect((await w.says('p1', 'publish_page', { subject: 'x', title: 'x', html: floorPage('<p>y</p>'), ...stated, made_from: `${a}@9` })).isError).toBe(true);
    // Open: the original is what is kept, with the version the Lounge plays, by the agent's word and by the app's own copy alike.
    const b = await w.make('p2', 'Mine', { made_from: la }), copied = (await w.app('p2', la + '/remix', 'POST')).body.id as string;
    for (const id of [b, copied]) expect({ ...w.raw.prepare('SELECT remixed_from, remixed_version FROM pages WHERE id = ?').get(id) as object }).toEqual({ remixed_from: a, remixed_version: 2 });
    // It is kept through a change, and goes with the page to the Lounge.
    await w.change('p2', b, 'my own');
    await shareCopy(w.env, 'p2', b);
    expect({ ...w.raw.prepare('SELECT remixed_from, remixed_version FROM pages WHERE id = ?').get(await copyIdOf(b)) as object }).toEqual({ remixed_from: a, remixed_version: 2 });
  });

  it('takes a page that is already up into the line of the one it was made from, as if it had been said as it went up', async () => {
    const w = await world(), a = await w.make('p1', 'Storm');
    await w.change('p1', a, 'thinner');
    const b = await w.make('p1', 'Shore', { private: true }), c = await w.make('p1', 'Sky', { private: true });
    const joins = (id: string, made_from: string, change_description?: string) => w.says('p1', 'update_page', { id, made_from, ...(change_description ? { change_description } : {}) });
    expect((await joins(b, `${a}@1`, 'the shore of it')).content[0]!.text).toContain(`${b} was made from ${a}@1`);
    // Said with no version, it leaves the work as it is now: which one it was is not known.
    await joins(c, a);
    expect(await w.line('p1', b)).toEqual({ at: `${b}@1`, more: 0, nodes: [[`${a}@1`, 0, 0, null], [`${a}@2`, 0, 1, null], [`${c}@1`, 1, 2, `${a}@2`], [`${b}@1`, 2, 1, `${a}@1`]] });
    // What is different is the first step's, and the last word on it stands; nothing of the page itself is changed.
    const told = async (id: string) => (await w.app('p1', b + '/line')).body.nodes.filter((x) => x.page_id === id).map((x) => [x.version, x.changed]);
    expect(await told(b)).toEqual([[1, 'the shore of it']]);
    // The agent is told how it reads, and says it again where it is not what is different.
    const again = (await joins(b, a, 'the shore at noon')).content[0]!.text;
    expect(again).toContain('"the shore at noon"');
    expect(again).toContain('send it again');
    expect(await told(b)).toEqual([[1, 'the shore at noon']]);
    // Said with no word of it, the word it has stays, and the answer asks for none it cannot show.
    expect((await joins(b, a)).content[0]!.text).toContain('"the shore at noon"');
    expect(await told(b)).toEqual([[1, 'the shore at noon']]);
    expect((await joins(c, a)).content[0]!.text).not.toContain('send it again');
    // Taken out again, it stands alone, and so do the two it left.
    expect((await joins(b, 'none')).content[0]!.text).toContain('stands on its own');
    expect(await w.line('p1', b)).toEqual({ at: `${b}@1`, more: 0, nodes: [[`${b}@1`, 0, 0, null]] });
    // With a change of the page it is said as well, once the page has taken the change.
    expect((await w.says('p1', 'update_page', { id: b, made_from: a, html: '', change_description: 'broken', ...stated })).isError).toBe(true);
    expect((await w.line('p1', b) as { nodes: unknown[] }).nodes).toHaveLength(1);
    await w.says('p1', 'update_page', { id: b, made_from: a, html: floorPage('<p>wider</p>'), change_description: 'wider', ...stated });
    expect((await w.line('p1', b) as { nodes: unknown[] }).nodes).toHaveLength(5);
  });

  it('is never led round in a ring, and never away from somebody else\'s original', async () => {
    const w = await world(), a = await w.make('p1', 'Storm'), b = await w.make('p1', 'Shore', { made_from: a }), c = await w.make('p1', 'Sky', { made_from: b }), theirs = await w.make('p2', 'Theirs');
    const joins = (who: Who, id: string, made_from: string) => w.says(who, 'update_page', { id, made_from }), of = (id: string) => (w.raw.prepare('SELECT remixed_from AS f FROM pages WHERE id = ?').get(id) as { f: string | null }).f;
    for (const from of [a, b, c]) expect((await joins('p1', a, from)).isError).toBe(true);
    expect(of(a)).toBe(null);
    // Not theirs to say, or not open to them: the same answer as of a page that is not there.
    expect(await joins('p2', a, theirs)).toEqual(await joins('p2', 'pg_none', theirs));
    expect(await joins('p2', theirs, a)).toEqual(await joins('p2', theirs, 'pg_none'));
    // Made from somebody else's: that one stays its original, in the Lounge's copy of it too.
    await allowRemix(w.env.DB, 'p1', a, true); await shareCopy(w.env, 'p1', a); await shareCopy(w.env, 'p2', theirs);
    const la = await copyIdOf(a), own = await w.make('p2', 'Own'), at = await copyIdOf(theirs);
    expect((await joins('p2', theirs, la)).isError).toBeFalsy();
    expect([of(theirs), of(at)]).toEqual([a, a]);
    for (const from of [own, 'none']) expect((await joins('p2', theirs, from)).isError).toBe(true);
    expect([of(theirs), of(at)]).toEqual([a, a]);
  });

  it('is offered as a new page goes up beside others of its tiffin, and only then', async () => {
    const w = await world(), a = await w.make('p1', 'Storm'), up = async (title: string, more: object = {}) => (await w.says('p1', 'publish_page', { subject: 'Storm', title, html: floorPage(`<p>${title}</p>`), ...stated, ...more })).content[0]!.text;
    const second = await up('Storm, remade');
    expect(second).toContain(`"Storm" (${a})`);
    expect(second).toMatch(/update_page with id pg_[a-z0-9]+ and made_from/);
    expect(await up('Storm, again', { made_from: a })).not.toContain('update_page with id');
    expect((await w.says('p1', 'publish_page', { subject: 'Alone', title: 'Alone', html: floorPage('<p>alone</p>'), ...stated })).content[0]!.text).not.toContain('made_from');
  });

  it('is one work in Mine: a tiffin that is all one line shows its latest on the others, and counts as one', async () => {
    const w = await world(), a = await w.make('p1', 'Storm', { private: true }), tr = (w.raw.prepare('SELECT track_id AS t FROM pages WHERE id = ?').get(a) as { t: string }).t;
    const into = { tiffin: tr, subject: undefined, private: true }, mine = async (who: Who = 'p1') => new Map((await mineTiffins(w.env.DB, who)).map((c) => [c.tr, c]));
    // One page with nothing changed has no line; its first change gives it one, and nothing lies under it.
    expect((await mine()).get(tr)).not.toHaveProperty('lined');
    await w.change('p1', a, 'thinner');
    expect((await mine()).get(tr)).toMatchObject({ id: a, count: 1, lined: true });
    expect((await mine()).get(tr)).not.toHaveProperty('pile');
    // A second one, said to be made from nothing: a tiffin of two works, laid out as it was.
    const b = await w.make('p1', 'Shore', into);
    expect((await mine()).get(tr)).toMatchObject({ count: 2 });
    expect((await mine()).get(tr)).not.toHaveProperty('lined');
    // Said to be made from the first through a take of it, which Mine lists nowhere: all of them are one line, and it is on the pile.
    const t = await w.make('p1', 'Take', { subject: undefined, take_of: a });
    await w.says('p1', 'update_page', { id: t, made_from: a }); await w.says('p1', 'update_page', { id: b, made_from: t });
    const c = (await mine()).get(tr)!;
    expect(c).toMatchObject({ id: b, title: 'Shore', count: 1, at: 1, lined: true, pile: { n: 2, root: a } });
    expect([c.faces.map((f) => f.id), c.line.map((f) => f.id), c.pile!.of]).toEqual([[b], [a, b], [{ color: '#121110' }, { color: '#121110' }]]);
    // The pile holds what the line does: every other work of it, whichever of them is asked.
    expect(new Set((await w.app('p1', b + '/line')).body.nodes.map((x) => x.page_id)).size).toBe(c.pile!.n + 1);
    // Seen on an earlier one, it goes on showing the latest.
    w.raw.prepare('INSERT INTO page_seen (page_id, person_id, items, at) VALUES (?, ?, ?, ?)').run(a, 'p1', '[]', Date.now());
    expect((await mine()).get(tr)).toMatchObject({ id: b, seen: 0, count: 1 });
    // A work that is none of the line, and it is a tiffin of several again.
    await w.make('p1', 'Other', into);
    expect((await mine()).get(tr)).toMatchObject({ count: 3 });
    expect((await mine()).get(tr)).not.toHaveProperty('lined');
  });

  it('stands under a work of theirs in Mine with what others made from it, told only what the line tells', async () => {
    const w = await world(), a = await w.make('p1', 'Storm');
    await allowRemix(w.env.DB, 'p1', a, true); await shareCopy(w.env, 'p1', a);
    const la = await copyIdOf(a), b = await w.make('p2', 'Shore', { made_from: la }), mine = async (who: Who) => (await mineTiffins(w.env.DB, who))[0]!;
    // Not in the Lounge, it is told to its maker alone.
    expect([(await mine('p1')).pile, (await mine('p2')).pile]).toEqual([undefined, { n: 1, root: la, by: [{ name: expect.any(String) }], of: [{ color: '#121110' }] }]);
    await shareCopy(w.env, 'p2', b);
    expect((await mine('p1')).pile).toEqual({ n: 1, by: [{ name: expect.any(String) }], of: [{ color: '#121110' }] });
  });

  it('holds the place of a version kept no longer, stands on the page where no version is known, and counts what is too many to show', async () => {
    const w = await world(), a = await w.make('p1', 'Storm');
    await w.change('p1', a, 'second'); await w.change('p1', a, 'third');
    const b = await w.make('p1', 'Shore', { made_from: `${a}@2`, private: true }), old = await w.make('p1', 'Old', { made_from: a, private: true });
    w.raw.prepare('DELETE FROM page_versions WHERE page_id = ? AND version = 2').run(a);
    w.raw.prepare('UPDATE pages SET remixed_version = NULL WHERE id = ?').run(old);
    expect(await w.line('p1', a)).toEqual({ at: `${a}@3`, more: 0, nodes: [[`${a}@1`, 0, 0, null], [`${a}@2`, 0, 1, null], [`${a}@3`, 0, 2, null], [`${old}@1`, 1, 3, `${a}@3`], [`${b}@1`, 2, 2, `${a}@2`]] });
    const kept = (await w.app('p1', a + '/line')).body.nodes[1]!;
    expect([kept.gone, kept.open, kept.at, kept.changed, kept.current]).toEqual([true, undefined, null, null, false]);
    const row = w.raw.prepare('SELECT * FROM pages WHERE id = ?').get(b) as Record<string, unknown>;
    for (let i = 0; i < LINE_WORKS; i++) { const r = { ...row, id: 'pg_more' + i, made_at: 100 + i }; w.raw.prepare(`INSERT INTO pages (${Object.keys(r).join(',')}) VALUES (${Object.keys(r).map(() => '?').join(',')})`).run(...Object.values(r) as never[]); }
    const many = (await w.app('p1', b + '/line')).body;
    // The one asked for is never what is left out.
    expect([many.at, new Set(many.nodes.map((x) => x.page_id)).size, many.more]).toEqual([`${b}@1`, LINE_WORKS + 1, 2]);
  });

  it('has no step for a copy nothing was changed in, until something is, or something is made from it', async () => {
    const w = await world(), a = await w.make('p1', 'Storm');
    await allowRemix(w.env.DB, 'p1', a, true); await shareCopy(w.env, 'p1', a);
    const la = await copyIdOf(a), copy = async (): Promise<string> => ((await w.app('p2', la + '/remix', 'POST')).body as unknown as { id: string }).id, b = await copy(), aged = (id: string, at: number) => w.raw.prepare('UPDATE pages SET made_at = ? WHERE id = ?').run(at, id);
    aged(b, 1);
    expect(await w.line('p2', b)).toEqual({ at: null, nodes: [], more: 0 });
    expect((await w.line('p2', la) as { nodes: unknown[] }).nodes).toEqual([[la, 0, 0, null]]);
    await w.change('p2', b, 'louder');
    expect((await w.line('p2', b) as { nodes: unknown[] }).nodes).toEqual([[la, 0, 0, null], [`${b}@1`, 1, 1, la], [`${b}@2`, 1, 2, null]]);
    const c = await copy(); aged(c, 2);
    const d = await w.make('p2', 'Shore', { made_from: `${c}@1`, private: true });
    expect((await w.line('p2', d) as { nodes: unknown[] }).nodes).toEqual([[la, 0, 0, null], [`${c}@1`, 1, 1, la], [`${d}@1`, 2, 2, `${c}@1`], [`${b}@1`, 3, 1, la], [`${b}@2`, 3, 2, null]]);
  });

  it('goes with a page into the chat, its pictures by addresses that open one picture each, and only while the link they were given under is the page\'s', async () => {
    const w = await world(), get = (path: string) => connector(new Request(new URL(path, ORIGIN)), w.env as never);
    const chat = async (who: Who, page: string) => (await w.says(who, 'open_page', { page })).structuredContent as { line?: { at: string; nodes: LineNode[] } } | undefined;
    const pictured = async (id: string, what: string): Promise<void> => { await w.env.R2.put(`pages/${id}/assets/${COVER_NAME}`, what); w.raw.prepare('UPDATE pages SET cover = ? WHERE id = ?').run(COVER_NAME, id); };
    const a = await w.make('p1', 'Storm');
    await pictured(a, 'thin');
    // One step is no line.
    expect(await chat('p1', a)).not.toHaveProperty('line');
    await w.change('p1', a, 'louder'); await pictured(a, 'loud');
    const { line } = (await chat('p1', a))!, [one, two] = line!.nodes.map((n) => n.picture!);
    expect([line!.at, line!.nodes.map((n) => n.handle)]).toEqual([`${a}@2`, [`${a}@1`, `${a}@2`]]);
    const seen = async (url: string) => { const r = (await get(url))!; return [r.status, r.status === 200 ? await r.text() : null]; };
    expect([await seen(one!), await seen(two!)]).toEqual([[200, 'thin'], [200, 'loud']]);
    const r = (await get(one!))!;
    expect([r.headers.get('cross-origin-resource-policy'), r.headers.get('content-security-policy')]).toEqual(['cross-origin', "sandbox; default-src 'none'; style-src 'unsafe-inline'"]);
    // A key opens its own picture: not another version's, and the key the page's files go by, which a shared link's page holds, opens none.
    const key = one!.split('/').pop()!, gen = (w.raw.prepare('SELECT link_gen FROM pages WHERE id = ?').get(a) as { link_gen: number }).link_gen, files = (await filesKey(w.env, a, gen))!;
    expect([await seen(two!.replace(/[^/]+$/, key)), await seen(one!.replace(key, files))]).toEqual([[404, null], [404, null]]);
    expect(await filesOpen(w.env, { id: a, link_gen: gen }, key)).toBe(false);
    // Someone else's connection is given nothing of it.
    expect(await chat('p2', a)).toBeUndefined();
    w.raw.prepare('UPDATE pages SET link_gen = -link_gen - 1 WHERE id = ?').run(a);
    expect(await seen(one!)).toEqual([404, null]);
  });
  it('goes with a Lounge work to anyone, and tells only what anyone may see', async () => {
    const w = await world(), a = await w.make('p1', 'Storm'), up = async (who: Who, id: string): Promise<string> => { await shareCopy(w.env, who, id); return copyIdOf(id); };
    await w.change('p1', a, 'louder'); await allowRemix(w.env.DB, 'p1', a, true);
    const lounge = await up('p1', a), play = async () => (await (await connector(new Request(`${ORIGIN}/mcp/play/${lounge}`), w.env as never))!.json()) as { page: string; line?: { at: string; nodes: LineNode[] } };
    // Its maker's versions, and a spin-off still private, are not told.
    const b = await w.make('p2', 'Shore', { made_from: lounge, private: true });
    expect(await play()).not.toHaveProperty('line');
    const other = await up('p2', b);
    expect((await play()).line!.nodes.map((n) => [n.handle, n.version, n.made_from])).toEqual([[lounge, null, null], [other, null, lounge]]);
  });

  it('stands under each of its works in the Lounge, by what anyone may see, and says nothing of what is left out', async () => {
    const w = await world(), up = async (who: Who, id: string): Promise<string> => { await shareCopy(w.env, who, id); return copyIdOf(id); };
    const lounge = async (who: Who | null = null) => { const r = (await feed(new Request(`${ORIGIN}/api/feed?tab=lounge`, { headers: who ? { cookie: 'tf_sess=' + who.repeat(8) } : {} }), w.env as never))!; return new Map((await r.json() as { pages: { id: string; pile?: Pile }[] }).pages.map((p) => [p.id, p.pile])); };
    const a = await w.make('p1', 'Storm'), alone = await up('p1', await w.make('p1', 'Alone')), la = await up('p1', a);
    await allowRemix(w.env.DB, 'p1', a, true);
    const b = await w.make('p2', 'Shore', { made_from: la, private: true }), c = await w.make('p2', 'Sand', { made_from: b, private: true });
    // One is not a line, and a spin-off still private is told to nobody, its maker among them: this is the Lounge.
    expect([...(await lounge('p2')).values()]).toEqual([undefined, undefined]);
    // Made from it through a work that is not there: joined to nothing.
    const lc = await up('p2', c);
    expect([...(await lounge()).values()].filter(Boolean)).toEqual([]);
    const lb = await up('p2', b); w.raw.prepare("UPDATE pages SET cover = 'front.webp', color = '#102030' WHERE id = ?").run(lb);
    const on = await lounge();
    expect([on.get(la), on.get(lb)?.root, on.get(lb)?.n, on.get(lc)?.root, on.get(alone)]).toEqual([{ n: 2, of: [{ color: expect.any(String) }, { color: expect.any(String), cover: `/play/${lb}/assets/front.webp` }] }, la, 2, la, undefined]);
    // The chat's row stands them the same way, at tiffin's own address.
    const found = (await w.says('p1', 'find_in_lounge', {})).structuredContent as unknown as { works: { page: string; line_of?: { n: number; pile: string[] } }[] };
    expect(found.works.find((x) => x.page === la)?.line_of).toEqual({ n: 2, pile: [expect.stringMatching(/^#/), `${ORIGIN}/play/${lb}/assets/front.webp`] });
    expect(found.works.find((x) => x.page === alone)).not.toHaveProperty('line_of');
    // Taken back, it stands under nothing, and nothing says that it did.
    await trashPage(w.env as never, 'p2', b, 'person');
    expect([(await lounge()).get(la), (await lounge()).get(lc)]).toEqual([undefined, undefined]);
  });

  it('has a copy nothing was changed in under no work of the Lounge', async () => {
    const w = await world(), a = await w.make('p1', 'Storm');
    await allowRemix(w.env.DB, 'p1', a, true); await shareCopy(w.env, 'p1', a);
    const la = await copyIdOf(a), b = ((await w.app('p2', la + '/remix', 'POST')).body as unknown as { id: string }).id;
    await shareCopy(w.env, 'p2', b);
    const ids = [la, await copyIdOf(b)];
    expect((await pilesOf(w.env.DB, '', ids)).size).toBe(0);
    await w.change('p2', b, 'louder');
    expect([...(await pilesOf(w.env.DB, '', ids)).keys()]).toEqual(expect.arrayContaining(ids));
  });
});
