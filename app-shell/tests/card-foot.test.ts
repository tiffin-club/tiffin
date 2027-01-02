import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { Foot } from '../src/connector/foot.js';
import { FOOT_CSS } from '../src/connector/view.js';
import { mcp } from '../src/connector/mcp.js';
import { rowOf } from '../src/page/bundle.js';
import { askCheck } from '../src/page/checks.js';
import { pressed, pressKey } from '../src/page/link.js';
import { shareCopy } from '../src/page/copy.js';
import { d1 } from './d1.js';
import { floorPage } from './floor.js';

/*
 * The foot of a page on tiffin's card in a chat (src/connector/foot.ts): the AIs its maker has connected, what waits for their word,
 * the page as it was; and what they press there, which an AI cannot say for them.
 */
const ORIGIN = 'https://staging.tiffin.club', hex = (t: string): string => createHash('sha256').update(t).digest('hex');
function bucket() {
  const kept = new Map<string, Uint8Array>(), enc = (s: string): Uint8Array => new TextEncoder().encode(s), etag = (k: string): string => createHash('md5').update(kept.get(k)!).digest('hex');
  return {
    put: async (k: string, v: unknown) => { kept.set(k, v instanceof Uint8Array ? new Uint8Array(v) : v instanceof ArrayBuffer ? new Uint8Array(v) : enc(String(v))); return { etag: etag(k) }; },
    get: async (k: string) => { const o = kept.get(k), t = (): string => new TextDecoder().decode(o); return o ? { size: o.byteLength, etag: etag(k), httpMetadata: {}, arrayBuffer: async () => o.slice().buffer, text: async () => t(), json: async () => JSON.parse(t()), body: new Blob([o.slice()]).stream() } : null; },
    head: async (k: string) => (kept.has(k) ? { size: kept.get(k)!.byteLength } : null),
    list: async (o: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(o.prefix)).map((key) => ({ key, size: kept.get(key)!.byteLength, etag: etag(key) })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
  } as unknown as R2Bucket;
}
type Out = { content: { text: string }[]; isError?: boolean; structuredContent?: { foot?: Foot; html?: string; title?: string; same?: string; stamp?: string; error?: string; kept?: boolean }; _meta?: Record<string, string> };
async function world(vault = true) {
  const { db, raw } = d1(), env = { DB: db, R2: bucket(), APP_ORIGIN: ORIGIN, ...(vault ? { VAULT_SECRET: btoa(String.fromCharCode(...new Uint8Array(32).fill(7))) } : {}) };
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0), ('c_2', 'ChatGPT', '[]', 0), ('c_3', 'Aside', '[]', 0)").run();
  for (const p of ['Ana', 'Ben']) {
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, '', 0)").run(p, p + '@x', p);
    for (const [app, id] of [['Claude', 'c_1'], ['ChatGPT', 'c_2'], ['Aside', 'c_3']]) for (const kind of ['access', 'refresh']) raw.prepare('INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, ?, ?, ?, ?)').run(hex(`${p}-${app}${kind === 'refresh' ? '-r' : ''}`.padEnd(32, '0')), kind, p, id!, Date.now() + 3_600_000);
  }
  const ai = async (name: string, args: object, app = 'Claude', p = 'Ana'): Promise<Out> => ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + `${p}-${app}`.padEnd(32, '0'), 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) }), env)).json()) as { result: Out }).result;
  const put = async (title: string): Promise<string> => /id: (pg_[a-z0-9]+)/.exec((await ai('publish_page', { subject: title, title, html: floorPage(`<p>${title}</p>`) })).content[0]!.text)![1]!;
  /** The page as the card in that app's chat has it. */
  const card = async (page: string, more: object = {}, app = 'Claude') => { const r = await ai('open_page', { page, ...more }, app); return { ...r.structuredContent!, press: r._meta?.['tiffin/press'] }; };
  const change = (id: string, words: string, said: string, app = 'Claude', more: object = {}): Promise<Out> => ai('update_page', { id, html: floorPage(`<p>${words}</p>`), change_description: said, ...more }, app);
  /** In the Lounge: others can come to it, so a change waits for its maker. */
  const shared = async (title: string): Promise<string> => { const id = await put(title); await shareCopy(env, 'Ana', id); return id; };
  return { ai, put, card, change, shared, env, raw, db };
}

