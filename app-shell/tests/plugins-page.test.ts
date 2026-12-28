import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { claudeFiles } from '../src/claude/serve.js';

/*
 * Profile → Plugins, on hermes.tiffin.club alone (owner 2026-12-21: "이 플러그인 페이지는 헤르메스.tiffin.club에만"):
 * tiffin's own plugins for the agents a person runs, each one line to run where the agent lives. Only what installs
 * for real is listed: the Hermes gateway (served at /hermes/…) and the Claude Code plugin (its installer served at /claude/install.sh).
 */
Object.assign(globalThis, { localStorage: { getItem: () => 'dark' }, matchMedia: () => ({ matches: false }), location: { origin: 'https://hermes.tiffin.club' } });
const ORIGIN = 'https://hermes.tiffin.club';
const HERMES = { PLACE: 'hermes' };
const VERSION = (JSON.parse(readFileSync(new URL('../../plugins/tiffin/.claude-plugin/plugin.json', import.meta.url), 'utf8')) as { version: string }).version;
const PUBLIC = 'https://github.com/tiffin-club/tiffin-plugin.git';
const tree = async (): Promise<{ version: string; files: Record<string, string> }> => (await claudeFiles(HERMES, '/claude/tree.json')!.json()) as never;

/*
 * The public repository tiffin-club/tiffin-plugin (owner 2026-12-22: what is installed is always up to date). hermes serves
 * it whole, as released; the repository's workflow copies it; Claude Code takes each commit as a new version.
 */
