import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { asks, QUIET_MS, type Ask } from '../src/ask/asks.js';
import { PROPOSED } from '../src/ask/proposed.js';
import { FILES_MOST, given } from '../src/ask/says.js';
import { mcp } from '../src/connector/mcp.js';
import { pages } from '../src/page/bundle.js';
import { d1 } from './d1.js';
import { floorPage } from './floor.js';

/*
 * The talk over an ask (src/ask/says.ts): what the AI that has it says stays in order, what it asks back is answered where
 * the person is, and what they say or give then reaches that same AI, and no other.
 */
const ORIGIN = 'https://staging.tiffin.club', hex = (t: string): string => createHash('sha256').update(t).digest('hex');
type Out = { content: { type: string; text?: string; mimeType?: string }[]; structuredContent?: Record<string, unknown>; isError?: boolean };
const text = (o: Out): string => o.content.map((c) => c.text ?? '').join('\n');
function bucket() {
  const kept = new Map<string, Uint8Array>(), enc = (s: string): Uint8Array => new TextEncoder().encode(s), dec = (b: Uint8Array): string => new TextDecoder().decode(b), etag = (k: string): string => createHash('md5').update(kept.get(k)!).digest('hex');
  return { kept, r2: {
    put: async (k: string, v: unknown) => { kept.set(k, v instanceof Uint8Array ? new Uint8Array(v) : v instanceof ArrayBuffer ? new Uint8Array(v) : enc(String(v))); return { etag: etag(k) }; },
    get: async (k: string) => { const o = kept.get(k); return o ? { size: o.byteLength, etag: etag(k), httpMetadata: {}, arrayBuffer: async () => o.slice().buffer, text: async () => dec(o), json: async () => JSON.parse(dec(o)), body: new Blob([o.slice()]).stream() } : null; },
    head: async (k: string) => (kept.has(k) ? { size: kept.get(k)!.byteLength } : null),
    list: async (o: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(o.prefix)).map((key) => ({ key, size: kept.get(key)!.byteLength, etag: etag(key) })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
  } as unknown as R2Bucket };
}
async function world() {
  const { db, raw } = d1(), { kept, r2 } = bucket(), env = { DB: db, R2: r2, APP_ORIGIN: ORIGIN, VAULT_SECRET: btoa(String.fromCharCode(...new Uint8Array(32).fill(7))) };
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0), ('c_2', 'ChatGPT', '[]', 0)").run();
  for (const p of ['Ana', 'Ben']) {
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, '', 0)").run(p, p + '@x', p + ' Long');
    raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(hex(`cookie-of-${p}-123456`), p, Date.now() + 3_600_000);
    for (const [app, id] of [['Claude', 'c_1'], ['ChatGPT', 'c_2']]) raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', ?, ?, ?)").run(hex(`${p}-${app}`.padEnd(32, '0')), p, id!, Date.now() + 3_600_000);
  }
  let n = 0;
  const app = async <T,>(p: string, path: string, body?: object | FormData): Promise<{ status: number; body: T }> => {
    const form = body instanceof FormData, rq = new Request(ORIGIN + path, { method: body ? 'POST' : 'GET', headers: { cookie: `tf_sess=cookie-of-${p}-123456`, 'x-tiffin': '1', ...(form ? {} : { 'content-type': 'application/json' }) }, ...(body ? { body: form ? body : JSON.stringify(body) } : {}) });
    const r = (await asks(rq.clone(), env)) ?? (await pages(rq, env))!; return { status: r.status, body: await r.json() as T };
  };
  const ai = async (args: object, by = 'Claude', name = 'take_ask', p = 'Ana'): Promise<Out> => ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + `${p}-${by}`.padEnd(32, '0'), 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method: 'tools/call', params: { name, arguments: args } }) }), env))!.json()) as { result: Out }).result;
  const page = /id: (pg_[a-z0-9]+)/.exec(text(await ai({ subject: 'Boats', title: 'Boats', html: floorPage('<p>Boats</p>') }, 'Claude', 'publish_page')))![1]!;
  const say = async (words: string, more: object = {}): Promise<Ask> => (await app<{ ask: Ask }>('Ana', `/api/pages/${page}/asks`, { words, ...more })).body.ask;
  const now = async (id: string): Promise<Ask> => (await app<{ mine: Ask[] }>('Ana', `/api/pages/${page}/asks`)).body.mine.find((a) => a.id === id)!;
  return { raw, kept, env, app, ai, page, say, now };
}