describe('the foot of a page in a chat', () => {
  it('names the AIs its maker has connected, with the one this chat is with, and whom the next words go to', async () => {
    const w = await world(), id = await w.put('Paper boats'), foot = (await w.card(id, {}, 'ChatGPT')).foot!;
    expect(foot.ais.map((a) => [a.name, a.here, a.hears])).toEqual([['Claude', undefined, undefined], ['ChatGPT', true, true], ['Aside', undefined, undefined]]);
    expect(foot.ais[0]!.face).toMatch(/^m4\.7/); expect(foot.ais[2]!.face).toBeUndefined();
    // Claude made it.
    expect([foot.to, foot.is, foot.before]).toEqual(['Claude', 'idle', undefined]);
    // Nothing of it reaches a page that is not theirs.
    expect((await w.ai('open_page', { page: id }, 'Claude', 'Ben')).structuredContent).toBeUndefined();
  });
  it('comes with a page that has not changed too, so what waits is seen to move', async () => {
    const w = await world(), id = await w.put('Paper boats'), one = await w.card(id);
    const said = await w.ai('page_action', { page: id, ask: 'Warmer', to: 'Aside', press: one.press });
    expect(said.structuredContent!.foot).toMatchObject({ is: 'waiting', text: 'Not with Aside yet', has: 'unsent', by: { name: 'Aside' } });
    expect(said.structuredContent!.foot!.copy).toMatch(/^Take ask ak_[a-z0-9]{12} from tiffin: "Warmer"$/);
    const ask = (await w.db.prepare('SELECT id FROM asks').first<{ id: string }>())!.id;
    await w.ai('take_ask', { id: ask }, 'Aside');
    const again = await w.card(id, { have: one.stamp });
    expect(again).toMatchObject({ same: one.stamp, foot: { is: 'taken', text: 'Aside is on it', has: 'on' } });
    expect(again.html).toBeUndefined();
  });
  it('gives what waits for the AI of this chat as words to say here', async () => {
    const w = await world(), id = await w.put('Paper boats'), { press } = await w.card(id);
    const foot = (await w.ai('page_action', { page: id, ask: 'Warmer', to: 'Claude', press })).structuredContent!.foot!;
    expect(foot.here).toMatch(/^Take ask ak_[a-z0-9]{12} from tiffin: "Warmer"$/); expect([foot.open, foot.copy]).toEqual([undefined, undefined]);
    expect((await w.card(id, {}, 'ChatGPT')).foot).toMatchObject({ open: expect.stringContaining('https://claude.ai/new?q=') });
  });
  it('shows a change that waits for their word with the page as it was, which plays beside it', async () => {
    const w = await world(), id = await w.shared('Paper boats');
    await w.change(id, 'Boats at night', 'It is night', 'Claude', { hold: true });
    const now = await w.card(id);
    expect(now.foot).toMatchObject({ is: 'held', text: 'It is night', by: { name: 'Claude' }, change: expect.stringMatching(/^[a-f0-9]{20}$/), before: { at: 1, by: { name: 'Claude' }, picture: expect.stringMatching(new RegExp(`^${ORIGIN}/mcp/picture/${id}/1/[A-Za-z0-9_-]{22}$`)) } });
    expect(now.html).toContain('Boats at night');
    const was = await w.card(id, { was: '1' });
    expect(was.html).toContain('<p>Paper boats</p>'); expect(was.html).toContain(`/play/${id}/`); expect(was.stamp).toBe('');
    // Another change upon it is seen beside the one before.
    await w.change(id, 'Boats in snow', 'Snow too');
    const second = await w.card(id);
    expect(second.foot!.before!.at).toBe(now.foot!.change);
    expect((await w.card(id, { was: second.foot!.before!.at })).html).toContain('Boats at night');
    expect((await w.ai('open_page', { page: id, was: '9' })).isError).toBe(true);
  });
  it('has the page as it was where nothing waits, once it has changed', async () => {
    const w = await world(), id = await w.put('Paper boats');
    // Its link stopped, nobody else can come to it: a change is up as it comes.
    w.raw.prepare('UPDATE pages SET link_gen = -1').run();
    await w.change(id, 'Boats at night', 'It is night');
    const { foot } = await w.card(id); expect([foot!.is, foot!.before?.at, foot!.text]).toEqual(['idle', 1, undefined]);
  });
  it('is at rest again once what was asked for is done and kept, whoever opens the page next', async () => {
    const w = await world(), id = await w.shared('Paper boats'), { press } = await w.card(id);
    await w.ai('page_action', { page: id, ask: 'Make it night', to: 'Aside', press });
    const ask = (await w.db.prepare('SELECT id FROM asks').first<{ id: string }>())!.id;
    await w.ai('take_ask', { id: ask }, 'Aside'); await w.change(id, 'Boats at night', 'It is night', 'Aside', { ask, hold: true });
    const came = (await w.card(id)).foot!;
    expect(came).toMatchObject({ is: 'done', text: 'It is night', by: { name: 'Aside' }, change: expect.stringMatching(/^[a-f0-9]{20}$/) });
    const kept = (await w.ai('page_action', { page: id, keep: came.change, press })).structuredContent!.foot!;
    for (const foot of [kept, (await w.card(id)).foot!, (await w.card(id, {}, 'ChatGPT')).foot!]) expect([foot.is, foot.text, foot.by, foot.has, foot.change]).toEqual(['idle', undefined, undefined, undefined, undefined]);
  });
  it('has tiffin’s look at the page, screen by screen and in words, while it is on and once it is in', async () => {
    const w = await world(), id = await w.put('Paper boats');
    expect((await w.card(id)).foot!.look).toBeUndefined();
    await askCheck(w.db, id);
    expect((await w.card(id)).foot!.look).toEqual({ is: 'waiting', on: { phone: 'unchecked', tablet: 'unchecked', web: 'unchecked' }, says: 'Not looked at yet on a phone, a tablet and a computer' });
    const kind = (verdict: string, ...codes: string[]) => ({ verdict, screens: [], fixes: codes.map((code) => ({ code })) });
    w.raw.prepare("UPDATE page_checks SET state = 'passed', found = ? WHERE page_id = ?").run(JSON.stringify({ says: [], codes: [], devices: { phone: kind('ok'), tablet: kind('ok'), web: kind('fix', 'WIDE_COLUMN') } }), id);
    const { foot } = await w.card(id);
    expect([foot!.look!.on.web, foot!.look!.says, foot!.fixes]).toEqual(['fix', 'Plays on a phone and a tablet. Something to mend on a computer', ['Fill the width on a computer']]);
  });
});

