#!/usr/bin/env node
/*
 * A release that goes out in steps and goes back by itself (release.yml). Before, `wrangler deploy` put a new
 * commit on 100% of the traffic at once, and nothing went back when it broke.
 *
 * 1. The version that runs now is noted (wrangler deployments status).
 * 2. The new commit is uploaded as a version and given CANARY % of the traffic, the old one the rest. `--steps 10,50`
 *    (production) names the shares it is given, one after another; steps 2 and 3 are done for each.
 * 3. The new version is asked for directly (the Cloudflare-Workers-Version-Overrides header): /api/health must name
 *    the commit, and /, /api/health and the manifest must answer 200, ROUNDS times in a row. Any 5xx fails at once.
 *    With `--look`, it is then opened (and once more on 100%) on a phone and a laptop as someone signed out would (tools/iphone/signed-out.mjs),
 *    and its screens are kept in LOOK_DIR.
 * 4. Only then `wrangler deploy` puts it on 100% (and applies crons, queue consumers and routes, which a version
 *    upload does not), and the host is asked again, unpinned.
 * 5. If step 3 or 4 fails, the old version is put back on 100% and the script fails the release.
 *
 * `--drill` runs steps 1 to 3 and then fails on purpose, so the way back is proved on the real Worker
 * (.github/workflows/canary-drill.yml). Usage:
 *   node scripts/gradual.mjs --env staging --worker tiffin-staging --host https://staging.tiffin.club --sha <commit> [--steps 10,50] [--look] [--drill]
 * (no --env for production). It never touches the account's limits or billing.
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const CANARY = 10;
export const ROUNDS = 3;
export const TRIES = 12;
export const WAIT_MS = 10_000;
export const PATHS = ['/api/health', '/', '/manifest.webmanifest'];

/** The version on 100% now, or null when the Worker has none (its first deploy) or is split. */
export function liveVersion(status) {
  const v = status?.versions ?? [];
  return v.length === 1 && v[0].percentage === 100 ? v[0].version_id : null;
}

/** The id `wrangler versions upload` wrote to its output file (ND-JSON). */
export function uploadedVersion(ndjson) {
  for (const line of ndjson.split('\n').reverse()) {
    try { const e = JSON.parse(line); if (e.type === 'version-upload' && e.version_id) return e.version_id; } catch { /* not JSON */ }
  }
  return null;
}

/**
 * Asks `host` until it answers with `sha` and every path 200 for `rounds` rounds in a row. A 5xx anywhere fails at
 * once; a wrong commit or a 4xx counts as not yet, up to `tries` rounds.
 */
export async function probe(io, host, sha, headers = {}, { rounds = ROUNDS, tries = TRIES, wait = WAIT_MS } = {}) {
  let good = 0, last = '';
  for (let i = 0; i < tries; i++) {
    let ok = true;
    for (const p of PATHS) {
      const r = await io.get(host + p, headers);
      if (r.status >= 500) return { ok: false, why: `${p} answered ${r.status}` };
      if (r.status !== 200) { ok = false; last = `${p} answered ${r.status}`; break; }
      if (p === '/api/health' && r.json?.release !== sha) { ok = false; last = `health names ${r.json?.release ?? 'nothing'}, not ${sha}`; break; }
    }
    good = ok ? good + 1 : 0;
    if (good >= rounds) return { ok: true };
    await io.sleep(wait);
  }
  return { ok: false, why: last || 'no answer' };
}

