import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { weighDue } from '../src/page/weight.js';
import { chainOf, withChain } from '../src/play/chain.js';
import { fakeClock, html, world } from './look-world.js';

/*
 * A work in Wasm was a chain, each link asked for only once the one before it had come: html, script, its import, the .wasm. What it will ask
 * for is read in its code as it goes up and said at the top of its html as it plays (src/play/chain.ts).
 */
const page = (script: string): string => `<!doctype html><html><head><title>Fire</title></head><body>${script}</body></html>`;
const read = (h: string, files: Record<string, string>, sizes: Record<string, number> = {}) => chainOf(h, new Map(Object.entries(files).filter(([n]) => n.endsWith('js'))), new Map(Object.entries(files).map(([n, t]) => ['assets/' + n, sizes[n] ?? t.length])));
const APP = '<script type="module" src="assets/app.js"></script>';

describe('what a page asks for as it starts', () => {
  it('is the whole chain: a script, what it imports, and the .wasm that one fetches, each at the address it will be asked for', () => {
    expect(read(page(APP), { 'app.js': `import {start} from './glue.js';await start(new URL('./fire.wasm',import.meta.url))`, 'glue.js': 'export async function start(u){return WebAssembly.instantiateStreaming(fetch(u))}', 'fire.wasm': '' }))
      .toEqual({ 'assets/app.js': 'module', 'assets/fire.wasm': 'fetch', 'assets/glue.js': 'module' });
  });
  it.each([
    ['a script in the html', page(`<script>WebAssembly.instantiateStreaming(fetch('assets/fire.wasm'))</script>`), {}, { 'assets/fire.wasm': 'fetch' }],
    ['a name kept first, in the html', page(`<script>const at="fire.wasm";fetch(at)</script>`), {}, { 'fire.wasm': 'fetch' }],
    ['wasm-bindgen, imported in the html', page(`<script type="module">import init,{draw} from './pkg/fire.js';await init()</script>`), { 'pkg/fire.js': `if(p===void 0)p=new URL('fire_bg.wasm',import.meta.url);`, 'pkg/fire_bg.wasm': '' }, { 'pkg/fire.js': 'module', 'pkg/fire_bg.wasm': 'fetch' }],
    ['Emscripten, which looks beside its script', page('<script src="assets/game.js"></script>'), { 'game.js': `function locateFile(p){return scriptDirectory+p}var f="game.wasm";`, 'game.wasm': '' }, { 'assets/game.js': 'script', 'assets/game.wasm': 'fetch' }],
    ['a small build, with no spaces', page(APP), { 'app.js': `import{a as b}from"./x.js";import"./y.js";export*from"./z.js";`, 'x.js': '', 'y.js': '', 'z.js': '' }, { 'assets/app.js': 'module', 'assets/x.js': 'module', 'assets/y.js': 'module', 'assets/z.js': 'module' }],
  ] as const)('%s', (_, h, files, out) => { expect(read(h, { 'fire.wasm': '', ...files })).toEqual(out); });

  it('leaves what the code does not say for certain', () => {
    const none = (h: string, files: Record<string, string>, sizes = {}) => expect(Object.values(read(h, files, sizes))).not.toContain('fetch');
    // Beside the page or beside the script: the file is at both.
    none(page(APP), { 'app.js': `const at='fire.wasm';start(at)`, 'fire.wasm': '' });
    // One of two it picks from.
    none(page(APP), { 'app.js': `start(new URL(simd?'simd.wasm':'plain.wasm',import.meta.url),new URL('plain.wasm',import.meta.url),new URL('simd.wasm',import.meta.url))`, 'simd.wasm': '', 'plain.wasm': '' });
    // Not one of its files, and one so heavy it may be for a tap.
    none(page(`<script>fetch('gone.wasm');fetch('https://example.com/fire.wasm')</script>`), { 'fire.wasm': '' });
    none(page(`<script>fetch('fire.wasm')</script>`), { 'fire.wasm': '' }, { 'fire.wasm': 5_000_000 });
    // An import() may never come; a script asked for with a check of its own is asked for in another way.
    expect(read(page(`<script type="module">go.onclick=()=>import('./more.js')</script><script src="a.js" integrity="sha256-x"></script><script nomodule src="a.js"></script>`), { 'more.js': '', 'a.js': '' })).toEqual({});
    // What it says ahead itself.
    expect(read(page(`<link rel="modulepreload" href="assets/app.js">${APP}`), { 'app.js': `import './b.js'`, 'b.js': '' })).toEqual({ 'assets/b.js': 'module' });
  });
  it('reads the largest html a page may have in no time, however it is written', () => {
    const t0 = performance.now(), many = (s: string) => s.repeat(Math.floor(2_000_000 / s.length));
    for (const s of ['<!--', '<script', '<link ', 'from "', 'import ', '"a.wasm" ', 'fetch( ']) { read(many(s), {}); read(page(APP), { 'app.js': many(s) }); }
    expect(performance.now() - t0).toBeLessThan(5000);
  });
  it('ends where scripts import each other', () => {
    expect(read(page(APP), { 'app.js': `import './b.js'`, 'b.js': `import './app.js'` })).toEqual({ 'assets/app.js': 'module', 'assets/b.js': 'module' });
  });
  it('is said before all else in the html, each as the page will ask for it, and never as a module, which an import map must come before', () => {
    const h = withChain('<!doctype html><html><head><script>1</script></head></html>', '/play/pg_a/~v1/', { of: 's', files: { 'assets/app.js': 'module', 'a.js': 'script', 'fire.wasm': 'fetch' } }, 's');
    expect(h).toBe('<!doctype html><html><head><link rel="preload" href="/play/pg_a/~v1/assets/app.js" as="script" crossorigin><link rel="preload" href="/play/pg_a/~v1/a.js" as="script"><link rel="preload" href="/play/pg_a/~v1/fire.wasm" as="fetch" crossorigin><script>1</script></head></html>');
  });
});

