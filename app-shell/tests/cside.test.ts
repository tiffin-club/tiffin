import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SCRIPT_HOSTS } from '../src/play/serve.js';
import { seeWords } from '../src/make/see.js';

/*
 * C-Side, the browser tiffin brought from Campsite (cside/): a box reached only through the app's binding, staging only,
 * running tiffin's own page code. These hold the copy in step with tiffin, as Campsite's tests/cside.test.ts held its own.
 */
const at = (p: string): string => readFileSync(new URL('../../cside/' + p, import.meta.url), 'utf8');

describe('C-Side, the box that reads a site as it is drawn', () => {
  it('has no address of its own: no route, no workers.dev, no preview', () => {
    const toml = at('wrangler.toml');
    expect(toml).toMatch(/^workers_dev = false$/m);
    expect(toml).toMatch(/^preview_urls = false$/m);
    expect(toml).not.toMatch(/routes|custom_domain/);
  });

  it('lets a page it measures load scripts only from the hosts a page may load them from when it plays', async () => {
    const page = await import('../../cside/box/page.mjs') as { SCRIPT_HOSTS: string[] };
    expect([...page.SCRIPT_HOSTS].sort()).toEqual([...SCRIPT_HOSTS].sort());
  });

  it('takes nothing secret into the box: no env vars, and only POST /load or /captions to a box it names', () => {
    const src = at('src/index.ts');
    expect(src).toContain('override envVars = {};');
    expect(src).toMatch(/path !== '\/load' && path !== '\/captions'/);
    expect(src).not.toMatch(/env\.[A-Z_]+(?<!CSIDE)\b/);
  });

  it('carries in its image every module the box imports: a box that cannot start gives every make nothing, in silence', () => {
    const docker = at('box/Dockerfile'), copied = new Set<string>();
    for (const m of docker.matchAll(/^COPY (?!--from)(.+) \.\/$/gm)) for (const f of m[1]!.split(/\s+/)) copied.add(f);
    const has = (f: string): boolean => copied.has(f) || [...copied].some((c) => c.includes('*') && new RegExp('^' + c.replace(/\./g, '\\.').replace(/\*/g, '[^/]*') + '$').test(f));
    const seen = new Set<string>(), todo = ['server.mjs'];
    while (todo.length) {
      const f = todo.pop()!;
      if (seen.has(f)) continue;
      seen.add(f);
      expect(has(f), `${f} is imported by the box but not copied into its image`).toBe(true);
      for (const m of at('box/' + f).matchAll(/from '\.\/([\w.-]+\.mjs)'/g)) todo.push(m[1]!);
    }
    expect(seen.has('pictures.mjs')).toBe(true);
  });

  it('reads an article once its words stop changing: an advertisement\'s network that never goes quiet does not hold it', async () => {
    const { webSettled } = await import('../../cside/box/settle.mjs') as { webSettled: (o: { now: number; quietSince: number; sameSince: number; size: number; words: boolean }) => boolean };
    // Measured 12-09 on 40 live articles: 31 waited out the 5 s cap, their words the same as at 0.75 s.
    const busy = { now: 2000, quietSince: 2000, sameSince: 1200, size: 4000 };
    expect(webSettled({ ...busy, words: true })).toBe(true);
    expect(webSettled({ ...busy, words: false })).toBe(false);
    expect(webSettled({ ...busy, sameSince: 1400, words: true })).toBe(false);
    expect(webSettled({ ...busy, size: 0, words: true })).toBe(false);
    // A page filled in by scripts (scores, tables) still waits for its network, as before.
    expect(webSettled({ now: 2000, quietSince: 1400, sameSince: 1200, size: 4000, words: false })).toBe(true);
    expect(at('box/server.mjs')).toMatch(/await settle\(page, [^;]*l\.settle === 'words'\)/);
  });

  it('gives up opening a site that does not answer in 8 s, so one silent host no longer holds every article read with it', async () => {
    let sent: { loads: { settle?: string; openMs?: number }[] } | undefined;
    const env = { CSIDE: { fetch: async (_u: string, init?: RequestInit) => { sent = JSON.parse(String(init?.body)); return Response.json({ outs: [] }); } } };
    await seeWords(env as never, 'run_x', [{ url: 'https://a.example/1', from: 'https://a.example/rss' }]);
    expect(sent?.loads[0]).toMatchObject({ settle: 'words', openMs: 8000 });
    expect(at('box/server.mjs')).toMatch(/timeout: Math\.min\(15_000, Math\.max\(3000, \+l\.openMs \|\| 15_000\)\)/);
  });
});

