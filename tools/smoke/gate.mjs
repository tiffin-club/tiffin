#!/usr/bin/env node
/*
 * The five gates, run here on a page of your own, with no model and no deploy (spec M11, 2026-12-16).
 *
 *   node tools/smoke/gate.mjs --html <file|-> [--shots <dir>] [--json <file>] [--repair]
 *   node tools/smoke/gate.mjs --url <https url> [--shots <dir>] [--json <file>] [--repair]
 *   node tools/smoke/gate.mjs --fixtures            the five pages the gates are held to (app-shell/tests/fixtures/gate/)
 *
 * Nothing here judges a page by itself: the page is played by C-Side's own box (cside/box/server.mjs, started here on a
 * free port, the same code the app's binding reaches) with the app's own look (lookAt, or smokeAt when the look does not
 * answer), and judged by the app's own verdictOf and oneLine (src/make/), bundled from source as they are. No copy of the
 * oracle is kept, so this cannot drift from what the app holds a page to.
 * --repair prints the one line the builder would be given; nothing calls a model.
 * Exit: 0 every gate passed, 1 a gate failed, 2 a gate had no eyes (or no browser here). G4 is unchecked until the
 * owner decides (spec §8-1), so a page that passes every judged gate exits 2 and says so.
 * --fixtures exits 0 when each fixture gets what it is expected to get (expected.json beside them), 1 otherwise.
 */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const APP = path.join(ROOT, 'app-shell');
export const FIXTURES = path.join(APP, 'tests/fixtures/gate');

/** Where `playwright` (or `playwright-core`) is found here: beside the repo, on NODE_PATH, or installed globally. */
export function findPlaywright() {
  const roots = [APP, ROOT, ...(process.env.NODE_PATH ?? '').split(path.delimiter).filter(Boolean).map((d) => path.join(d, 'x'))];
  try { roots.push(path.join(execSync('npm root -g', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(), 'x')); } catch { /* no npm */ }
  for (const r of roots) for (const name of ['playwright-core', 'playwright']) {
    try { return createRequire(r.endsWith('x') ? r : path.join(r, 'package.json')).resolve(name); } catch { /* next */ }
  }
  return null;
}

/** The app's own look and verdict, bundled from source (esbuild, as the app's build has it). */
async function oracle() {
  const esbuild = createRequire(path.join(APP, 'package.json'))('esbuild');
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'tiffin-gate-')), 'oracle.mjs');
  await esbuild.build({
    stdin: { contents: "export { lookAt, smokeAt, oneLine } from './critic.ts'; export { verdictOf } from './verdict.ts';", resolveDir: path.join(APP, 'src/make'), loader: 'ts' },
    bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error',
  });
  return import(pathToFileURL(out).href);
}

/** C-Side's box, started here: its `playwright-core` is the one found here. Resolves once it listens. */
async function box(pw) {
  const hook = path.join(path.dirname(fileURLToPath(import.meta.url)), 'resolve-playwright.mjs');
  const port = 20000 + Math.floor(Math.random() * 20000);
  const child = spawn(process.execPath, ['--import', pathToFileURL(hook).href, path.join(ROOT, 'cside/box/server.mjs')], { env: { ...process.env, PORT: String(port), TIFFIN_PLAYWRIGHT: pw }, stdio: ['ignore', 'pipe', 'pipe'] });
  let said = '';
  await new Promise((ok, no) => {
    const t = setTimeout(() => no(new Error('the box did not start: ' + said.slice(0, 300))), 20_000);
    const hear = (b) => { said += b; if (said.includes('listening')) { clearTimeout(t); ok(); } };
    child.stdout.on('data', hear); child.stderr.on('data', hear);
    child.on('exit', (c) => { clearTimeout(t); no(new Error(`the box stopped (${c}): ${said.slice(0, 300)}`)); });
  });
  child.removeAllListeners('exit');
  // The app reaches the box at https://cside/…; here it listens on this machine.
  const CSIDE = { fetch: (u, init) => fetch(`http://127.0.0.1:${port}${new URL(u).pathname}`, init) };
  return { CSIDE, stop: () => child.kill('SIGTERM') };
}

