import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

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

  it('Hermes has no clock of its own: staging keeps the pages of every place', () => {
    expect(env('hermes')).toMatch(/^triggers = \{ crons = \[\] \}/m);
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

describe('a staging release is looked at on every iPhone class', () => {
  // Owner 12-10: the sessions kept ending with "check it on your phone". The release checks, and shows the screens.
  const at = release.indexOf('\n  iphone:');
  const job = at < 0 ? '' : release.slice(at);

  it('runs after the release job, for staging only, on main', () => {
    expect(at).toBeGreaterThan(0);
    expect(job).toMatch(/needs: release/);
    expect(job).toMatch(/inputs\.target == 'staging'/);
    expect(job).toMatch(/github\.ref == 'refs\/heads\/main'/);
  });

  it('opens staging with PWA Stage on every screen class, light and dark', () => {
    expect(job).toMatch(/repository: ReliOptic\/pwa-stage/);
    expect(job).toContain('--device all');
    expect(job).toContain('https://staging.tiffin.club');
    expect(job).toContain('for mode in light dark');
    expect(job).toContain('--appearance "$mode"');
  });

  it('looks again in WebKit, and a failed Chromium pass does not skip it', () => {
    const step = job.indexOf('- name: Staging in WebKit');
    expect(step).toBeGreaterThan(job.indexOf('- name: Staging on every iPhone class'));
    const body = job.slice(step, job.indexOf('- uses:', step));
    expect(body).toContain('npm run pwa:webkit');
    expect(body).toContain('--device all');
    expect(body).toMatch(/if: \$\{\{ !cancelled\(\) \}\}/);
  });

  it('also opens the iPhone Duo, cover and inner, in both engines (`all` is one phone per class and leaves it out)', () => {
    const duo = '--device iphone-duo-folded,iphone-duo-unfolded';
    for (const [name, run, out] of [['Staging on iPhone Duo', 'npm run pwa:check', 'iphone/duo-$mode'], ['Staging on iPhone Duo in WebKit', 'npm run pwa:webkit', 'iphone/duo-webkit-$mode']] as const) {
      const step = job.indexOf(`- name: ${name}\n`);
      expect(step, name).toBeGreaterThan(0);
      const body = job.slice(step, job.indexOf('\n      - ', step + 10));
      expect(body).toContain(run);
      expect(body).toContain(duo);
      expect(body).toContain(out);
      expect(body).toContain('for mode in light dark');
      expect(body).toMatch(/if: \$\{\{ !cancelled\(\) \}\}/);
    }
  });

  it('opens the iPhone Duo inner display stood upright too, 669x951 (owner 12-11: many people hold it that way)', () => {
    const step = job.indexOf('- name: Staging on iPhone Duo, stood upright\n');
    expect(step).toBeGreaterThan(0);
    const body = job.slice(step, job.indexOf('\n      - ', step + 10));
    expect(body).toContain('npm run pwa:check');
    expect(body).toContain('--device iphone-duo-unfolded --orientation landscape');
    expect(body).toContain('iphone/duo-upright-$mode');
    expect(body).toContain('for mode in light dark');
    expect(body).toMatch(/if: \$\{\{ !cancelled\(\) \}\}/);
  });

  it('keeps the screens and the report even when a check fails', () => {
    const upload = job.slice(job.indexOf('actions/upload-artifact'));
    expect(upload).toMatch(/if: always\(\)/);
    expect(upload).toMatch(/path: iphone/);
  });

  it('is not an npm step of the release gate, which the PR must repeat', () => {
    expect(job).not.toMatch(/^\s+- run: npm /m);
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