describe('the Claude Code plugin, served by hermes for the public repository', () => {
  it('is served on hermes and nowhere else, and nothing but the installer and the tree is', () => {
    for (const p of ['/claude/install.sh', '/claude/tree.json']) {
      expect(claudeFiles({}, p)).toBeNull();
      expect(claudeFiles(HERMES, p)?.status).toBe(200);
    }
    for (const p of ['/claude/', '/claude/../wrangler.toml', '/claude/toString', '/claude/files']) expect(claudeFiles(HERMES, p)).toBeNull();
  });
  it('is a marketplace of one plugin a host, each with every skill file of plugins/tiffin as it is', async () => {
    const { version, files } = await tree();
    expect(version).toBe(VERSION);
    const market = JSON.parse(files['.claude-plugin/marketplace.json']!) as { name: string; plugins: { name: string; source: string }[] };
    expect(market.name).toBe('tiffin');
    expect(market.plugins.map((p) => [p.name, p.source])).toEqual([['tiffin', './plugins/tiffin'], ['tiffin-hermes', './plugins/tiffin-hermes']]);
    const root = new URL('../../plugins/tiffin/', import.meta.url).pathname;
    const walk = (d: string): string[] => readdirSync(root + d).flatMap((n) => (statSync(root + d + n).isDirectory() ? walk(d + n + '/') : [d + n]));
    const skills = walk('skills/');
    expect(skills).toContain('skills/see-it-play/scripts/frames.mjs');
    for (const [name, host] of [['tiffin', 'staging'], ['tiffin-hermes', 'hermes']] as const) {
      for (const f of skills) expect(files[`plugins/${name}/${f}`], f).toBe(readFileSync(root + f, 'utf8'));
      expect(JSON.parse(files[`plugins/${name}/.claude-plugin/plugin.json`]!).name).toBe(name);
      expect(JSON.parse(files[`plugins/${name}/.mcp.json`]!)).toEqual({ mcpServers: { tiffin: { type: 'http', url: `https://${host}.tiffin.club/mcp`, headers: { 'X-Tiffin-Plugin': VERSION } } } });
    }
  });
  it('gives Claude Code no version, in the manifest or the entry, so every commit is one and none goes out unnoticed', async () => {
    const { files } = await tree();
    for (const [p, t] of Object.entries(files)) if (p.endsWith('plugin.json') || p.endsWith('marketplace.json')) expect(t, p).not.toMatch(/"version"/);
  });
  it('holds only paths a copy may write, and nothing internal: this one is read by anyone', async () => {
    const { files } = await tree();
    for (const [p, t] of Object.entries(files)) {
      expect(p).toMatch(/^(?:README\.md|install\.sh|\.claude-plugin\/marketplace\.json|plugins\/tiffin(?:-hermes)?\/[\w./-]+)$/);
      expect(p).not.toContain('..');
      expect(t, p).not.toMatch(/__TIFFIN|\bowner (?:\d|said|20)|\(#\d+\)|\bPR #?\d|C-Side|ReliOptic|\b(?:sk|tf|ghp)[-_]\w{8}/);
    }
  });
  it('is built from plugins/ as it is now', async () => {
    // @ts-expect-error a plain script, without types
    const { built } = await import('../scripts/claude-files.mjs');
    expect(readFileSync(new URL('../src/claude/files.ts', import.meta.url), 'utf8')).toBe(built());
  });
  it('is the one place this repository\'s own marketplace installs from too', () => {
    const market = JSON.parse(readFileSync(new URL('../../.claude-plugin/marketplace.json', import.meta.url), 'utf8')) as { plugins: { source: unknown }[] };
    expect(market.plugins.map((p) => p.source)).toEqual([{ source: 'git-subdir', url: PUBLIC, path: 'plugins/tiffin' }]);
  });
});

/** The installer run for real, with a stand-in `claude` that writes down what it was asked, on a home of its own. */
describe('the installer', () => {
  const run = async (which: 'hermes' | 'public', settings: object, listed = '') => {
    const home = mkdtempSync(join(tmpdir(), 'inst-')), bin = join(home, 'bin'), log = join(home, 'log');
    mkdirSync(bin); mkdirSync(join(home, '.claude'));
    writeFileSync(join(home, '.claude/settings.json'), JSON.stringify(settings));
    writeFileSync(join(bin, 'claude'), `#!/bin/sh\ncase "$*" in *list) printf '%s\\n' '${listed}'; exit;; esac\necho "$*" >> "${log}"\n`, { mode: 0o755 });
    writeFileSync(join(home, 'install.sh'), which === 'hermes' ? await claudeFiles(HERMES, '/claude/install.sh')!.text() : (await tree()).files['install.sh']!);
    const { CLAUDE_CONFIG_DIR: _, ...env } = process.env;
    const said = execFileSync('sh', [join(home, 'install.sh')], { encoding: 'utf8', env: { ...env, HOME: home, PATH: `${bin}:${process.env.PATH}` } });
    return { said, asked: readFileSync(log, 'utf8').trim().split('\n'), settings: JSON.parse(readFileSync(join(home, '.claude/settings.json'), 'utf8')) as object };
  };
  const source = { source: 'git', url: PUBLIC };
  it('installs from the public repository the plugin for its host, then lets go of the older copy', async () => {
    for (const [which, name] of [['hermes', 'tiffin-hermes'], ['public', 'tiffin']] as const) {
      const { asked } = await run(which, { extraKnownMarketplaces: { tiffin: { source } } });
      expect(asked).toEqual([`plugin marketplace add ${PUBLIC}`, 'plugin marketplace update tiffin', `plugin install ${name}@tiffin`, `plugin update ${name}@tiffin`, 'plugin uninstall tiffin@tiffin-hermes', 'plugin marketplace remove tiffin-hermes']);
    }
  });
  it('gives the marketplace named tiffin to the public repository where the private one held it, and keeps the plugin that came from it', async () => {
    const held = (url: string) => `  > tiffin@tiffin\n    Source: Git (${url})`, rest = ['plugin uninstall tiffin@tiffin-hermes', 'plugin marketplace remove tiffin-hermes'];
    const add = [`plugin marketplace add ${PUBLIC}`, 'plugin marketplace update tiffin'], put = (n: string) => [`plugin install ${n}@tiffin`, `plugin update ${n}@tiffin`];
    for (const url of ['https://github.com/tiffin-club/tiffin.git', 'tiffin-club/tiffin']) {
      expect((await run('public', {}, held(url))).asked).toEqual(['plugin marketplace remove tiffin', ...add, ...put('tiffin'), ...rest]);
      expect((await run('hermes', {}, held(url))).asked).toEqual(['plugin marketplace remove tiffin', ...add, ...put('tiffin-hermes'), 'plugin install tiffin@tiffin', ...rest]);
    }
    expect((await run('public', {}, held(PUBLIC))).asked).toEqual([...add, ...put('tiffin'), ...rest]);
  });
  it('turns on auto-update for tiffin alone, says so, and changes no other setting', async () => {
    const other = { model: 'opus', permissions: { allow: ['Bash(ls:*)'] }, extraKnownMarketplaces: { theirs: { source: { source: 'github', repo: 'a/b' } } } };
    const { said, settings } = await run('public', { ...other, extraKnownMarketplaces: { ...other.extraKnownMarketplaces, tiffin: { source } } });
    expect(settings).toEqual({ ...other, extraKnownMarketplaces: { ...other.extraKnownMarketplaces, tiffin: { source, autoUpdate: true } } });
    expect(said).toMatch(/Auto-update is on for the tiffin marketplace/);
  });
  it('says how to turn it on by hand where the settings do not hold the marketplace, and leaves them as they were', async () => {
    const { said, settings } = await run('public', { model: 'opus' });
    expect(settings).toEqual({ model: 'opus' });
    expect(said).toMatch(/Turn on auto-update in Claude Code: \/plugin, Marketplaces, tiffin/);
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
