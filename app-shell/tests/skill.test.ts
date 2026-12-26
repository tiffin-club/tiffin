import { describe, expect, it } from 'vitest';
import { skillText } from '../src/connector/skill.js';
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
    expect(t).not.toMatch(/claude|chatgpt|openai|gemini|grok|muse|pickle|cursor/i);
  });
  it('says every address of its own place, and none of another', () => {
    for (const p of ['/oauth/pair', '/oauth/token', '/mcp']) expect(skillText(at)).toContain(at + p);
    expect(skillText('https://app.tiffin.club')).not.toMatch(/staging|hermes\./);
  });
  it('names only tools the connector lists', async () => {
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p', 'p@x', 'p', '', 0)").run();
    raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Pickle', '[]', 0)").run();
    raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'p', 'c_1', ?)").run(await sha('t'.repeat(32)), Date.now() + 60_000);
    const r = await go('/mcp', 'POST', { authorization: 'Bearer ' + 't'.repeat(32), 'content-type': 'application/json' }, JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }));
    const listed = ((await r.json()) as { result: { tools: { name: string }[] } }).result.tools.map((t) => t.name);
    const named = [...new Set(skillText(at).match(/\b(?:find|look|get|copy|preview|publish|start|update|comment|read)_[a-z_]+\b/g))];
    expect(named.length).toBeGreaterThan(6);
    expect(named.filter((n) => !listed.includes(n))).toEqual([]);
  });
  it('sends no agent to another maker\'s code, and holds nothing of ours', () => {
    expect(skillText(at)).toContain('A work\'s code is its maker\'s.');
    expect(skillText(at)).not.toMatch(/\bowner 1|#\d{2}|C-Side|Cloudflare|TEST_KEY|undefined|\[object/i);
  });
});