/** The whole release. `io` runs wrangler, fetches and waits, so the steps can be tested without Cloudflare. */
export async function release(o, io) {
  const env = o.env ? ['--env', o.env] : [];
  const status = JSON.parse(io.wrangler(['deployments', 'status', '--json', ...env]) || 'null');
  const old = liveVersion(status);
  if (!old) {
    // A first deploy, or one left split by hand: nothing to share the traffic with, so it goes out whole and is checked.
    io.log(`no single live version: deploying ${o.sha} whole`);
    io.wrangler(['deploy', ...env, '--var', `RELEASE:${o.sha}`]);
    const p = await probe(io, o.host, o.sha, {}, o.timing);
    const seen = p.ok && o.look ? io.look(o.host, null, 100) : p;
    if (!seen.ok) throw new Error(`${o.host} did not come up on ${o.sha}: ${seen.why}`);
    return { outcome: 'released', old: null };
  }
  const fresh = io.upload(['versions', 'upload', ...env, '--var', `RELEASE:${o.sha}`, '--message', `release ${o.sha}`]);
  if (!fresh) throw new Error('wrangler versions upload named no version');
  const back = (why) => {
    io.log(`rolling back to ${old}: ${why}`);
    io.wrangler(['versions', 'deploy', `${old}@100%`, '--yes', ...env, '--message', `rollback from ${o.sha}: ${why}`.slice(0, 100)]);
    io.summary(`${o.host}: rolled back to \`${old}\` (${why})`);
  };
  const version = `${o.worker}="${fresh}"`;
  let pinned = { ok: false };
  for (const share of o.steps ?? [CANARY]) {
    io.wrangler(['versions', 'deploy', `${fresh}@${share}%`, `${old}@${100 - share}%`, '--yes', ...env, '--message', `canary ${o.sha}`]);
    io.summary(`${o.host}: canary \`${fresh}\` at ${share}%, \`${old}\` at ${100 - share}%`);
    pinned = await probe(io, o.host, o.sha, { 'Cloudflare-Workers-Version-Overrides': version }, o.timing);
    if (pinned.ok && o.look) pinned = io.look(o.host, version, share);
    if (!pinned.ok || o.drill) break;
  }
  if (o.drill) { back(pinned.ok ? 'drill: the canary passed and is sent back on purpose' : `drill: ${pinned.why}`); return { outcome: 'drilled', old, fresh, canary: pinned }; }
  if (!pinned.ok) { back(`canary failed: ${pinned.why}`); return { outcome: 'rolled-back', old, fresh, why: pinned.why }; }
  io.wrangler(['deploy', ...env, '--var', `RELEASE:${o.sha}`]);
  let whole = await probe(io, o.host, o.sha, {}, o.timing);
  if (whole.ok && o.look) whole = io.look(o.host, null, 100);
  if (!whole.ok) { back(`after the full deploy: ${whole.why}`); return { outcome: 'rolled-back', old, fresh, why: whole.why }; }
  io.summary(`${o.host}: \`${o.sha}\` on 100% after its canary passed`);
  return { outcome: 'released', old, fresh };
}

function args(argv) {
  const o = { env: '', worker: '', host: '', sha: '', drill: false, look: false, steps: [CANARY] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--drill') o.drill = true;
    else if (a === '--look') o.look = true;
    else if (a === '--steps') o.steps = argv[++i].split(',').map(Number);
    else if (['--env', '--worker', '--host', '--sha'].includes(a)) o[a.slice(2)] = argv[++i];
  }
  if (!o.worker || !o.host || !o.sha || !o.steps.every((n, i) => Number.isInteger(n) && n > (o.steps[i - 1] ?? 0) && n < 100)) throw new Error('usage: gradual.mjs [--env e] --worker w --host https://h --sha commit [--steps 10,50] [--look] [--drill]');
  return o;
}

const real = {
  wrangler: (a, extra = {}) => execFileSync('npx', ['wrangler', ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, ...extra } }),
  upload(a) {
    const out = join(mkdtempSync(join(tmpdir(), 'gradual-')), 'out.ndjson');
    real.wrangler(a, { WRANGLER_OUTPUT_FILE_PATH: out });
    return uploadedVersion(readFileSync(out, 'utf8'));
  },
  async get(url, headers) {
    try {
      const r = await fetch(url, { headers: { ...(url.endsWith('/api/health') ? { accept: 'application/json' } : {}), ...headers }, redirect: 'manual' });
      let json = null;
      if ((r.headers.get('content-type') ?? '').includes('json')) json = await r.json().catch(() => null); else await r.arrayBuffer();
      return { status: r.status, json };
    } catch { return { status: 0, json: null }; }
  },
  look(host, version, share) {
    try {
      const said = execFileSync('node', [join(import.meta.dirname, '../../tools/iphone/signed-out.mjs'), host, ...(version ? ['--version', version] : []), '--pages', '3', '--engine', 'chromium', '--out', join(process.env.LOOK_DIR ?? tmpdir(), String(share))], { encoding: 'utf8' });
      real.summary(said.trim());
      return { ok: true };
    } catch (e) { real.summary(String(e.stdout || e.message).trim()); return { ok: false, why: `its screens at ${share}% are not right` }; }
  },
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
  log: (l) => console.log(l),
  summary(l) { console.log(l); if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, l + '\n'); },
};

if (import.meta.url === `file://${process.argv[1]}`) {
  const o = args(process.argv.slice(2));
  const r = await release(o, real);
  console.log(JSON.stringify(r));
  if (r.outcome === 'rolled-back') { console.error(`::error::${o.host} was rolled back to ${r.old}: ${r.why}`); process.exit(1); }
  if (r.outcome === 'drilled') {
    // The drill proves both ways: the canary was reached on its own (it named the drill's commit), and the old version came back.
    if (!r.canary?.ok) { console.error(`::error::the drill's canary was not reached directly: ${r.canary?.why}`); process.exit(1); }
    // The drill passes only if the host now answers with the version it had before.
    const st = JSON.parse(real.wrangler(['deployments', 'status', '--json', ...(o.env ? ['--env', o.env] : [])]));
    if (liveVersion(st) !== r.old) { console.error(`::error::after the drill the live version is ${JSON.stringify(st?.versions)}, not ${r.old}`); process.exit(1); }
    real.summary(`drill: \`${r.old}\` is back on 100%`);
  }
}
