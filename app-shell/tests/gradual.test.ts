import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CANARY, liveVersion, release, uploadedVersion, type Answer, type Io } from '../scripts/gradual.mjs';

/*
 * A release goes out to a few first and goes back by itself (scripts/gradual.mjs, release.yml). These tests run the
 * script against a stand-in Cloudflare: the old version, a new one, and a host that answers as the version asked for.
 */
const OLD = 'v-old', NEW = 'v-new', SHA = 'abc123';
function cloud(health: (version: string) => Answer, other: (version: string) => number = () => 200) {
  const calls: string[][] = [];
  let split: Array<{ version_id: string; percentage: number }> = [{ version_id: OLD, percentage: 100 }];
  const io: Io = {
    wrangler(a) {
      calls.push(a);
      if (a[0] === 'deployments') return JSON.stringify({ versions: split });
      if (a[0] === 'versions' && a[1] === 'deploy') split = a.filter((x) => x.includes('@')).map((x) => ({ version_id: x.split('@')[0]!, percentage: Number(x.split('@')[1]!.replace('%', '')) }));
      if (a[0] === 'deploy') split = [{ version_id: 'v-full', percentage: 100 }];
      return '';
    },
    upload(a) { calls.push(a); return NEW; },
    async get(url, headers) {
      const pinned = /="([^"]+)"/.exec(headers['Cloudflare-Workers-Version-Overrides'] ?? '')?.[1];
      const v = pinned ?? (split.length === 1 ? split[0]!.version_id : OLD);
      return url.endsWith('/api/health') ? health(v) : { status: other(v), json: null };
    },
    sleep: async () => undefined, log: () => undefined, summary: () => undefined,
  };
  return { io, calls, live: () => split };
}
const good = (v: string): Answer => ({ status: 200, json: { release: v === OLD ? 'old-sha' : SHA } });
const o = { env: 'staging', worker: 'tiffin-staging', host: 'https://staging.tiffin.club', sha: SHA, timing: { wait: 0 } };

describe('a release', () => {
  it('goes to a few first, is asked for directly, and only then goes to everyone', async () => {
    const c = cloud(good);
    expect(await release(o, c.io)).toMatchObject({ outcome: 'released', old: OLD, fresh: NEW });
    const steps = c.calls.map((a) => a.slice(0, 2).join(' '));
    expect(steps).toEqual(['deployments status', 'versions upload', 'versions deploy', 'deploy --env']);
    expect(c.calls[2]).toEqual(expect.arrayContaining([`${NEW}@${CANARY}%`, `${OLD}@${100 - CANARY}%`]));
    expect(c.calls[1]).toEqual(expect.arrayContaining(['--var', `RELEASE:${SHA}`]));
  });
  it('goes back to the old version by itself when the new one answers 5xx, and never goes to everyone', async () => {
    const c = cloud((v) => (v === NEW ? { status: 500, json: null } : good(v)));
    expect(await release(o, c.io)).toMatchObject({ outcome: 'rolled-back', why: '/api/health answered 500' });
    expect(c.live()).toEqual([{ version_id: OLD, percentage: 100 }]);
    expect(c.calls.some((a) => a[0] === 'deploy')).toBe(false);
  });
  it('goes back when the new version does not name its commit, or a page of it fails', async () => {
    const wrong = cloud((v) => (v === NEW ? { status: 200, json: { release: 'other' } } : good(v)));
    expect((await release(o, wrong.io)).outcome).toBe('rolled-back');
    expect(wrong.live()).toEqual([{ version_id: OLD, percentage: 100 }]);
    const page = cloud(good, (v) => (v === NEW ? 502 : 200));
    expect(await release(o, page.io)).toMatchObject({ outcome: 'rolled-back', why: '/ answered 502' });
  });
  it('goes back when it breaks only once it is on 100%', async () => {
    const c = cloud((v) => (v === 'v-full' ? { status: 503, json: null } : good(v)));
    expect(await release(o, c.io)).toMatchObject({ outcome: 'rolled-back' });
    expect(c.live()).toEqual([{ version_id: OLD, percentage: 100 }]);
  });
  it('goes by the shares it is given, looked at on each and on the whole, and back at the first that is not right', async () => {
    const steps = { ...o, steps: [10, 50], look: true }, shares = (c: ReturnType<typeof cloud>) => c.calls.filter((a) => a[1] === 'deploy').map((a) => a.filter((x) => x.includes('@')).join(' '));
    const c = cloud(good), seen: unknown[] = [];
    c.io.look = (host, version, share) => { seen.push([version, share]); return { ok: true }; };
    expect(await release(steps, c.io)).toMatchObject({ outcome: 'released' });
    expect(shares(c)).toEqual([`${NEW}@10% ${OLD}@90%`, `${NEW}@50% ${OLD}@50%`]);
    expect(seen).toEqual([[`tiffin-staging="${NEW}"`, 10], [`tiffin-staging="${NEW}"`, 50], [null, 100]]);
    for (const at of [10, 50, 100]) {
      const d = cloud(good);
      d.io.look = (_h, _v, share) => (share === at ? { ok: false, why: 'blank' } : { ok: true });
      expect(await release(steps, d.io)).toMatchObject({ outcome: 'rolled-back', why: 'blank' });
      expect(d.live()).toEqual([{ version_id: OLD, percentage: 100 }]);
    }
  });
  it('in a drill, goes back even when the canary passed', async () => {
    const c = cloud(good);
    expect(await release({ ...o, drill: true }, c.io)).toMatchObject({ outcome: 'drilled', old: OLD });
    expect(c.live()).toEqual([{ version_id: OLD, percentage: 100 }]);
  });
  it('reads the live version and the uploaded one as wrangler writes them', () => {
    expect(liveVersion({ versions: [{ version_id: 'a', percentage: 100 }] })).toBe('a');
    expect(liveVersion({ versions: [{ version_id: 'a', percentage: 90 }, { version_id: 'b', percentage: 10 }] })).toBeNull();
    expect(uploadedVersion('{"type":"wrangler-session"}\n{"type":"version-upload","version_id":"v9","worker_name":"x"}\n')).toBe('v9');
  });
});

