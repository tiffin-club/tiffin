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

  it('says what code or data the page reached for, let through or blocked, so a page waiting on a site is seen (G1); fonts and pictures are its look', () => {
    const src = at('box/server.mjs');
    // Logged before the route decides, so what the work net aborts is in the log too; data:, blob: and about: are the page's own.
    expect(src).toMatch(/let ok = u\.startsWith\('data:'\)[^\n]*\n\s*if \(!ok && asked\.size < 30 && \['script', 'fetch', 'xhr', 'websocket'\]\.includes\(type\)\) asked\.add\(u\.slice\(0, 300\)\);/);
    expect(src).toMatch(/return \{ ok: true, [^}]*errors, asked: \[\.\.\.asked\] \};/);
    expect(src).toMatch(/return \{ ok: false, [^}]*errors, asked: \[\.\.\.asked\] \};/);
  });

  it('gives up opening a site that does not answer in 8 s, so one silent host no longer holds every article read with it', async () => {
    let sent: { loads: { settle?: string; openMs?: number }[] } | undefined;
    const env = { CSIDE: { fetch: async (_u: string, init?: RequestInit) => { sent = JSON.parse(String(init?.body)); return Response.json({ outs: [] }); } } };
    await seeWords(env as never, 'run_x', [{ url: 'https://a.example/1', from: 'https://a.example/rss' }]);
    expect(sent?.loads[0]).toMatchObject({ settle: 'words', openMs: 8000 });
    expect(at('box/server.mjs')).toMatch(/timeout: Math\.min\(15_000, Math\.max\(3000, \+l\.openMs \|\| 15_000\)\)/);
  });
});


describe('C-Side boxes cannot run away (issue #546: 82 requests kept the boxes up for 200 hours on 12-14)', () => {
  it('lands every box name on one of three boxes, the same one for the same name', async () => {
    const { poolOf, POOL } = await import('../../cside/src/pool.js');
    expect(POOL).toBe(3);
    const names = Array.from({ length: 200 }, (_, i) => `run_${i}`).concat(['covers', 'pub-g_1', 'hermes-g_1', 'look-run_9']);
    const boxes = new Set(names.map((n) => poolOf(n)));
    expect([...boxes].sort()).toEqual(['cside-0', 'cside-1', 'cside-2']);
    expect(poolOf('look-run_9')).toBe(poolOf('look-run_9'));
    expect(at('src/index.ts')).toMatch(/getContainer\(env\.CSIDE, poolOf\(name\)\)/);
    expect(at('wrangler.toml')).toMatch(/^max_instances = 3$/m);
  });

  it('kills a box whose load times out or throws, unless another load is still on it', async () => {
    const { Guard } = await import('../../cside/src/pool.js');
    let killed = 0;
    const g = new Guard(async () => { killed++; }, 30);
    const never = () => new Promise<Response>(() => undefined);
    await expect(g.run(never)).rejects.toThrow(/timeout/);
    expect(killed).toBe(1);
    await expect(g.run(async () => { throw new Error('port not ready'); })).rejects.toThrow('port not ready');
    expect(killed).toBe(2);
    await expect(g.run(async () => new Response('ok'))).resolves.toBeInstanceOf(Response);
    expect(killed).toBe(2);
    // Two loads on one box: the one that fails leaves the box to the other, and its sleep.
    let finish!: () => void;
    const other = g.run(() => new Promise<string>((ok) => { finish = () => ok('done'); }));
    await expect(g.run(async () => { throw new Error('bad page'); })).rejects.toThrow();
    expect(killed).toBe(2);
    finish(); await expect(other).resolves.toBe('done');
    expect(g.busy).toBe(0);
  });

  it('leaves a box to its sleep when the app gives up its load: the next look finds it warm (C-Side 413 fix, M5)', async () => {
    const { Guard } = await import('../../cside/src/pool.js');
    let killed = 0;
    const g = new Guard(async () => { killed++; }, 1000);
    const gone = new AbortController();
    const p = g.run(() => new Promise<Response>(() => undefined), gone.signal); gone.abort();
    await expect(p).rejects.toThrow(/the app gave up/);
    expect(killed).toBe(0);
    expect(g.busy).toBe(0);
    // Given up before it ran: the same.
    const early = new AbortController(); early.abort();
    await expect(g.run(() => new Promise<Response>(() => undefined), early.signal)).rejects.toThrow(/the app gave up/);
    expect(killed).toBe(0);
    // A load that hangs past its time still kills the box, signal or not.
    const short = new Guard(async () => { killed++; }, 30);
    await expect(short.run(() => new Promise<Response>(() => undefined), new AbortController().signal)).rejects.toThrow(/timeout after 30 ms/);
    expect(killed).toBe(1);
  });

  it('takes a look\'s page once and plays it on every screen, up to 24 MB, and says its limit when a body is too big', () => {
    const src = at('box/server.mjs');
    expect(src).toMatch(/MAX_BODY = 24_000_000/);
    expect(src).toContain("send(413, { error: 'body too large', max: MAX_BODY })");
    expect(src).toMatch(/const page = typeof body\?\.page === 'string' \? body\.page : null;\n\s*const outs = await Promise\.all\(loads\.map\(\(l\) => one\(b, l, page\)\)\);/);
    expect(src).toMatch(/const html = typeof l\.html === 'string' \? l\.html : typeof l\.url === 'string' \? null : page0;/);
    expect(src).toContain("else throw new Error('html or a public https url')");
  });

  it('a load that hangs past its time kills the box even with another load on it: the box cannot stay up on a hung load', async () => {
    const { Guard } = await import('../../cside/src/pool.js');
    let killed = 0;
    const g = new Guard(async () => { killed++; }, 30);
    const hung = g.run(() => new Promise<Response>(() => undefined));
    await new Promise((r) => setTimeout(r, 15));
    const other = g.run(() => new Promise<string>((ok) => setTimeout(() => ok('done'), 25)));
    await expect(hung).rejects.toThrow(/timeout after 30 ms/);
    expect(g.busy).toBe(1);
    expect(killed).toBe(1);
    await expect(other).resolves.toBe('done');
    expect(killed).toBe(1);
  });

  it('sleeps 10 s after its last load, and an idle or failed box is killed, not asked to stop', async () => {
    const src = at('src/index.ts');
    expect(src).toContain("override sleepAfter = '10s';");
    expect(src).toMatch(/new Guard\(\(\) => this\.destroy\(\)\)/);
    expect(src).toMatch(/override async onActivityExpired\(\)[^}]*this\.destroy\(\)/);
    // The meter holds and counts the same sleep the box keeps.
    const { SLEEP_S } = await import('../src/make/meter.js');
    expect(`${SLEEP_S}s`).toBe(/override sleepAfter = '(\d+s)';/.exec(src)![1]);
  });

  it('a box still starting for a request is not killed by its sleep (a cold start can outlast sleepAfter)', () => {
    const body = /override async onActivityExpired\(\)[^{]*\{([\s\S]*?)\n  \}/.exec(at('src/index.ts'))?.[1] ?? '';
    expect(body).toMatch(/if \(this\.guard\.busy > 0\) return;[\s\S]*this\.destroy\(\)/);
  });

  it('a box told to stop exits, whether or not its browser ever started', () => {
    const stop = /const stop = \(\) => \{([^\n]*)\};/.exec(at('box/server.mjs'))?.[1] ?? '';
    expect(stop).toMatch(/setTimeout\(\(\) => process\.exit\(0\), \d+\)/);
    expect(stop).not.toMatch(/browser\?\.close\(\)\.catch/);
  });
});

