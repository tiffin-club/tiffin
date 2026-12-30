import { build } from 'esbuild';
import { build as viteBuild } from 'vite';
import { describe, expect, it } from 'vitest';
import core, { handle } from '../src/core.js';
import { handle as whole } from '../src/worker.js';
import { d1 } from './d1.js';

/*
 * What staging and production run is the core (src/core.ts): it carries none of the experiments' code. The list is held both
 * ways: nothing on it is in the core's build, and everything on it is in the whole one's, so a name that moved is noticed.
 */
const EXPERIMENTS = [
  'src/worker.ts', 'src/page/make.ts', 'src/make/maker.ts', 'src/make/sound.ts', 'src/keep/', 'src/market/',
  'src/model/talk.ts', 'src/model/chatgpt.ts', 'src/model/rails/', 'src/model/visual.ts',
  'src/squirrel/routes.ts', 'src/squirrel/tools.ts', 'src/squirrel/issues.ts', 'src/squirrel/page.ts',
  'src/hermes/', 'src/weather/', 'src/store/', 'src/page/dark.ts', 'src/page/loop.ts',
  'node_modules/@anthropic-ai/',
];
/** The files whose code is in an entry's build, with their bytes in it. */
async function carried(entry: string): Promise<Map<string, number>> {
  const r = await build({ entryPoints: [entry], bundle: true, write: false, metafile: true, format: 'esm', platform: 'node', external: ['cloudflare:*'], loader: { '.py': 'text', '.sh': 'text', '.yaml': 'text', '.md': 'text' }, logLevel: 'silent' });
  return new Map(Object.values(r.metafile.outputs).flatMap((o) => Object.entries(o.inputs).filter(([, x]) => x.bytesInOutput > 0).map(([f, x]) => [f, x.bytesInOutput] as const)));
}
const under = (files: Map<string, number>, at: string): string[] => [...files.keys()].filter((f) => f.startsWith(at));

describe('the core', () => {
  it('carries none of the experiments, and the whole carries each', async () => {
    const [a, b] = await Promise.all([carried('src/core.ts'), carried('src/worker.ts')]);
    expect(EXPERIMENTS.flatMap((x) => under(a, x))).toEqual([]);
    expect(EXPERIMENTS.filter((x) => !under(b, x).length)).toEqual([]);
  });

  const O = 'https://t.test', env = () => ({ DB: d1().db, APP_ORIGIN: O, ASSETS: { fetch: async () => new Response('shell', { headers: { 'content-type': 'text/html' } }) } }) as never;
  const ask = (h: typeof handle, path: string, method = 'GET') => h(new Request(O + path, { method, headers: { 'x-tiffin': '1' } }), env());
  it('answers what the app stands on, and says that an experiment is not there', async () => {
    expect((await ask(handle, '/api/feed')).status).toBe(200);
    expect((await ask(handle, '/')).status).toBe(200);
    expect((await ask(handle, '/api/fork', 'POST')).status).toBe(401);
    for (const p of ['/api/rail', '/api/talk', '/api/hermes', '/api/channel/me', '/api/squirrel/journal', '/api/nothing', '/hermes/install.sh', '/claude/install.sh', '/play/weather', '/play/visual', '/play/t-shop']) expect((await ask(handle, p)).status, p).toBe(404);
    for (const p of ['/hermes/install.sh', '/play/weather?q=']) expect((await ask(whole, p)).status, p).not.toBe(404);
  }, 30_000);

  it('lets a run go where nothing makes one, and still writes its beat', async () => {
    const e = env(), done: string[] = [];
    const m = (body: unknown) => ({ body, attempts: 1, ack: () => done.push('ack'), retry: () => done.push('retry') });
    await core.queue({ messages: [m({ run: 'run_aaaaaaaaaaaa' }), m({ beat: 'weather' })] } as never, e);
    expect(done).toEqual(['ack', 'ack']);
    expect(await (await core.fetch(new Request(O + '/api/health'), e)).json()).toEqual({ ok: true, release: null });
  });
});

describe('the app\'s page', () => {
  it('keeps what only the agent version shows in a file of its own, out of the first one', async () => {
    const out = (await viteBuild({ configFile: new URL('../vite.config.ts', import.meta.url).pathname, logLevel: 'silent', build: { write: false } })) as { output: { type: string; isEntry?: boolean; facadeModuleId?: string | null; modules?: Record<string, { renderedLength: number }> }[] };
    const chunks = out.output.filter((o) => o.type === 'chunk'), drawn = (c: (typeof chunks)[number]) => Object.entries(c.modules ?? {}).filter(([, m]) => m.renderedLength > 0).map(([f]) => f.split('/').pop()!);
    const own = ['Extras.tsx', 'StageTalk.tsx', 'hearing.ts', 'HermesConnect.tsx', 'Plugins.tsx', 'Living.tsx'];
    // Two pages are built: the app (index.html) and the TV's own shell (tv.html, src/app.ts /tv). What is counted here is the app's entry.
    const app = chunks.filter((c) => c.isEntry && /\/web\/index\.html$/.test(c.facadeModuleId ?? ''));
    expect(app).toHaveLength(1);
    const entry = app[0]!;
    expect(drawn(entry).filter((f) => own.includes(f))).toEqual([]);
    expect(own.filter((f) => !chunks.some((c) => !c.isEntry && drawn(c).includes(f)))).toEqual([]);
  }, 30_000);
});
