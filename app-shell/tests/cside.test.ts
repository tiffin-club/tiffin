import { existsSync, readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { SCRIPT_HOSTS } from '../src/play/serve.js';
import { seeWords } from '../src/make/see.js';

/*
 * C-Side, the browser tiffin brought from Campsite (cside/): a box reached only through the app's binding, staging only,
 * running tiffin's own page code. These hold the copy in step with tiffin, as Campsite's tests/cside.test.ts held its own.
 */
const at = (p: string): string => readFileSync(new URL('../../cside/' + p, import.meta.url), 'utf8');

describe('C-Side, the box that reads a site as it is drawn', () => {
  it("production's is the same box, and as many, apart from staging's", () => {
    const [staging, production] = at('wrangler.toml').split('[env.production]\n') as [string, string];
    expect(production).toMatch(/^name = "tiffin-cside-production"$/m);
    for (const line of [/^image = .*$/m, /^instance_type = .*$/m, /^max_instances = .*$/m]) expect(production.match(line)?.[0], String(line)).toBe(staging.match(line)?.[0]);
    expect(production).not.toMatch(/routes|workers_dev = true/);
  });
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
    expect(src).not.toMatch(/env\.[A-Z_]+(?<!CSIDE|POOL)\b/);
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
    expect(src).toMatch(/return \{ ok: true, [^}]*errors, asked: \[\.\.\.asked\][,\s]/);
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


describe('C-Side boxes cannot run away', () => {
  /** The pool's own rules, played: `take` gives a box and keeps the state, `end` gives it back. */
  const pool = async () => {
    const m = await import('../../cside/src/pool.js');
    let slots: import('../../cside/src/pool.js').Slots = {}, now = 1_000_000, k = 0;
    return {
      ...m, wait: (ms: number) => { now += ms; },
      go: (name: string) => { const id = 'l' + k++, r = m.take(slots, name, id, now); slots = r.slots; return { ...r, end: (stands = true) => { slots = m.give(slots, r.box, id, stands, now); } }; },
    };
  };

  it('gives every load a box of its own while one is free, whatever its name', async () => {
    const p = await pool();
    const boxes = Array.from({ length: p.POOL }, (_, i) => p.go(`publish-g_${i}`));
    expect(new Set(boxes.map((b) => b.box)).size).toBe(p.POOL);
    expect(boxes.some((b) => b.shared)).toBe(false);
    expect(at('wrangler.toml')).toContain(`max_instances = ${p.POOL}\n`);
    // All taken: the next shares, and never waits for a refusal.
    expect(p.go('publish-g_x').shared).toBe(true);
    boxes[7]!.end();
    expect(p.go('publish-g_y')).toMatchObject({ box: boxes[7]!.box, shared: false });
  });

  it('spreads fifty uploads at once, at most three on a box', async () => {
    const p = await pool(), on: Record<string, number> = {};
    for (let i = 0; i < 50; i++) { const { box } = p.go(`publish-g_${i}`); on[box] = (on[box] ?? 0) + 1; }
    expect(Math.max(...Object.values(on))).toBe(3);
  });

  it('gives a name the box it just used, else a warm one, else one asleep; a box that was killed is not warm', async () => {
    const p = await pool(), a = p.go('publish-g_1'), b = p.go('publish-g_2');
    a.end(); b.end();
    p.wait(2000);
    const again = p.go('publish-g_2');
    expect(again.box).toBe(b.box);
    expect(p.go('publish-g_3').box).toBe(a.box);
    const c = p.go('publish-g_4');
    c.end(); again.end(false);
    expect(p.go('publish-g_2').box).toBe(c.box);
  });

  it('lets no one caller take the boxes the others need', async () => {
    const p = await pool();
    const flood = new Set(Array.from({ length: 200 }, (_, i) => p.go((i % 2 ? 'preview-' : 'publish-') + 'g_loop').box));
    expect(flood.size).toBe(p.POOL - p.SPARE);
    for (let i = 0; i < p.SPARE; i++) { const o = p.go(`publish-g_${i}`); expect([o.shared, flood.has(o.box)]).toEqual([false, false]); }
  });

  it('a load that never says it ended lapses, and a box up long is left to sleep while another is free', async () => {
    const p = await pool(), lost = p.go('publish-g_1');
    p.wait(p.LOAD_MS);
    expect(p.go('publish-g_1').box).not.toBe(lost.box);
    p.wait(p.WARM_MS + 1);
    expect(p.go('publish-g_1').box).toBe(lost.box);
    const r = await pool();
    let box = '', turns = 0;
    for (let i = 0; i < 100; i++) { const l = r.go('covers'); if (l.box !== box) { turns++; box = l.box; } r.wait(9000); l.end(); r.wait(1000); }
    expect(turns).toBeGreaterThanOrEqual(2);
    expect(r.TIRED_MS + r.LOAD_MS).toBeLessThan(r.MAX_LIFE_MS);
  });

  it('is kept by one object, and the box itself says when its load ended', () => {
    const src = at('src/index.ts');
    expect(src).toMatch(/box = await pool\(env\)\.take\(name, id\)/);
    expect(src).toMatch(/if \(!request\.signal\.aborted\) await pool\(this\.env\)\.give\(box, id, ok\)/);
    expect(at('wrangler.toml')).toMatch(/new_sqlite_classes = \["Pool"\]/);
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

  it('hands the box a body as it came, raw or JSON', () => {
    expect(at('src/index.ts')).toContain("'content-type': request.headers.get('content-type') ?? 'application/json'");
  });

  it('takes a look\'s page once and plays it on every screen, up to 24 MB as JSON and 48 MB with its files raw, and says its limit when a body is too big', () => {
    const src = at('box/server.mjs');
    expect(at('box/body.mjs')).toMatch(/MAX_JSON = 24_000_000;[\s\S]*MAX_RAW = 48_000_000;/);
    expect(src).toContain("send(413, { error: 'body too large', max })");
    expect(src).toMatch(/const page = typeof body\?\.page === 'string' \? body\.page : null;\n\s*const outs = await Promise\.all\(loads\.map\(\(l\) => one\(b, l, page, files\)\)\);/);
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

describe('the last nets: a box stops without the library, and is said when it runs for nothing', () => {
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
    expect(src).toMatch(/Array\.from\(\{ length: POOL \}[\s\S]*at\.reap\(\)/);
    expect(src).toMatch(/if \(v !== 'keep'\) \{ await this\.destroy\(\)/);
  });

  it('a box counts the seconds it really ran today, from midnight for a run across it', async () => {
    const { ranToday } = await import('../../cside/src/pool.js');
    expect(ranToday(T, 100)).toBe(100);
    expect(ranToday(T, 100, T - 90_000)).toBe(190);
    expect(ranToday(Date.UTC(2026, 11, 16, 0, 5), 0, Date.UTC(2026, 11, 15, 23, 50))).toBe(300);
  });

  it('a box that runs for hours with little work is said; one that works is not, and none is refused for its day', async () => {
    const { idles } = await import('../../cside/src/pool.js');
    expect(idles(20 * 3600, 600)).toBe(true);
    expect(idles(20 * 3600, 12 * 3600)).toBe(false);
    expect(idles(900, 60)).toBe(false);
    const src = at('src/index.ts');
    expect(src).toMatch(/event: 'cside\.idles'/);
    expect(src).not.toMatch(/BOX_DAY_S|box budget/);
    expect(src).toMatch(/override async onStart\(\)/);
    expect(src).toMatch(/override async onStop\(\)/);
  });
});


/*
 * A look's page finds its own files where it plays (probe 12-21: a page naming img/pic.jpg or sub/data.json, or fetching
 * them from a script, played on tiffin but looked broken in the gate, which put a file in only where the html wrote
 * assets/<name>). The app sends the files beside the page, under <base href="OWN">, and the box answers every request there.
 */
describe('C-Side answers a look\'s page from its own files, wherever the page names them', () => {
  const fixture = (f: string): Buffer => readFileSync(new URL('./fixtures/look/' + f, import.meta.url));
  const sent = [
    { name: 'img/pic.jpg', type: 'image/jpeg', base64: fixture('pic.jpg').toString('base64') },
    { name: 'loop.mp4', type: 'video/mp4', base64: fixture('loop.mp4').toString('base64') },
    { name: 'sub/data.json', type: 'application/json', base64: fixture('data.json').toString('base64') },
    { name: 'js/mod.js', type: 'text/javascript', base64: fixture('mod.js').toString('base64') },
    { name: 'css/look.css', type: 'text/css', base64: fixture('look.css').toString('base64') },
  ];

  it('serves a file at its folder path, its bare name and assets/<path>, a miss as 404, and no other host', async () => {
    const { OWN, ownFile, filesOf } = await import('../../cside/box/page.mjs');
    const files = filesOf(sent);
    for (const p of ['img/pic.jpg', 'loop.mp4', 'sub/data.json', 'assets/sub/data.json', 'img/pic.jpg?from=js', 'loop.mp4#t=1']) {
      expect(ownFile(OWN + p, files), p).toMatchObject({ status: 200, headers: { 'access-control-allow-origin': '*' } });
    }
    expect(ownFile(OWN + 'sub/data.json', files)).toMatchObject({ contentType: 'application/json' });
    expect(Buffer.from(ownFile(OWN + 'loop.mp4', files)!.body as Uint8Array).equals(fixture('loop.mp4'))).toBe(true);
    // Served pages answer a miss, a climb out and a path outside the page with 404, never the network.
    for (const p of [OWN + 'nothing.json', OWN + '../look/loop.mp4', OWN.replace('/play/look/', '/img/pic.jpg'), OWN]) expect(ownFile(p, files)?.status, p).toBe(404);
    expect(ownFile('https://cdn.jsdelivr.net/npm/x.js', files)).toBeNull();
    expect(ownFile('data:text/plain,x', files)).toBeNull();
  });

  it('answers them in the route, before the address is logged as one the page reached for (G1)', () => {
    const src = at('box/server.mjs');
    expect(src).toMatch(/const own = ownFile\(u, files\);\n\s*if \(own\) return r\.fulfill\(own\);\n\s*let ok = u\.startsWith\('data:'\)/);
  });

  it('a page that never finished opening is said with what it still waited on, the longest first, with no query', async () => {
    // hermes 12-23: 3 of about 14 previews ended on "Timeout 20000ms exceeded" and nothing said on what.
    const { waitedOn } = await import('../../cside/box/settle.mjs');
    const ask = (url: string, t: number): { url: string; t: number } => ({ url, t });
    expect(waitedOn([ask('https://a.io/late.js', 15_000), ask('https://cdn.jsdelivr.net/npm/three@0.1.0/build/three.module.min.js?k=1', 400)], 20_400)).toBe('waited on cdn.jsdelivr.net/npm/three@0.1.0/build/three.module.min.js 20.0 s, a.io/late.js 5.4 s');
    expect(waitedOn([], 20_000)).toBe('waited on no request: the page itself was busy');
    expect(waitedOn([1, 2, 3, 4, 5].map((n) => ask(`https://a.io/${n}.js`, n)), 9000).split(', ')).toHaveLength(3);
    expect(at('box/server.mjs')).toMatch(/throw new Error\(`the page did not open in 20 s, \$\{waitedOn\(/);
  });

  // The box itself, on this machine's Chrome, where there is one (CHROMIUM_PATH, and playwright-core in cside/box).
  const chrome = process.env.CHROMIUM_PATH ?? '/usr/bin/google-chrome';
  const runnable = existsSync(chrome) && existsSync(new URL('../../cside/box/node_modules/playwright-core', import.meta.url));
  it.skipIf(!runnable)('plays a page that names img/pic.jpg, loop.mp4 and sub/data.json and fetches from a script: every file is found', async () => {
    const { OWN } = await import('../../cside/box/page.mjs');
    const port = 18000 + Math.floor(Math.random() * 2000);
    const box = spawn(process.execPath, [fileURLToPath(new URL('../../cside/box/server.mjs', import.meta.url))], { env: { ...process.env, PORT: String(port), CHROMIUM_PATH: chrome }, stdio: 'ignore' });
    try {
      for (let i = 0; i < 50; i++) { try { if ((await fetch(`http://127.0.0.1:${port}/`)).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 100)); }
      const page = fixture('page.html').toString().replace('<head>', `<head><base href="${OWN}">`);
      const r = await fetch(`http://127.0.0.1:${port}/load`, { method: 'POST', body: JSON.stringify({ page, files: sent, loads: [{ net: 'work', settleMs: 1500, steps: [{ eval: 'window.done' }] }] }) });
      const out = ((await r.json()) as { outs: { ok: boolean; outputs: unknown[]; asked: string[]; error?: string }[] }).outs[0]!;
      expect(out.error).toBeUndefined();
      expect(out.outputs[0]).toEqual({ img: true, video: true, json: 'hello from sub', assetsPath: true, miss: 404, jsImage: true, module: 'module ok', cssUrl: true });
      expect(out.asked).toEqual([]);
    } finally { box.kill(); }
  }, 30_000);
});