describe('what an AI noticed', () => {
  const saw = (f: Foot): (string | undefined)[] => f.ais.map((a) => a.noticed);
  it('is on that AI’s face with the words of what it would do, until they are said, or put away by the person', async () => {
    const w = await world(), id = await w.put('Paper boats');
    await w.ai('notice_page', { id, words: 'Bigger numbers', x: 195, y: 190, width: 390, height: 844 }); await w.ai('notice_page', { id, words: 'Show the wind too' }, 'Aside');
    const { foot, press } = await w.card(id, {}, 'ChatGPT'); expect(saw(foot!)).toEqual(['Bigger numbers', undefined, 'Show the wind too']);
    // An AI cannot put one away for them.
    expect((await w.ai('page_action', { page: id, hide: 'Claude' }, 'ChatGPT')).structuredContent).toEqual({ error: 'PRESS' }); expect(saw((await w.card(id)).foot!)[0]).toBe('Bigger numbers');
    expect(saw((await w.ai('page_action', { page: id, hide: 'Aside', press }, 'ChatGPT')).structuredContent!.foot!)).toEqual(['Bigger numbers', undefined, undefined]);
    expect(saw((await w.ai('page_action', { page: id, ask: 'Bigger numbers', to: 'Claude', press }, 'ChatGPT')).structuredContent!.foot!)).toEqual([undefined, undefined, undefined]);
  });
});