/** Plays the page and judges it. A session holds one box for every page it is asked to judge. */
export async function session() {
  const pw = findPlaywright();
  if (!pw) return null;
  const [o, b] = await Promise.all([oracle(), box(pw)]);
  return {
    async judge(html, name = 'page') {
      const env = { CSIDE: b.CSIDE };
      const look = (await o.lookAt(env, 'gate-' + name, html)) ?? (await o.smokeAt(env, 'gate-' + name, html));
      const gates = o.verdictOf({ html, look });
      return { page: name, gates: { g1: gates.g1, g2: gates.g2, g3: gates.g3, g4: gates.g4, g5: gates.g5 }, says: gates.says, defects: [...new Set((look?.defects ?? []).map((d) => d.kind))], asked: look?.asked ?? [], smoke: !!look?.smoke, repair: look ? o.oneLine(look) : null, shots: { before: { ...(look?.front ? { front: look.front } : {}), ...(look?.back ? { back: look.back } : {}) } } };
    },
    stop: b.stop,
  };
}

export const exitOf = (gates) => (Object.values(gates).includes('fail') ? 1 : Object.values(gates).includes('unchecked') ? 2 : 0);
const mark = (v) => (v === 'pass' ? '✓' : v === 'fail' ? '✗' : '·');

async function main(argv) {
  const arg = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
  const s = await session();
  if (!s) { console.error('gate: no Playwright here. Install it (npm i -g playwright, then npx playwright install chromium), or set NODE_PATH to where it is.'); return 2; }
  try {
    if (argv.includes('--fixtures')) {
      const expected = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'expected.json'), 'utf8'));
      let bad = 0;
      for (const [file, want] of Object.entries(expected)) {
        const r = await s.judge(fs.readFileSync(path.join(FIXTURES, file), 'utf8'), file.replace(/\.html$/, ''));
        const miss = Object.entries(want).filter(([g, v]) => r.gates[g] !== v);
        if (miss.length) bad++;
        console.log(`${miss.length ? 'MISS' : 'ok  '} ${file.padEnd(18)} ${Object.entries(r.gates).map(([g, v]) => `${g.toUpperCase()}${mark(v)}`).join(' ')}${miss.length ? `  wanted ${miss.map(([g, v]) => `${g}=${v}`).join(' ')}` : ''}`);
        for (const line of r.says) console.log(`       ${line.slice(0, 160)}`);
      }
      console.log(bad ? `gate:fixtures: ${bad} of ${Object.keys(expected).length} missed` : `gate:fixtures: all ${Object.keys(expected).length} as expected`);
      return bad ? 1 : 0;
    }
    const file = arg('--html'), url = arg('--url');
    const html = file === '-' ? fs.readFileSync(0, 'utf8') : file ? fs.readFileSync(file, 'utf8') : url ? await (await fetch(url)).text() : null;
    if (!html) { console.error('gate: give --html <file|-> or --url <https url>'); return 2; }
    const r = await s.judge(html, path.basename(file ?? url ?? 'page').replace(/\.html$/, ''));
    console.log(Object.entries(r.gates).map(([g, v]) => `${g.toUpperCase()} ${mark(v)} ${v}`).join('\n'));
    for (const line of r.says) console.log('  ' + line);
    if (r.smoke) console.log('  (only the smoke answered: G3 and G5 are not measured)');
    if (argv.includes('--repair')) console.log(r.repair ? `repair: ${r.repair}` : 'repair: nothing to repair');
    const shots = arg('--shots');
    if (shots) {
      fs.mkdirSync(shots, { recursive: true });
      for (const face of ['front', 'back']) if (r.shots.before[face]) fs.writeFileSync(path.join(shots, `before-${face}.jpg`), Buffer.from(r.shots.before[face], 'base64'));
      console.log(`shots: ${shots}/before-{front,back}.jpg (390×844 at dpr 2)`);
    }
    const json = arg('--json');
    if (json) fs.writeFileSync(json, JSON.stringify(r, null, 2));
    return exitOf(r.gates);
  } finally { s.stop(); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(await main(process.argv.slice(2)));
