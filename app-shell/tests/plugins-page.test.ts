import { readdirSync, readFileSync, statSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { claudeFiles } from '../src/claude/serve.js';

/*
 * Profile → Plugins, on hermes.tiffin.club alone (owner 2026-12-21: "이 플러그인 페이지는 헤르메스.tiffin.club에만"):
 * tiffin's own plugins for the agents a person runs, each one line to run where the agent lives. Only what installs
 * for real is listed: the Hermes gateway (served at /hermes/…) and the Claude Code plugin (served at /claude/…).
 */
Object.assign(globalThis, { localStorage: { getItem: () => 'dark' }, matchMedia: () => ({ matches: false }), location: { origin: 'https://hermes.tiffin.club' } });
const ORIGIN = 'https://hermes.tiffin.club';
const text = async (r: Response | null): Promise<string> => (r ? r.text() : '');

describe('the Claude Code plugin, served by hermes', () => {
  it('is served on hermes, naming the host, and nowhere else', async () => {
    expect(claudeFiles({}, 'https://staging.tiffin.club', '/claude/install.sh')).toBeNull();
    const sh = await text(claudeFiles({ PLACE: 'hermes' }, ORIGIN, '/claude/install.sh'));
    expect(sh).toContain(`ORIGIN="${ORIGIN}"`);
    expect(sh).not.toContain('__TIFFIN_ORIGIN__');
    expect(sh).toMatch(/claude plugin install tiffin@tiffin-hermes/);
    // Every MCP request names the plugin's version in a header, so the server can tell an older install the line that updates it (plugin-notice.test.ts).
    const version = (JSON.parse(readFileSync(new URL('../../plugins/tiffin/.claude-plugin/plugin.json', import.meta.url), 'utf8')) as { version: string }).version;
    expect(JSON.parse(await text(claudeFiles({ PLACE: 'hermes' }, ORIGIN, '/claude/tiffin/.mcp.json')))).toEqual({ mcpServers: { tiffin: { type: 'http', url: ORIGIN + '/mcp', headers: { 'X-Tiffin-Plugin': version } } } });
    const market = JSON.parse(await text(claudeFiles({ PLACE: 'hermes' }, ORIGIN, '/claude/.claude-plugin/marketplace.json')));
    expect(market).toMatchObject({ name: 'tiffin-hermes', plugins: [{ name: 'tiffin', source: './tiffin' }] });
    expect(claudeFiles({ PLACE: 'hermes' }, ORIGIN, '/claude/../wrangler.toml')).toBeNull();
    expect(claudeFiles({ PLACE: 'hermes' }, ORIGIN, '/claude/toString')).toBeNull();
  });
  it('fetches every file it installs from what is served', async () => {
    const sh = await text(claudeFiles({ PLACE: 'hermes' }, ORIGIN, '/claude/install.sh'));
    const listed = sh.match(/for f in ([^;]+);/)![1]!.trim().split(/\s+/);
    for (const f of listed) expect(claudeFiles({ PLACE: 'hermes' }, ORIGIN, '/claude/' + f), f).not.toBeNull();
  });
  it('serves and installs every file of plugins/tiffin that Claude Code reads (12-21: see-it-play was left out, 404 on hermes)', async () => {
    const root = new URL('../../plugins/tiffin/', import.meta.url).pathname;
    const walk = (d: string): string[] => readdirSync(root + d).flatMap((n) => (statSync(root + d + n).isDirectory() ? walk(d + n + '/') : [d + n]));
    const sh = await text(claudeFiles({ PLACE: 'hermes' }, ORIGIN, '/claude/install.sh'));
    const listed = sh.match(/for f in ([^;]+);/)![1]!.trim().split(/\s+/);
    for (const f of walk('').filter((f) => f !== 'README.md').map((f) => 'tiffin/' + f)) {
      expect(claudeFiles({ PLACE: 'hermes' }, ORIGIN, '/claude/' + f), f).not.toBeNull();
      expect(listed, f).toContain(f);
    }
  });
  it('is built from plugins/ as it is now', async () => {
    // @ts-expect-error a plain script, without types
    const { built } = await import('../scripts/claude-files.mjs');
    expect(readFileSync(new URL('../src/claude/files.ts', import.meta.url), 'utf8')).toBe(built());
  });
});

describe('Profile → Plugins', () => {
  it('lists the Claude Code plugin and the Hermes gateway, each with the line to run', async () => {
    const { PLUGINS } = await import('../web/src/plugins.js');
    expect(PLUGINS.map((p) => p.id)).toEqual(['claude-code', 'hermes']);
    expect(PLUGINS.map((p) => p.install(ORIGIN))).toEqual([`curl -fsSL ${ORIGIN}/claude/install.sh | sh`, `curl -fsSL ${ORIGIN}/hermes/install.sh | sh`]);
  });
  it('shows each with an Add, and a Hermes already seated as connected', async () => {
    const { Plugins } = await import(/* @vite-ignore */ new URL('../web/src/Plugins.tsx', import.meta.url).href) as { Plugins: unknown };
    const out = renderToStaticMarkup(createElement(Plugins as never, { hermes: { seats: [{ name: 'MacBook', live: true, working: false }] }, onHermes: () => undefined } as never));
    expect(out).toContain('>Claude Code<');
    expect(out).toContain('>Hermes Agent<');
    expect(out).toMatch(/aria-label="Add Claude Code"/);
    expect(out).toMatch(/aria-label="Hermes Agent, connected"/);
  });
  it('is a row of Profile on hermes alone', () => {
    const pf = readFileSync(new URL('../web/src/Profile.tsx', import.meta.url), 'utf8');
    expect(pf.split('\n').find((l) => l.includes('label="Plugins"'))).toMatch(/p\.me\.agents &&/);
  });
});