describe('what is pressed there', () => {
  it('is the person’s own: an AI that calls the card’s tool without what the card was given keeps, undoes and asks nothing', async () => {
    const w = await world(), id = await w.shared('Paper boats');
    await w.change(id, 'Boats at night', 'It is night', 'Claude', { hold: true });
    const { foot, press } = await w.card(id), change = foot!.change!, stands = async (): Promise<number> => (await w.db.prepare('SELECT yours FROM page_checks WHERE page_id = ?').bind(id).first<{ yours: number }>())!.yours;
    const theirs = (await w.card(id, {}, 'ChatGPT')).press;
    for (const k of [undefined, '', 'yes', press!.slice(0, -1) + (press!.endsWith('A') ? 'B' : 'A'), theirs]) for (const what of [{ keep: change }, { undo: change }, { ask: 'Warmer', to: 'ChatGPT' }])
      expect((await w.ai('page_action', { page: id, ...what, ...(k === undefined ? {} : { press: k }) })).structuredContent).toEqual({ error: 'PRESS' });
    expect([await stands(), (await w.db.prepare('SELECT COUNT(*) AS n FROM asks').first<{ n: number }>())!.n]).toEqual([1, 0]);
    // What the card was given is in no part of an answer that an app shows its model.
    const open = await w.ai('open_page', { page: id });
    expect(open._meta!['tiffin/press']).toBeTruthy(); expect(JSON.stringify([open.content, open.structuredContent]).includes(open._meta!['tiffin/press']!)).toBe(false);
    expect(JSON.stringify(await w.change(id, 'Boats in fog', 'Fog')).includes('tiffin/press')).toBe(false);
  });
  it('keeps the change on the card and no other, and undoes to the one before', async () => {
    const w = await world(), id = await w.shared('Paper boats');
    await w.change(id, 'Boats at night', 'It is night', 'Claude', { hold: true });
    const one = await w.card(id);
    await w.change(id, 'Boats in snow', 'Snow too');
    const press = one.press;
    // Theirs was the night: snow came since, and is not what they said yes to.
    expect((await w.ai('page_action', { page: id, keep: one.foot!.change, press })).structuredContent).toEqual({ error: 'MOVED' });
    const two = await w.card(id), back = (await w.ai('page_action', { page: id, undo: two.foot!.change, press })).structuredContent!;
    expect(back.foot).toMatchObject({ is: 'held', text: 'It is night', change: one.foot!.change });
    const kept = (await w.ai('page_action', { page: id, keep: one.foot!.change, press })).structuredContent!;
    expect(kept.kept).toBeTypeOf('boolean'); expect(kept.foot!.change).toBeUndefined();
  });
  it('is taken for half an hour, on that page, from that person’s card in that app', async () => {
    const w = await world(), id = await w.put('Paper boats'), T = 1_800_000_000_000, k = await pressKey(w.env, id, 'Ana', 'Claude', T);
    const ok = (o: { page?: string; person?: string; app?: string; now?: number } = {}): Promise<boolean> => pressed(w.env, o.page ?? id, o.person ?? 'Ana', o.app ?? 'Claude', k, o.now ?? T + 1000);
    expect(await Promise.all([ok(), ok({ now: T + 31 * 60_000 }), ok({ page: 'pg_other' }), ok({ person: 'Ben' }), ok({ app: 'ChatGPT' })])).toEqual([true, false, false, false, false]);
  });
  it('is not to be had where nothing can be signed: the card leads to tiffin for it', async () => {
    const w = await world(false), id = await w.put('Paper boats');
    expect((await w.card(id)).press).toBeUndefined();
    expect((await w.ai('page_action', { page: id, ask: 'Warmer' })).structuredContent).toEqual({ error: 'PRESS' });
    expect(await rowOf(w.db, id, '')).toBeTruthy();
  });
});

describe('an AI in the line of the card', () => {
  it('says it hears by a small still point under its mark, hollow where it waits to be opened, and keeps the corner for what it does', () => {
    expect(FOOT_CSS).toMatch(/^\.ai:not\(\[data-has\]\) \.ring::after\{top:auto;[^}]*bottom:-5px;width:4px;height:4px;border:0;background:currentColor;/m);
    expect(FOOT_CSS).toMatch(/^\.ai:not\(\[data-hears\],\[data-has\]\) \.ring::after\{background:none;box-shadow:0 0 0 1px currentColor\}/m);
    expect(FOOT_CSS).not.toContain('#34c759'); expect(FOOT_CSS).toMatch(/\.ai\[data-has=on\] \.ring::after\{border-color:#f0a63c;background:#f0a63c\}/);
  });
});