describe('the talk over an ask', () => {
  it('keeps every line of the AI that has it, in order, with the person\'s own between them', async () => {
    const w = await world(), a = await w.say('Warmer');
    await w.ai({ id: a.id, working: 'On it.' }); await w.ai({ id: a.id, working: 'The sky is warm now.' });
    // Said again as it was, it is not a second line.
    await w.ai({ id: a.id, working: 'The sky is warm now.' });
    expect((await w.now(a.id)).says).toEqual([expect.objectContaining({ app: 'Claude', said: 'On it.' }), expect.objectContaining({ app: 'Claude', said: 'The sky is warm now.' })]);
    const r = await w.app<{ ask: Ask }>('Ana', `/api/asks/${a.id}/say`, { words: 'And softer' });
    expect(r.body.ask).toMatchObject({ state: 'waiting', for: 'Claude', words: 'Warmer' });
    expect((await w.now(a.id)).says!.map((s) => [s.app ?? null, s.said])).toEqual([['Claude', 'On it.'], ['Claude', 'The sky is warm now.'], [null, 'And softer']]);
  });
  it('asks back with up to two answers, and the answer reaches the same AI and no other', async () => {
    const w = await world(), a = await w.say('Make it night');
    expect(text(await w.ai({ id: a.id, question: 'Moon or no moon?', answers: ['Moon', 'No moon', 'A third'] }))).toContain('at most two');
    const asked = await w.ai({ id: a.id, question: 'Moon or no moon?', answers: ['Moon', 'No moon'] });
    expect(text(asked)).toContain('Moon or no moon?');
    expect(await w.now(a.id)).toMatchObject({ state: 'taken', asking: { said: 'Moon or no moon?', answers: ['Moon', 'No moon'] } });
    // It waits on the person, so it is not said to have gone quiet.
    w.raw.prepare('UPDATE asks SET heard_at = ? WHERE id = ?').run(Date.now() - 2 * QUIET_MS, a.id);
    await w.app('Ana', `/api/asks/${a.id}/say`, { words: 'No moon' });
    const after = await w.now(a.id); expect(after).toMatchObject({ state: 'waiting', for: 'Claude' }); expect(after.asking).toBeUndefined();
    expect(text(await w.ai({}, 'ChatGPT'))).not.toContain(a.id);
    const waits = text(await w.ai({})); expect(waits).toContain(a.id); expect(waits).toContain('No moon');
    const took = text(await w.ai({ id: a.id })); expect(took).toContain('You said: "Moon or no moon?"'); expect(took).toContain('They said: "No moon"');
    expect(await w.now(a.id)).toMatchObject({ state: 'taken' });
  });
  it('is not ended by a page made before the AI read what was said since', async () => {
    const w = await world(), a = await w.say('Bigger'); await w.ai({ id: a.id });
    await w.app('Ana', `/api/asks/${a.id}/say`, { words: 'But not the title' });
    const early = await w.ai({ id: w.page, ask: a.id, edits: [{ find: 'Boats</p>', put: 'BOATS</p>' }], change_description: 'Bigger' }, 'Claude', 'update_page');
    expect(early.isError).toBe(true); expect(text(early)).toContain('But not the title');
    expect((await w.now(a.id)).state).toBe('taken');
    const then = await w.ai({ id: w.page, ask: a.id, edits: [{ find: 'Boats</p>', put: 'BOATS</p>' }], change_description: 'Bigger' }, 'Claude', 'update_page');
    expect(then.isError).toBeFalsy(); expect((await w.now(a.id)).state).toBe('done');
  });
  it('says nothing more to one that is over, or that is another person\'s', async () => {
    const w = await world(), a = await w.say('Bigger'); expect((await w.app('Ben', `/api/asks/${a.id}/say`, { words: 'x' })).status).toBe(404);
    expect((await w.app('Ana', `/api/asks/${a.id}/say`, { words: '  ' })).status).toBe(400);
    await w.app('Ana', `/api/asks/${a.id}/stop`, {}); expect((await w.app('Ana', `/api/asks/${a.id}/say`, { words: 'x' })).status).toBe(404);
  });
});