describe('the release workflow', () => {
  const release = readFileSync(new URL('../../.github/workflows/release.yml', import.meta.url), 'utf8');
  it('ships staging, production and hermes through the gradual script, never a bare deploy', () => {
    expect(release).toContain('node scripts/gradual.mjs ${{ env.TARGET == \'staging\' && \'--env staging --worker tiffin-staging\' || \'--worker tiffin-app --steps 10,50 --look\' }}');
    expect(release).toContain('node scripts/gradual.mjs --env hermes --worker tiffin-hermes --host https://hermes.tiffin.club');
    expect(release).not.toMatch(/^\s+(run: )?npx wrangler deploy (\$\{\{|--env hermes)/m);
  });
  it('writes secrets as a new version, which works after a rollback left the latest version off the traffic', () => {
    // 12-15: after the canary drill, `wrangler secret bulk` refused ("the latest version of your Worker isn't currently deployed").
    expect(release).not.toMatch(/npx wrangler secret bulk/);
    expect(release.match(/npx wrangler versions secret bulk/g)?.length).toBe(2);
  });
  it('notes a D1 bookmark before it migrates, so a migration can be undone', () => {
    const bookmark = release.indexOf('d1 time-travel info DB'), migrate = release.indexOf('d1 migrations apply DB');
    expect(bookmark).toBeGreaterThan(0);
    expect(bookmark).toBeLessThan(migrate);
  });
});

describe('a migration only adds', () => {
  // The old version keeps running beside the new one during a canary and after a rollback: a migration that drops or
  // renames would break it. A column or table is taken away only in a later release, once no live version reads it.
  it('drops and renames nothing after 0031', () => {
    const dir = new URL('../migrations/', import.meta.url);
    for (const f of readdirSync(dir).filter((f) => f.endsWith('.sql') && f > '0031')) {
      const sql = readFileSync(new URL(f, dir), 'utf8').replace(/--.*$/gm, '');
      expect(sql, f).not.toMatch(/\bDROP\s+(TABLE|COLUMN|INDEX|VIEW|TRIGGER)\b|\bRENAME\b/i);
    }
  });
});
