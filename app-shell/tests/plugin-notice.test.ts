import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { pluginNotice } from '../src/claude/serve.js';
import { d1 } from './d1.js';

/*
 * The installed Claude Code plugin's version notice (owner 2026-12-21: whoever installed it gets the updates without
 * taking care of it). Its .mcp.json sends its version on every request (header X-Tiffin-Plugin); an older one is told,
 * once, at connect (initialize's instructions), the one line that updates it. Since 0.13.0 it installs from the public
 * repository and Claude Code updates it; before, it was a copy from hermes, which the installer moves over. A client that
 * names no version (ChatGPT, claude.ai) sees nothing different.
 */
const HERMES = 'https://hermes.tiffin.club', STAGING = 'https://staging.tiffin.club', T = 't'.repeat(32);
const SERVED = (JSON.parse(readFileSync(new URL('../../plugins/tiffin/.claude-plugin/plugin.json', import.meta.url), 'utf8')) as { version: string }).version;
const LINE = `curl -fsSL ${HERMES}/claude/install.sh | sh`, COPIED = '0.12.0';
const NEXT = SERVED.replace(/\d+$/, (n) => String(Number(n) + 1));
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');
const older = (v: string): string => { const [a, b, c] = v.split('.').map(Number) as [number, number, number]; return c ? `${a}.${b}.${c - 1}` : b ? `${a}.${b - 1}.9` : `${a - 1}.9.9`; };

async function world(origin: string, place?: string) {
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('pA', 'a@x', 'A', '', 0)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude Code', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at, family, audience) VALUES (?, 'access', 'pA', 'c_1', ?, 'f_1', ?)").run(await sha(T), Date.now() + 3_600_000, origin);
  const env = { DB: db, APP_ORIGIN: origin, ...(place ? { PLACE: place } : {}) } as never;
  return async (version: string | null, method = 'initialize'): Promise<{ instructions?: string } & Record<string, unknown>> => {
    const r = await mcp(new Request(origin + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T, 'content-type': 'application/json', ...(version === null ? {} : { 'x-tiffin-plugin': version }) }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params: {} }) }), env);
    return ((await r.json()) as { result: { instructions?: string } & Record<string, unknown> }).result;
  };
}

describe('the installed plugin is told when it is behind', () => {
  it('a copy from hermes hears, at connect, the one line that moves it to the public repository', async () => {
    const call = await world(HERMES, 'hermes');
    const was = COPIED;
    const { instructions } = await call(was);
    expect(instructions).toContain(LINE);
    expect(instructions).toContain(`tiffin plugin installed here is ${was}; ${SERVED} is out`);
    expect(instructions!.split(LINE)).toHaveLength(2);
    expect(instructions).toContain((await call(null)).instructions!);
  });
  it('compares by number, not by letters', async () => {
    const call = await world(HERMES, 'hermes');
    const [a, b] = SERVED.split('.').map(Number) as [number, number];
    expect((await call(`${a}.${b + 1}.0`)).instructions).not.toContain(LINE);
    expect((await call(`${a + 10}.0.0`)).instructions).not.toContain(LINE);
  });
  it('the current version, a newer one, a garbled one and none hear nothing different', async () => {
    const call = await world(HERMES, 'hermes');
    const plain = (await call(null)).instructions;
    for (const q of [`${SERVED}`, '99.0.0', 'abc', '0.1.0<script>', '']) expect((await call(q)).instructions, q).toBe(plain);
    expect(plain).not.toContain('install.sh');
  });
  it('is said at connect alone, never in a tool answer or a ping', async () => {
    const call = await world(HERMES, 'hermes');
    expect(JSON.stringify(await call(`${older(SERVED)}`, 'ping'))).not.toContain('install.sh');
    expect(JSON.stringify(await call(`${older(SERVED)}`, 'tools/list'))).not.toContain('install.sh');
  });
  it('says nothing of a copy on staging, which never served one', async () => {
    const call = await world(STAGING);
    expect((await call(COPIED)).instructions).toBe((await call(null)).instructions);
  });
  it('an install from the public repository hears Claude Code\'s own commands, for the plugin of that host', () => {
    // Read by the function itself, against a version that is out later than this one.
    const line = (place: string | undefined, had: string) => pluginNotice(place ? { PLACE: place } : {}, place ? HERMES : STAGING, new Request(HERMES, { headers: { 'x-tiffin-plugin': had } }), NEXT);
    expect(line('hermes', SERVED)).toContain('claude plugin marketplace update tiffin && claude plugin update tiffin-hermes@tiffin.');
    expect(line(undefined, SERVED)).toContain('claude plugin marketplace update tiffin && claude plugin update tiffin@tiffin.');
    for (const p of ['hermes', undefined]) { expect(line(p, SERVED)).not.toContain('curl'); expect(line(p, NEXT)).toBe(''); }
  });
});