describe('what was said over the same work before', () => {
  const change = (w: Awaited<ReturnType<typeof world>>, a: Ask, was: string, is: string, said: string, by = 'Claude'): Promise<Out> => w.ai({ id: w.page, ask: a.id, edits: [{ find: was, put: is }], change_description: said }, by, 'update_page');
  it('comes with the next ask once the last is done, with what came of it and where to read it', async () => {
    const w = await world(), a = await w.say('Make the sail red'), first = await w.ai({ id: a.id, working: 'On it.' });
    expect(first.structuredContent).toMatchObject({ thread_id: w.page }); expect(first.structuredContent!.before).toBeUndefined(); expect(text(first)).not.toContain('before this');
    expect((await change(w, a, 'Boats</p>', 'Red</p>', 'The sail is red now')).isError).toBeFalsy();
    const b = await w.say('Make her bigger, and keep the colour I asked for'); expect(b.id).not.toBe(a.id);
    const took = await w.ai({ id: b.id, working: 'Making her bigger.' }), said = text(took);
    for (const x of ['They said: "Make the sail red"', 'You said: "On it."', `You made ${w.page}@2 of it: "The sail is red now"`, `${w.page}@1 is what it was before`]) expect(said).toContain(x);
    expect(said.indexOf('"Make her bigger, and keep the colour I asked for"')).toBeLessThan(said.indexOf('Make the sail red'));
    expect(took.structuredContent).toMatchObject({ ask: b.id, thread_id: w.page, before: [{ ask: a.id, words: 'Make the sail red', state: 'done', made: `${w.page}@2`, said: 'The sail is red now' }] });
    // Told again how it goes, it has read all that; called for afresh, it reads it again.
    expect(text(await w.ai({ id: b.id, working: 'Nearly there.' }))).not.toContain('Make the sail red');
    expect(text(await w.ai({ id: b.id }))).toContain('Make the sail red');
  });
  it('holds nothing they said to another of their AIs by name, nor what someone else said', async () => {
    const w = await world(), byName = (id: string, app: string): unknown => w.raw.prepare('UPDATE asks SET for_app = ? WHERE id = ?').run(app, id);
    const a = await w.say('Only for ChatGPT'); byName(a.id, 'ChatGPT'); await w.ai({ id: a.id }, 'ChatGPT'); await change(w, a, 'Boats</p>', 'Two</p>', 'For ChatGPT too', 'ChatGPT');
    const c = await w.say('For whoever comes'); await w.ai({ id: c.id }, 'ChatGPT'); await change(w, c, 'Two</p>', 'Three</p>', 'Three now', 'ChatGPT');
    w.raw.prepare("INSERT INTO asks (id, person_id, page_id, seen_id, words, at, state, said) VALUES ('ak_bensbensbens', 'Ben', ?1, ?1, 'Ben said this', 1, 'failed', 'No')").run(w.page);
    const b = await w.say('And mine'); byName(b.id, 'Claude'); const took = await w.ai({ id: b.id }), said = text(took);
    expect(said).toContain('They said: "For whoever comes"'); expect(said).toContain(`Another AI of theirs made ${w.page}@3 of it: "Three now"`);
    for (const x of ['Only for ChatGPT', a.id, 'Ben said this']) expect(JSON.stringify(took)).not.toContain(x);
    expect((took.structuredContent!.before as unknown[]).length).toBe(1);
  });
  it('says of each what became of it, and keeps a work\'s own words apart from the person\'s', async () => {
    const w = await world(), put = (id: string, words: string, at: number, state: string, more: Record<string, unknown> = {}): unknown => w.raw.prepare('INSERT INTO asks (id, person_id, page_id, seen_id, words, at, state, said, proposed, app) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(id, 'Ana', w.page, w.page, words, at, state, (more.said ?? null) as string | null, (more.proposed ?? null) as number | null, (more.app ?? null) as string | null);
    const t = Date.now() - 60_000;
    put('ak_aaaaaaaaaaa1', 'Snow', t, 'failed', { said: 'It has no sky', app: 'Claude' }); put('ak_aaaaaaaaaaa2', 'Rain', t + 1, 'stopped'); put('ak_aaaaaaaaaaa4', 'Hail', t + 1, 'failed', { said: 'No AI of yours came for it in two days' }); put('ak_aaaaaaaaaaa3', 'Open the next door', t + 2, 'waiting', { proposed: 1 });
    const b = await w.say('Fog'), said = text(await w.ai({ id: b.id }));
    expect(said).toContain('You said it could not be made: "It has no sky"'); expect(said).toContain('It was let go, and nothing was made of it'); expect(said).toContain('They said: "Hail"\nNo AI of theirs came for it, and nothing was made of it');
    expect(said).toContain('The work proposed, and they sent: "Open the next door"'); expect(said).toContain(PROPOSED); expect(said).toContain('It still waits, as an ask of its own (ak_aaaaaaaaaaa3)');
    expect(said.indexOf('Snow')).toBeLessThan(said.indexOf('Rain'));
  });
  it('is the last few, and never longer than what is read beside the ask', async () => {
    const w = await world(), t = Date.now() - 60_000;
    for (let i = 0; i < 9; i++) w.raw.prepare("INSERT INTO asks (id, person_id, page_id, seen_id, words, at, state, said) VALUES (?, 'Ana', ?, ?, ?, ?, 'failed', 'No')").run(`ak_bbbbbbbbbbb${i}`, w.page, w.page, `Number ${i} ` + 'x'.repeat(3000), t + i);
    const b = await w.say('Now this'), took = await w.ai({ id: b.id }), said = text(took);
    expect(said).toContain('Number 8'); expect(said).not.toContain('Number 2 '); expect(said.length).toBeLessThan(9000);
    expect((took.structuredContent!.before as { words: string }[]).every((x) => x.words.length <= 401)).toBe(true);
  });
});

describe('given with the words', () => {
  const PNG = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));
  const form = (words: string, files: File[]): FormData => { const f = new FormData(); f.set('said', JSON.stringify({ words })); for (const x of files) f.append('file', x); return f; };
  it('goes to the AI that takes the ask, and to nobody without its key', async () => {
    const w = await world(), r = await w.app<{ ask: Ask }>('Ana', `/api/pages/${w.page}/asks`, form('Like this one', [new File([PNG], 'dawn.png', { type: 'image/png' }), new File(['<script>1</script>'], 'notes.html', { type: 'text/html' })]));
    expect(r.status).toBe(201); expect(r.body.ask.files).toEqual([expect.objectContaining({ name: 'dawn.png', image: true }), expect.objectContaining({ name: 'notes.html' })]);
    const took = await w.ai({ id: r.body.ask.id }); expect(took.content.some((c) => c.type === 'image' && c.mimeType === 'image/png')).toBe(true);
    const [png, html] = [...text(took).matchAll(/https:\/\/staging\.tiffin\.club(\/api\/given\/[a-f0-9]{48}\/\S+)/g)].map((m) => m[1]!);
    const got = await given(new Request(ORIGIN + png), w.env); expect(got!.status).toBe(200); expect(got!.headers.get('content-type')).toBe('image/png');
    const page = await given(new Request(ORIGIN + html), w.env); expect(page!.headers.get('content-type')).toBe('application/octet-stream'); expect(page!.headers.get('content-disposition')).toContain('attachment'); expect(page!.headers.get('x-content-type-options')).toBe('nosniff');
    expect((await given(new Request(`${ORIGIN}/api/given/${'0'.repeat(48)}/dawn.png`), w.env))!.status).toBe(404);
  });
  it('may be given with no words, and with an answer', async () => {
    const w = await world(), r = await w.app<{ ask: Ask }>('Ana', `/api/pages/${w.page}/asks`, form('', [new File([PNG], 'a.png', { type: 'image/png' })]));
    expect(r.status).toBe(201); await w.ai({ id: r.body.ask.id });
    expect((await w.app('Ana', `/api/asks/${r.body.ask.id}/say`, form('This too', [new File([PNG], 'b.png', { type: 'image/png' })]))).status).toBe(200);
    expect((await w.now(r.body.ask.id)).says!.at(-1)).toMatchObject({ said: 'This too', files: [expect.objectContaining({ name: 'b.png' })] });
  });
  it('is refused past its number, and leaves nothing behind', async () => {
    const w = await world(), many = Array.from({ length: FILES_MOST + 1 }, (_, i) => new File([PNG], `${i}.png`, { type: 'image/png' }));
    expect((await w.app<{ error: string }>('Ana', `/api/pages/${w.page}/asks`, form('x', many))).body.error).toBe('TOO_MANY_FILES');
    expect([...w.kept.keys()].filter((k) => k.startsWith('asks/'))).toEqual([]); expect(w.raw.prepare('SELECT COUNT(*) AS n FROM asks').get()).toEqual({ n: 0 });
  });
});