describe('the last nets: a box stops without the library, and runs at most its day (owner 12-16)', () => {
  const T = Date.UTC(2026, 11, 16, 10);
  it('the watchdog kills a box that ran too long or sits idle, and leaves a working one', async () => {
    const { verdict, MAX_LIFE_MS, IDLE_KILL_MS } = await import('../../cside/src/pool.js');
    expect(verdict(T, { running: false, startedAt: T - 3600_000, busy: 0 })).toBe('keep');
    expect(verdict(T, { running: true, startedAt: T - MAX_LIFE_MS - 1, activeAt: T, busy: 1 })).toBe('old');
    expect(verdict(T, { running: true, startedAt: T - 5 * 60_000, activeAt: T - IDLE_KILL_MS - 1, busy: 0 })).toBe('idle');
    expect(verdict(T, { running: true, startedAt: T - 5 * 60_000, activeAt: T - IDLE_KILL_MS - 1, busy: 1 })).toBe('keep');
    expect(verdict(T, { running: true, startedAt: T - 60_000, activeAt: T - 10_000, busy: 0 })).toBe('keep');
    // A box whose start was never seen (started before this code) is killed once it looks idle.
    expect(verdict(T, { running: true, busy: 0 })).toBe('idle');
  });

  it('the watchdog runs every ten minutes over every box of the pool', () => {
    expect(at('wrangler.toml')).toMatch(/^\[triggers\]\ncrons = \["\*\/10 \* \* \* \*"\]$/m);
    const src = at('src/index.ts');
    expect(src).toMatch(/for \(let i = 0; i < POOL; i\+\+\)[\s\S]*getContainer\(env\.CSIDE, box\)\.reap\(\)/);
    expect(src).toMatch(/if \(v !== 'keep'\) \{ await this\.destroy\(\)/);
  });

  it('a box counts the seconds it really ran today, from midnight for a run across it', async () => {
    const { ranToday } = await import('../../cside/src/pool.js');
    expect(ranToday(T, 100)).toBe(100);
    expect(ranToday(T, 100, T - 90_000)).toBe(190);
    expect(ranToday(Date.UTC(2026, 11, 16, 0, 5), 0, Date.UTC(2026, 11, 15, 23, 50))).toBe(300);
  });

  it('a box past its day of running refuses to start: three boxes run at most three hours a day', async () => {
    const { BOX_DAY_S, POOL } = await import('../../cside/src/pool.js');
    expect(BOX_DAY_S * POOL).toBeLessThanOrEqual(3 * 3600);
    const src = at('src/index.ts');
    expect(src).toMatch(/if \(ran >= BOX_DAY_S\) return Response\.json\([^)]*\{ status: 503 \}\);\n\s+try \{\n\s+return await this\.guard\.run/);
    expect(src).toMatch(/override async onStart\(\)/);
    expect(src).toMatch(/override async onStop\(\)/);
  });
});
