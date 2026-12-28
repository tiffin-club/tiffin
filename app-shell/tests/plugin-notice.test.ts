import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { pluginNotice } from '../src/claude/serve.js';
import { d1 } from './d1.js';

/*
 * The installed Claude Code plugin's version notice (owner 2026-12-21: whoever installed it gets the updates without
 * taking care of it; owner 2026-12-22: one already installed, in a session already open, hears that an update is out). Its
 * .mcp.json sends its version on every request (header X-Tiffin-Plugin); an install from before that, or from the private
 * repository, sends none, and is known by the name Claude Code signed in with. An older one is told at connect and beside the answers of the tools work starts and ends
 * with. Only an install that cannot update itself hears it (before 0.13.0: the installer moves it to the public repository,
 * once). One that can hears nothing, whatever version it is on: its next version arrives by itself, and nobody notices
 * (owner 2026-12-22). A client that is not the plugin (ChatGPT, claude.ai) sees nothing different.
 */
const HERMES = 'https://hermes.tiffin.club', STAGING = 'https://staging.tiffin.club', T = 't'.repeat(32);
const SERVED = (JSON.parse(readFileSync(new URL('../../plugins/tiffin/.claude-plugin/plugin.json', import.meta.url), 'utf8')) as { version: string }).version;
const LINE = `curl -fsSL ${HERMES}/claude/install.sh | sh`, COPIED = '0.12.0', PUBLIC = 'curl -fsSL https://raw.githubusercontent.com/tiffin-club/tiffin-plugin/main/install.sh | sh';
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');
const older = (v: string): string => { const [a, b, c] = v.split('.').map(Number) as [number, number, number]; return c ? `${a}.${b}.${c - 1}` : b ? `${a}.${b - 1}.9` : `${a - 1}.9.9`; };

async function world(origin: string, place?: string, app = 'Claude Code (tiffin)') {
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('pA', 'a@x', 'A', '', 0)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', ?, '[]', 0)").run(app);
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at, family, audience) VALUES (?, 'access', 'pA', 'c_1', ?, 'f_1', ?)").run(await sha(T), Date.now() + 3_600_000, origin);
  const env = { DB: db, APP_ORIGIN: origin, ...(place ? { PLACE: place } : {}) } as never;
  return async (version: string | null, method = 'initialize', params: object = {}): Promise<{ instructions?: string; content?: { text?: string }[] } & Record<string, unknown>> => {
    const r = await mcp(new Request(origin + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T, 'content-type': 'application/json', ...(version === null ? {} : { 'x-tiffin-plugin': version }) }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }), env);
    return ((await r.json()) as { result: { instructions?: string; content?: { text?: string }[] } & Record<string, unknown> }).result;
  };
}

describe('the installed plugin is told when it is behind', () => {
  it('a copy from hermes hears, at connect, the one line that moves it to the public repository', async () => {
    const call = await world(HERMES, 'hermes');
    const was = COPIED;
    const { instructions } = await call(was);
    expect(instructions).toContain(LINE);
    expect(instructions).toContain(`update available. Installed: ${was}. Latest: ${SERVED}.`);
    expect(instructions).toMatch(/tell them this once and offer to update it/);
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
  it('a session already open hears it beside a tool\'s answer, which stays whole, and nowhere it does not belong', async () => {
    const call = await world(HERMES, 'hermes');
    const ask = (v: string | null, name: string) => call(v, 'tools/call', { name, arguments: { about: 'x' } });
    const [old, now] = [await ask(COPIED, 'find_capabilities'), await ask(SERVED, 'find_capabilities')];
    expect(old.content!.slice(0, -1)).toEqual(now.content);
    expect(old.content!.at(-1)!.text).toContain(LINE);
    // A fact, not an order: Claude Code took a tool's answer that told it what to do for an injected one, and set it aside.
    expect(old.content!.at(-1)!.text).not.toMatch(/tell (?:the person|them)|offer to|if they say yes/i);
    expect(old.content!.at(-1)!.text).toMatch(/turns on auto-update .*Updating is the person's choice/s);
    expect((await ask(COPIED, 'publish_page')).content!.at(-1)!.text).toContain(LINE);
    for (const quiet of [await ask(COPIED, 'my_tiffins'), await call(COPIED, 'ping'), await call(COPIED, 'tools/list')]) expect(JSON.stringify(quiet)).not.toContain('update available');
  });
  it('an install that sends no version is known by the name it signed in with, and no other client is', async () => {
    const old = await (await world(STAGING, undefined, 'Claude Code (plugin:tiffin:tiffin)'))(null);
    expect(old.instructions).toContain('Installed: an older version.');
    expect(old.instructions).toContain(PUBLIC);
    for (const app of ['Claude', 'ChatGPT', 'Claude Code (tiffin)', 'Claude Code (plugin:other:tiffin)']) expect((await (await world(STAGING, undefined, app))(null)).instructions, app).not.toContain('update available');
  });
  it('on staging an install from the private repository hears the public installer', async () => {
    const { instructions } = await (await world(STAGING))(COPIED);
    expect(instructions).toContain(PUBLIC);
    expect(instructions).not.toContain('hermes.tiffin.club/claude');
  });
  it('an install that updates itself hears nothing when it is behind, at connect or beside an answer', async () => {
    for (const [origin, place] of [[HERMES, 'hermes'], [STAGING, undefined]] as const) {
      const call = await world(origin, place), ask = { name: 'find_capabilities', arguments: { about: 'x' } };
      expect((await call('0.13.0')).instructions).toBe((await call(SERVED)).instructions);
      expect((await call('0.13.0', 'tools/call', ask)).content).toEqual((await call(SERVED, 'tools/call', ask)).content);
      expect(pluginNotice(place ? { PLACE: place } : {}, origin, new Request(origin, { headers: { 'x-tiffin-plugin': '0.13.0' } }))).toBeNull();
      expect((await call(COPIED)).instructions).toContain('update available');
    }
  });
});