describe('a page played', () => {
  beforeEach(fakeClock);
  afterEach(() => { vi.useRealTimers(); });
  const b64 = (s: string) => Buffer.from(s).toString('base64'), WASM = Buffer.from([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0]).toString('base64');
  const made = async () => {
    const w = world({ phone: 0, rest: 0 }, { CSIDE: undefined });
    const id = ((await w.put({ html: html().replace('</body>', APP + '</body>'), assets: [{ name: 'app.js', base64: b64(`fetch(new URL('./fire.wasm',import.meta.url))`) }, { name: 'fire.wasm', base64: WASM }] })).out[0] as { id: string }).id;
    const said = async () => { const h = await (await w.web(`/play/${id}`)).text(), base = h.match(/<base href="([^"]+)"/)![1]!; return [...h.matchAll(/<link rel="preload" href="([^"]+)"/g)].map((m) => m[1]!.replace(base, '')); };
    return { w, id, said };
  };
  it('asks for its chain at once from its first play on, at the address its own code will', async () => {
    const { w, id, said } = await made();
    expect(await said()).toEqual(['assets/app.js', 'assets/fire.wasm']);
    const h = await (await w.web(`/play/${id}`)).text(), at = h.match(/<link rel="preload" href="([^"]+wasm)"/)![1]!;
    expect((await w.web(at)).headers.get('content-type')).toBe('application/wasm');
    expect(h.indexOf('rel="preload"')).toBeLessThan(h.indexOf('<script'));
  });
  it('says nothing of files that are others by now, and reads a page from before on the clock, once', async () => {
    const { w, id, said } = await made(), env = w.env as never;
    w.raw.prepare(`UPDATE pages SET chain = '{"of":"0000000000","files":{"assets/old.js":"module"}}' WHERE id = ?`).run(id);
    expect(await said()).toEqual([]);
    w.raw.prepare('UPDATE pages SET chain = NULL WHERE id = ?').run(id);
    expect(await said()).toEqual([]);
    expect([await weighDue(env), await said(), await weighDue(env)]).toEqual([1, ['assets/app.js', 'assets/fire.wasm'], 0]);
  });
});
