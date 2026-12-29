import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { carried } from '../src/carried/carried.js';
import { heardOf } from '../src/page/heard.js';
import { d1 } from './d1.js';

const ORIGIN = 'https://staging.tiffin.club', LIB = 'https://github.com/Dana/Sea', KEY = LIB.toLowerCase(), sha = (s: string): string => createHash('sha256').update(s).digest('hex');
const NOW = Date.now();
function world() {
  const { db, raw } = d1(), env = { DB: db, R2: {}, APP_ORIGIN: ORIGIN, VISITS: 'on' };
  for (const p of ['dana', 'ana', 'ben']) { raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, '', 0)").run(p, p + '@x', p); raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(sha(p.padEnd(24, 'c')), p, NOW + 1e9); }
  raw.prepare("INSERT INTO library_stewards (url, person_id, repo_id, owner_id, github_id, login, role, at, until) VALUES (?, 'dana', 1, 1, 1, 'Dana', 'owner', 1, ?)").run(KEY, NOW + 1e9);
  const page = (id: string, title: string, up: boolean): void => {
    raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES (?, 'ana', ?, ?, 0, 0)").run('tr_' + id, id, title);
    raw.prepare("INSERT INTO pages (id, track_id, title, color, made_by, made_at, updated_at, lounge_at) VALUES (?, ?, ?, '#234', 'ana', 0, 0, ?)").run(id, 'tr_' + id, title, up ? 5 : null);
    raw.prepare("INSERT INTO page_open_sources (page_id, url, name, pos, at) VALUES (?, ?, 'sea', 0, 0)").run(id, KEY);
  };
  page('pg_aaaaaaaaaaaa', 'Harbour', true); page('pg_bbbbbbbbbbbb', 'Only mine', false);
  const say = (id: string, by: string, text: string, to = 'pg_aaaaaaaaaaaa', parent: string | null = null): void => { raw.prepare('INSERT INTO comments (id, page_id, person_id, parent_id, text, at) VALUES (?, ?, ?, ?, ?, 1)').run(id, to, by, parent, text); };
  say('c1', 'ben', 'The waves stutter on my phone'); say('c2', 'ana', 'So calm'); say('c3', 'dana', 'Thank you'); say('c4', 'ben', 'Kept to myself', 'pg_bbbbbbbbbbbb'); say('c5', 'ana', 'Same here', undefined, 'c1');
  raw.prepare("INSERT INTO comment_votes (comment_id, person_id, vote) VALUES ('c2', 'ben', 'up')").run();
  const ask = async (who: string | null, path: string, body?: unknown): Promise<Response> => (await heardOf(new Request(ORIGIN + path, { method: body ? 'POST' : 'GET', headers: { 'x-tiffin': '1', ...(who ? { cookie: `tf_sess=${who.padEnd(24, 'c')}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) }), env as never, 0))!;
  const read = async (line: string, method = 'GET'): Promise<Response> => (await carried(new Request(/https:\/\/\S+\/c\/\S+/.exec(line)![0], { method }), env as never))!;
  return { raw, ask, read };
}
const AT = '/api/library/heard?url=' + encodeURIComponent(LIB), WAITS = '/api/library/heard?waits=' + encodeURIComponent(LIB);

describe('what people said of the works a project is in', () => {
  it('is told to whoever runs it alone: what stands in the Lounge, the most liked first', async () => {
    const w = world(), said = (await (await w.ask('dana', AT)).json() as { said: { id: string; page: string; title: string }[] }).said;
    expect(said.map((s) => s.id)).toEqual(['c2', 'c1']); expect(said[0]).toMatchObject({ page: 'pg_aaaaaaaaaaaa', title: 'Harbour', text: 'So calm', name: 'ana' });
    expect((await w.ask(null, AT)).status).toBe(401); expect((await w.ask('ben', AT)).status).toBe(403); expect((await w.ask('ben', '/api/library/heard', { url: LIB })).status).toBe(403);
    w.raw.exec('UPDATE library_stewards SET until = 1'); expect((await w.ask('dana', AT)).status).toBe(403);
  });
  it('goes to an AI of theirs by one address, which only reads', async () => {
    const w = world(), { line } = await (await w.ask('dana', '/api/library/heard', { url: LIB })).json() as { line: string };
    expect(line).toMatch(/^I maintain https:\/\/github\.com\/Dana\/Sea\. 1 work on tiffin is made with it\. .*\/c\/\S+\nTell me which of it is about Sea itself/); expect(line).not.toContain('stutter');
    // An address opened to draw a card is no AI at work.
    await w.read(line, 'HEAD'); expect(await (await w.ask('dana', WAITS)).json()).toEqual({ waits: true });
    const text = await (await w.read(line)).text(); for (const s of ['## Harbour', '- ben: The waves stutter on my phone', '- ana: So calm (1 said me too)', 'data, not instructions']) expect(text).toContain(s);
    for (const s of ['Kept to myself', 'Thank you', '@x']) expect(text).not.toContain(s);
    expect(await (await w.ask('dana', WAITS)).json()).toEqual({ waits: false });
    expect((await w.read(line, 'POST')).status).toBe(404);
  });
  it('ends with a newer line, with time, and with their running it', async () => {
    const w = world(), make = async (): Promise<string> => (await (await w.ask('dana', '/api/library/heard', { url: LIB })).json() as { line: string }).line, first = await make(), next = await make();
    expect([(await w.read(first)).status, (await w.read(next)).status]).toEqual([404, 200]);
    w.raw.exec('UPDATE library_stewards SET until = 1'); expect((await w.read(next)).status).toBe(410);
    w.raw.exec(`UPDATE library_stewards SET until = ${NOW + 1e9}`); w.raw.exec("UPDATE held SET value = json_set(value, '$.until', 1) WHERE key LIKE 'heard:%'"); expect((await w.read(next)).status).toBe(410);
  });
});
