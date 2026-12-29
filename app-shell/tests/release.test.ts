import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { appOf } from '../src/app.js';
import { d1 } from './d1.js';

/*
 * Staging and Hermes ship together ("헤르메스는 항상 스테이징하고 연동돼야"). hermes.tiffin.club is the
 * owner's space on the staging twin: the same commit, on staging's data. Every way staging goes out takes Hermes with
 * it, and a release that leaves Hermes behind fails.
 */
const root = new URL('../../', import.meta.url);
const read = (p: string): string => readFileSync(new URL(p, root), 'utf8');
const release = read('.github/workflows/release.yml');
const toml = read('app-shell/wrangler.toml');
const scripts = (JSON.parse(read('app-shell/package.json')) as { scripts: Record<string, string> }).scripts;

/** The lines of one [env.x] section of wrangler.toml, its sub-tables included. */
function env(name: string): string {
  const from = toml.indexOf(`[env.${name}]`);
  const next = toml.slice(from + 1).search(/^\[env\.(?!\w+\.)\w+\]/m);
  return next < 0 ? toml.slice(from) : toml.slice(from, from + 1 + next);
}
const pick = (s: string, re: RegExp): string | undefined => s.match(re)?.[1];

describe('staging and Hermes ship together', () => {
  it('the release deploys Hermes on every staging release, after staging, from the same commit', () => {
    const staging = release.indexOf("node scripts/gradual.mjs ${{ env.TARGET == 'staging' && '--env staging --worker tiffin-staging'");
    const step = release.indexOf('- name: hermes.tiffin.club with staging');
    expect(staging).toBeGreaterThan(0);
    expect(step).toBeGreaterThan(staging);
    const body = release.slice(step, release.indexOf('- name:', step + 1));
    expect(body).toMatch(/if: env\.TARGET == 'staging'/);
    expect(body).toContain('node scripts/gradual.mjs --env hermes --worker tiffin-hermes --host https://hermes.tiffin.club --sha $(git rev-parse HEAD)');
  });

  it('a release whose Hermes does not answer with the commit fails, as staging does', () => {
    const step = release.indexOf('- name: hermes.tiffin.club with staging');
    const body = release.slice(step, release.indexOf('- name:', step + 1));
    expect(body).toMatch(/\[ "\$GOT" = "\$SHA" \] \|\| \{ echo "::error::[^"]*"; exit 1; \}/);
    expect(body).not.toContain('::warning::hermes');
  });

  it('Hermes runs on staging data: the same database and bucket', () => {
    const s = env('staging'), h = env('hermes');
    expect(pick(h, /database_id = "([^"]+)"/)).toBe(pick(s, /database_id = "([^"]+)"/));
    expect(pick(h, /bucket_name = "([^"]+)"/)).toBe(pick(s, /bucket_name = "([^"]+)"/));
  });

  it('Hermes declares no migrations and the release never migrates Hermes: staging alone owns the shared database', () => {
    expect(env('hermes')).not.toMatch(/migrations_dir/);
    for (const s of [release, ...Object.values(scripts)]) expect(s).not.toMatch(/d1 migrations apply[^\n]*--env hermes/);
    // One line for both targets: staging with --env staging, production without.
    expect(release.match(/d1 migrations apply DB --remote[^\n]*/g)).toEqual(["d1 migrations apply DB --remote ${{ env.TARGET == 'staging' && '--env staging' || '' }}"]);
  });

  it("the seller of memberships is its sandbox: staging and Hermes are given its settings, and production never", () => {
    const at = (name: string): string => { const i = release.indexOf('- name: ' + name); return release.slice(i, release.indexOf('- name:', i + 1)); };
    for (const n of ['POLAR_ACCESS_TOKEN', 'POLAR_WEBHOOK_SECRET', 'POLAR_PRODUCTS']) {
      expect(at('Worker secrets')).toContain(`${n}: \${{ env.TARGET == 'staging' && secrets.${n} || '' }}`);
      expect(at('hermes.tiffin.club with staging')).toContain(`${n}: \${{ secrets.${n} }}`);
      expect(release.match(new RegExp(`secrets\\.${n}`, 'g'))).toHaveLength(2);
    }
  });

  it('the home page goes out on its own: promoting the app never deploys it', () => {
    expect(release).not.toMatch(/holding/);
    const home = read('.github/workflows/home.yml');
    expect(home).toMatch(/^on:\n {2}workflow_dispatch:\npermissions:/m);
    expect(home).toMatch(/working-directory: holding[\s\S]*node --test tests\/\*[\s\S]*wrangler@4 deploy/);
  });

  it('production and staging run the core, and Hermes alone the whole (src/core.ts, src/worker.ts)', () => {
    expect(toml.slice(0, toml.indexOf('['))).toMatch(/^main = "src\/core\.ts"$/m);
    expect(env('staging')).not.toMatch(/^main = /m);
    expect(env('hermes')).toMatch(/^main = "src\/worker\.ts"$/m);
  });

  it("Hermes's clock does its own work alone, and never at staging's minutes: staging keeps the data the two share", async () => {
    expect(env('staging')).toMatch(/^triggers = \{ crons = \["\*\/30 \* \* \* \*"\] \}/m);
    expect(env('hermes')).toMatch(/^triggers = \{ crons = \["15,45 \* \* \* \*"\] \}/m);
    const done: string[] = [], { worker } = appOf({ clock: () => { done.push('its own'); } }), sent: unknown[] = [];
    const env_ = { PLACE: 'hermes', DB: d1().db, RUNS: { send: async (m: unknown) => { sent.push(m); } }, ASSETS: {} } as never, waits: unknown[] = [];
    await worker.scheduled({} as never, env_, { waitUntil: (p: unknown) => waits.push(p) } as never);
    expect([done, sent, waits]).toEqual([['its own'], [], []]);
  });

  it('a hand deploy of staging takes Hermes too', () => {
    const deploys = Object.entries(scripts).filter(([, s]) => /--env staging/.test(s) && /wrangler deploy/.test(s));
    expect(deploys.length).toBeGreaterThan(0);
    for (const [name, s] of deploys) expect(s, name).toMatch(/wrangler deploy --env hermes/);
    for (const [name, s] of Object.entries(scripts)) if (/wrangler deploy --env hermes/.test(s)) expect(s, name).toMatch(/--env staging/);
  });
});

describe('a PR is checked as the release checks it', () => {
  // #91 passed its PR and stopped the staging release at the typecheck: the PR now runs what the release runs before it deploys.
  it('every check, test and build the release runs, the PR runs too', () => {
    const pr = read('.github/workflows/pr.yml');
    const app = pr.slice(pr.indexOf('\n  app:'));
    expect(app).toContain('working-directory: app-shell');
    // Every npm step the release runs, whatever is added later, not a list kept here.
    const gate = [...release.matchAll(/^\s+- run: (npm .+)$/gm)].map((m) => m[1]!.trim());
    expect(gate).toEqual(expect.arrayContaining(['npm ci', 'npm run check', 'npm test', 'npm run build']));
    for (const run of gate) expect(app).toContain('- run: ' + run);
  });
});

/** One job of the release, by its key; '' when there is none. */
const jobOf = (name: string): string => release.match(new RegExp(`^  ${name}:\\n([\\s\\S]*?)(?=^  [#\\w]|(?![\\s\\S]))`, 'm'))?.[1] ?? '';
/** One step of a job, by its name, to where the next step (or its comment) begins. */
const stepOf = (job: string, name: string): string => {
  const at = job.indexOf(`- name: ${name}\n`);
  return at < 0 ? '' : job.slice(at).split(/\n {6}[-#] /)[0]!;
};
const PHONE_JOBS = ['iphone', 'iphone-webkit', 'keyboard', 'signed-out'];

describe('a staging release is looked at on every iPhone class', () => {
  // Owner 12-10: the sessions kept ending with "check it on your phone". The release checks, and shows the screens.
  const job = jobOf('iphone'), webkit = jobOf('iphone-webkit');

  it('runs after the release job, for staging only, on main', () => {
    for (const name of PHONE_JOBS) {
      expect(jobOf(name), name).toMatch(/needs: release/);
      expect(jobOf(name), name).toMatch(/inputs\.target == 'staging'/);
      expect(jobOf(name), name).toMatch(/github\.ref == 'refs\/heads\/main'/);
    }
  });

  it('opens staging with PWA Stage on every screen class, light and dark', () => {
    expect(job).toMatch(/repository: ReliOptic\/pwa-stage/);
    expect(job).toContain('mode: [light, dark]');
    expect(job).toContain('screens: [classes, duo]');
    const body = stepOf(job, 'Staging on every iPhone class');
    expect(body).toContain('npm run pwa:check --silent -- https://staging.tiffin.club --device all --appearance "$mode"');
    expect(body).toMatch(/if: matrix\.screens == 'classes'/);
  });

  it('looks again in WebKit, on its own runner: a failed Chromium pass does not skip it', () => {
    const body = stepOf(webkit, 'Staging in WebKit');
    expect(body).toContain('npm run pwa:webkit');
    expect(body).toContain('--device all');
    expect(body).toContain('for mode in light dark');
    // The first screen of a new browser is the sign-in, which Chromium's pass sees; this one looks at the Lounge.
    expect(webkit.match(/pwa:webkit --silent -- 'https:\/\/staging\.tiffin\.club\/\?at=lounge' --device/g)).toHaveLength(2);
    expect(webkit).toContain('blank.mjs iphone/webkit-light iphone/webkit-dark iphone/duo-webkit-light iphone/duo-webkit-dark');
  });

  it('also opens the iPhone Duo, cover and inner, in both engines (`all` is one phone per class and leaves it out)', () => {
    for (const [where, name, run, out] of [[job, 'Staging on iPhone Duo', 'npm run pwa:check', 'iphone/duo-$mode'], [webkit, 'Staging on iPhone Duo in WebKit', 'npm run pwa:webkit', 'iphone/duo-webkit-$mode']] as const) {
      const body = stepOf(where, name);
      expect(body, name).toContain(run);
      expect(body).toContain('--device iphone-duo-folded,iphone-duo-unfolded');
      expect(body).toContain(out);
      expect(body).toMatch(/if: \$\{\{ !cancelled\(\)/);
    }
    expect(stepOf(job, 'Staging on iPhone Duo')).toMatch(/matrix\.screens == 'duo'/);
  });

  it('opens the iPhone Duo inner display stood upright too, 669x951 (owner 12-11: many people hold it that way)', () => {
    const body = stepOf(job, 'Staging on iPhone Duo, stood upright');
    expect(body).toContain('npm run pwa:check');
    expect(body).toContain('--device iphone-duo-unfolded --orientation landscape');
    expect(body).toContain('iphone/duo-upright-$mode');
    expect(body).toMatch(/if: \$\{\{ !cancelled\(\) && matrix\.screens == 'duo' \}\}/);
  });

  it('keeps the screens and the report even when a check fails', () => {
    for (const name of PHONE_JOBS) expect(jobOf(name).slice(jobOf(name).indexOf('actions/upload-artifact')), name).toMatch(/if: always\(\)/);
    // Artifact names are one per runner: two runners that upload the same name fail (upload-artifact v4).
    expect(job).toContain('name: iphone-screens-${{ matrix.screens }}-${{ matrix.mode }}');
  });

  it('is not an npm step of the release gate, which the PR must repeat', () => {
    for (const name of PHONE_JOBS) expect(jobOf(name), name).not.toMatch(/^\s+- run: npm /m);
  });
});

/*
 * 2026-12-22: `iphone` was red or cut off on release after release and no merge was at fault. The Lounge's first page draws 3D, a runner has
 * no GPU, and a phone then takes 40 to 60 s: all of them one after another passed 20 minutes, and a read past 8 s was called a dead page.
 * Apart from that, WebKit's libraries came from apt at 20 KB/s and spent the 20 minutes by themselves.
 */
describe('the phone checks finish on a runner with no GPU, and still fail what is broken', () => {
  it('no phone job waits for another, and one that fails does not stop the rest', () => {
    for (const name of PHONE_JOBS) {
      expect(jobOf(name), name).toMatch(/^    needs: release$/m);
      expect(jobOf(name), name).toMatch(/^    timeout-minutes: 20$/m);
      expect(jobOf(name), name).not.toMatch(/continue-on-error/);
    }
    expect(jobOf('iphone')).toMatch(/fail-fast: false/);
  });

  it('WebKit comes in Playwright\'s own image, never by apt, and every job runs the Playwright that image is for', () => {
    expect(release).not.toMatch(/install[^\n]*webkit/);
    const images = PHONE_JOBS.map((n) => jobOf(n).match(/^    container: mcr\.microsoft\.com\/playwright:v([\d.]+)-noble$/m)?.[1]);
    expect(images[0]).toBeUndefined();
    expect(new Set(images.slice(1)).size).toBe(1);
    expect(images[1]).toBeDefined();
    for (const name of ['keyboard', 'signed-out']) expect(jobOf(name), name).toContain(`playwright-core@${images[1]}`);
  });

  it('PWA Stage is run at a named commit, the same in both engines', () => {
    expect(release).toMatch(/^  PWA_STAGE_REF: [0-9a-f]{40}$/m);
    // Not one from before every step of the check had a minute: a heavy first work failed every release (12-23).
    expect(release).not.toMatch(/PWA_STAGE_REF: (82be4c8|35e3826)/);
    for (const name of ['iphone', 'iphone-webkit']) expect(jobOf(name), name).toContain('ref: ${{ env.PWA_STAGE_REF }}');
  });
});

describe('the house share per person', () => {
  it('is lifted on staging and Hermes in config, and never on production', () => {
    expect(env('staging')).toMatch(/^vars = \{[^}]*HOUSE_UNLIMITED = "\*"/m);
    expect(env('hermes')).toMatch(/^vars = \{[^}]*HOUSE_UNLIMITED = "\*"/m);
    expect(toml.slice(0, toml.indexOf('[env.staging]'))).not.toContain('HOUSE_UNLIMITED = ');
  });
});

/*
 * The play end to end (tests/play.e2e.mjs) was in no CI job: it failed for days on stale gestures and nobody saw it
 * (2026-12-15). It is now a gate of every release: a page that does not play, hold, turn or answer the talk in a real
 * browser does not ship, and Hermes goes with staging only after it.
 */
describe('a page plays in a real browser before a release ships', () => {
  const step = release.indexOf('- name: A page plays end to end');
  const body = release.slice(step, release.indexOf('- name:', step + 1));
  it('runs the play end to end after the build and before anything is migrated or deployed', () => {
    expect(step).toBeGreaterThan(release.indexOf('- run: npm run build'));
    expect(step).toBeLessThan(release.indexOf('- name: Migrate the target\'s database'));
    expect(step).toBeLessThan(release.indexOf('- name: Deploy'));
    expect(body).toContain('node tests/play.e2e.mjs');
  });
  it('is a gate: never allowed to fail', () => {
    expect(body).not.toMatch(/continue-on-error|\|\| true/);
  });
});

describe('a change to the release checks releases', () => {
  // d2ef35b's keyboard job failed; its fix (#605) touched only tools/iphone/, so no release ran again and staging stayed
  // on a red run. Every path the release's own checks read from main starts a release when it changes.
  it('the push paths hold every folder a release job runs from', () => {
    const paths = release.match(/^\s+paths: \[(.*)\]$/m)?.[1] ?? '';
    for (const p of ['app-shell/**', 'tools/iphone/**', '.github/workflows/release.yml']) expect(paths).toContain(`'${p}'`);
  });
});
