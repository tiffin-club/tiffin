import { describe, expect, it } from 'vitest';
import { DIRECTIVES_TEXT } from '../src/connector/directives.js';
import { skillText } from '../src/connector/skill.js';
import { SOUND_DIRECTIVE, TTS_DIRECTIVE } from '../src/make/audio.js';
import { ENDING_DIRECTIVE } from '../src/make/ending.js';
import { handle } from '../src/worker.js';
import { d1 } from './d1.js';

/*
 * Owner 2026-12-24: an agent that holds nothing of tiffin reads one address and can work
 * with it at once. The whole Worker answers here, and what the page names is held to what the server has.
 */
const at = 'https://staging.tiffin.club';
const { db, raw } = d1();
const go = (path: string, method = 'GET', headers: Record<string, string> = {}, body?: string): Promise<Response> => handle(new Request(at + path, { method, headers, ...(body ? { body } : {}) }), { DB: db, APP_ORIGIN: at, CSIDE: {} } as never);
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');

describe('/mcp/skill', () => {
  it('is plain text, which every reader takes, for anyone and from any origin', async () => {
    const r = await go('/mcp/skill');
    expect([r.status, r.headers.get('content-type'), r.headers.get('access-control-allow-origin')]).toEqual([200, 'text/plain; charset=utf-8', '*']);
    expect(await r.text()).toBe(skillText(at));
    expect([(await go('/mcp/skill', 'HEAD')).status, (await go('/mcp/skill', 'OPTIONS')).status, (await go('/mcp/skill', 'POST')).status]).toEqual([200, 204, 404]);
  });
  it('is one page for every agent: the way goes by what it can do, and no app is named', () => {
    const t = skillText(at);
    expect(t).toMatch(/You can send a POST request: [^]*takes an MCP server[^]*You can read this and send nothing: /);
    expect(t).toContain(`connect you at ${at}/?agents`);
    // The shared IF / THEN directives name the free open TTS and CC0 BGM an agent brings with no key; no app is named as the reader.
    expect(t).toContain(DIRECTIVES_TEXT);
    expect(t).toContain(TTS_DIRECTIVE);
    expect(t.replace(DIRECTIVES_TEXT, '')).not.toMatch(/claude|chatgpt|openai|gemini|grok|muse|pickle|cursor/i);
  });
  it('carries the same IF / THEN directives as the connector, with the agent\'s own connected TTS and no house key', () => {
    const t = skillText(at);
    for (const line of DIRECTIVES_TEXT.split('\n')) expect(t.split(line)).toHaveLength(2);
    expect(t).toMatch(/IF editorial \(story, chart, radar, guide\) -> sound ON by default \(opt-out\), made for this work, never silent: zero-key open TTS \(Kokoro 82M: EN\/JA\/ZH; Qwen3-TTS or Piper: Korean \+ 10\+ languages\)/);
    expect(t).toMatch(/NO house TTS key/);
    expect(t).toContain(SOUND_DIRECTIVE);
    expect(t).toContain(ENDING_DIRECTIVE);
    expect(t).toMatch(/NO sound-on button/);
    expect(t).toMatch(/NO outro/);
    expect(t).toMatch(/seamless loop at 0 s/);
    expect(t).toMatch(/play on iPhone Safari at 390x844 by touch/);
    expect(t).toContain('NO_AUDIO_ASSET');
  });
  it('says what comes first once a code has let it in: what its person said in tiffin, before it looks for anything itself', () => {
    const t = skillText(at), auth = t.slice(t.indexOf('## 3. AUTH'), t.indexOf('## 3b.'));
    expect(auth).toMatch(/"mcp_url"[^]*\n- then, first: take_ask with no id/);
  });
  it('says every address of its own place, and none of another', () => {
    for (const p of ['/oauth/pair', '/oauth/token', '/mcp']) expect(skillText(at)).toContain(at + p);
    expect(skillText('https://app.tiffin.club')).not.toMatch(/staging|hermes\./);
  });
  it('names only tools the connector answers: the core it lists, and the rest that find_capabilities kind tools names on demand', async () => {
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p', 'p@x', 'p', '', 0)").run();
    raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Pickle', '[]', 0)").run();
    raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'p', 'c_1', ?)").run(await sha('t'.repeat(32)), Date.now() + 60_000);
    const auth = { authorization: 'Bearer ' + 't'.repeat(32), 'content-type': 'application/json' };
    const r = await go('/mcp', 'POST', auth, JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }));
    const listed = ((await r.json()) as { result: { tools: { name: string }[] } }).result.tools.map((t) => t.name);
    const c = await go('/mcp', 'POST', auth, JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'find_capabilities', arguments: { kind: 'tools' } } }));
    const cat = JSON.parse(((await c.json()) as { result: { content: { text: string }[] } }).result.content[0]!.text) as { listed: string[]; on_demand: { name: string }[] };
    expect(cat.listed).toEqual(listed);
    const all = [...cat.listed, ...cat.on_demand.map((x) => x.name)];
    const named = [...new Set(skillText(at).match(/\b(?:find|look|get|copy|preview|publish|start|update|comment|read)_[a-z_]+\b/g))];
    expect(named.length).toBeGreaterThan(6);
    expect(named.filter((n) => !all.includes(n))).toEqual([]);
  });
  it('sends no agent to another maker\'s code, and holds nothing of ours', () => {
    expect(skillText(at)).toContain('A work\'s code is its maker\'s.');
    expect(skillText(at)).not.toMatch(/\bowner 1|#\d{2}|C-Side|Cloudflare|TEST_KEY|undefined|\[object/i);
  });
  it('reads top-down as a spec: IF / THEN, DONE, ROUTE, AUTH, CALL, RUNTIME + LIMITS, MAKE', () => {
    const t = skillText(at);
    const heads = ['## 0. IF / THEN', '## 1. DONE', '## 2. ROUTE', '## 3. AUTH', '## 4. CALL', '## 5. RUNTIME + LIMITS', '## 6. MAKE'];
    const where = heads.map((h) => t.indexOf(h));
    expect(where.every((i) => i >= 0)).toBe(true);
    expect([...where].sort((a, b) => a - b)).toEqual(where);
    expect(t.indexOf(DIRECTIVES_TEXT)).toBeLessThan(t.indexOf('## 3. AUTH'));
    expect(t.indexOf(DIRECTIVES_TEXT)).toBeLessThan(t.indexOf('/oauth/pair'));
    for (const n of ['390x844 touch', 'NO_AUDIO_ASSET', 'single-screen', '10 MB', '16 MB', '30 MB', '1000 files', 'window.__INITIAL_DATA__', 'tiffin.live(', 'window.tiffinTime(']) expect(t).toContain(n);
    expect(Math.max(...t.split('\n').map((l) => l.length))).toBeLessThan(320);
  });
});
