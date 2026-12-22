import { describe, expect, it } from 'vitest';
import { externalImports } from '../src/make/scripts.js';
import { gateFaults } from '../src/make/gate.js';
import { heard, refine, smokeAt, ERRS, PHONE, forLook, type Look } from '../src/make/critic.js';
import { inspect } from '../src/make/inspect.js';
import { inlineScripts, located, namedScripts, placeOf, scriptFaults } from '../src/make/scripts.js';

/*
 * Staging 2026-12-16, three 3D pages made to one ask: all three showed as done, one drew. P1 died in its first frame
 * on a TypeError at line 105 (ringAt), P2's module never ran (a ternary two brackets short, line 104). The look never
 * answered for either (no front was kept as their cover), so nothing held them. These hold it now: a script that does
 * not parse is held at the gate with its line, an error thrown says where, and a page the look cannot play is still
 * played once by the smoke, fixed from what it threw, and never kept as done while it throws.
 */

// P2's line 104 as it was made, in a page whose module starts a few lines down.
const P2_LINE = "all.forEach(o=>{const e=introDone?ex:(o.userData.exp!==undefined&&names.includes(o.userData.n)?o.userData.exp:(o.userData.n==='lens'?ex*(1-out(span(t,2.2,.8))):ex*(1-out(span(t,1.4,1))*0));o.position.y=e});";
const page = (module: string, classic = 'window.tiffinTime=function(t,d){};'): string => [
  '<!doctype html><html><head><title>M3</title>',
  '<script type="application/json" id="tiffin-kit">{"palette":["#111111","#ffffff"]}</script>',
  '<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js"}}</script>',
  '<script type="x-shader/x-fragment">void main(){gl_FragColor=vec4(1.);}</script>',
  '</head><body>',
  `<script>${classic}</script>`,
  '<script type="module">',
  "import * as THREE from 'three';",
  'const all=[];const introDone=false,ex=1,names=[];',
  module,
  '</script></body></html>',
].join('\n');

describe('a script that does not parse is held at the gate, with its line', () => {
  it('reads only what runs as JavaScript: the classic script and the module, never json, an import map or a shader', () => {
    expect(inlineScripts(page('x()')).map((s) => [s.module, s.line])).toEqual([[false, 6], [true, 7]]);
  });
  it('says the page line it breaks on and what that line reads', () => {
    const [f, ...rest] = scriptFaults(page(P2_LINE));
    expect(rest).toEqual([]);
    expect(f).toMatchObject({ code: 'SCRIPT', at: 'line 10' });
    expect(f!.says).toMatch(/^a module script does not parse, so none of it runs: SyntaxError: Unexpected token at line 10, column \d+; line 10 reads: ".*o.userData.n==='lens'/);
  });
  it('lets a page whose scripts parse through, top-level await in a module included', () => {
    expect(scriptFaults(page('const g = await Promise.resolve(1); all.push(g);'))).toEqual([]);
    expect(scriptFaults(page('x()', 'if (a) {'))).toMatchObject([{ code: 'SCRIPT', at: 'line 6' }]);
  });
  it('is part of the one gate, so every path holds it (the house maker, Hermes, a connected app)', () => {
    expect(inspect(page(P2_LINE)).map((f) => f.code)).toContain('SCRIPT');
    expect(inspect(page('all.push(1);')).map((f) => f.code)).not.toContain('SCRIPT');
  });
});

describe('an error the page throws says where', () => {
  const html = page('function ringAt(rg,age){var m=rg.m;m.visible=true}\nringAt({},0);');
  it('names each script for its page line, and leaves the rest of the page as it was', () => {
    const named = namedScripts(html);
    expect(named).toContain('//# sourceURL=tiffin-L6.js');
    expect(named).toContain('//# sourceURL=tiffin-L7.js');
    expect(named.replace(/\n\/\/# sourceURL=tiffin-L\d+\.js\n/g, '')).toBe(html);
  });
  it('reads the page line back from a stack: the script\'s first line plus the line in it', () => {
    expect(placeOf("TypeError: x\n    at ringAt (tiffin-L7.js:4:63)\n    at tiffin-L7.js:5:1")).toEqual({ line: 10, col: 63, fn: 'ringAt' });
    expect(placeOf('TypeError: x\n    at about:blank:1:1')).toBeNull();
  });
  it('tells the fixer the error, the line, the function and what the line reads', () => {
    expect(located(html, "TypeError: Cannot set properties of undefined (setting 'visible')", '    at ringAt (tiffin-L7.js:4:46)'))
      .toBe("TypeError: Cannot set properties of undefined (setting 'visible') at line 10, column 46 in ringAt; line 10 reads: \"function ringAt(rg,age){var m=rg.m;m.visible=true}\"");
  });
  it('the look hears the page\'s own errors first, and the browser\'s only where they say something else', () => {
    const own = [["Uncaught TypeError: m is undefined", '    at ringAt (tiffin-L7.js:4:46)']];
    expect(heard(html, own, ['TypeError: m is undefined', 'Failed to load resource'])).toEqual([
      expect.stringMatching(/^TypeError: m is undefined at line 10, column 46 in ringAt; line 10 reads/),
      'Failed to load resource',
    ]);
    expect(PHONE.names).toContain('errs');
    expect(forLook(html)).toContain('__tiffinErrs');
    expect(forLook(html)).toContain('sourceURL=tiffin-L7.js');
  });
});

const fake = (outs: unknown[] | null, sent?: (b: { page?: string; loads: { html?: string; steps: unknown[]; viewport: { width: number } }[] }) => void): Fetcher => ({ fetch: async (_u: string, init: RequestInit) => {
  sent?.(JSON.parse(String(init.body)));
  return outs ? Response.json({ outs }) : new Response('down', { status: 503 });
} }) as unknown as Fetcher;

describe('the smoke: a page the look could not play is still played once', () => {
  it('one load on the first phone screen, a few frames, what it threw and only what is never kept', async () => {
    let body: { page?: string; loads: { html?: string; steps: unknown[]; viewport: { width: number } }[] } | null = null;
    const blank = { kind: 'CANVAS_BLANK', selector: 'canvas#c', px: '390×844px of rgba(0,0,0,1)', css: '' };
    const soft = { kind: 'OCCLUDED', selector: 'h1', px: '8px', css: '' };
    const got = await smokeAt({ CSIDE: fake([{ ok: true, outputs: [4, [["TypeError: m is undefined", 'at ringAt (tiffin-L7.js:4:46)']], [blank, soft]] }], (b) => { body = b; }) }, 'b', page('x()'));
    expect(body!.loads).toHaveLength(1);
    expect(body!.page).toContain('x()');
    expect(body!.loads[0]!.html).toBeUndefined();
    expect(body!.loads[0]!.viewport.width).toBe(390);
    expect(body!.loads[0]!.steps).toContainEqual({ eval: ERRS });
    expect(got).toMatchObject({ smoke: true, errors: [expect.stringMatching(/at line 10/)], defects: [{ kind: 'CANVAS_BLANK' }] });
    expect(got!.defects).toHaveLength(1);
    const logged: string[] = [], was = console.error;
    console.error = (m: string) => { logged.push(m); };
    try { expect(await smokeAt({ CSIDE: fake(null) }, 'b', page('x()'))).toBeNull(); } finally { console.error = was; }
    expect(JSON.parse(logged[0]!)).toEqual({ level: 'warn', event: 'page.smoke.down', box: 'b', status: 503, why: 'down' });
  });

  it('plays at the phone\'s pixel ratio, and keeps a main canvas left at the 300 by 150 default as never kept', async () => {
    let body: { loads: { steps: unknown[]; viewport: { width: number; deviceScaleFactor?: number } }[] } | null = null;
    const main = { kind: 'CANVAS_SCALE', selector: 'canvas#scene', px: 'main canvas: 300×150 of buffer for 390×676 at dpr 2', css: '' };
    const small = { kind: 'CANVAS_SCALE', selector: 'canvas#mini', px: '60×60 of buffer for 120×120 at dpr 2', css: '' };
    const got = await smokeAt({ CSIDE: fake([{ ok: true, outputs: [4, [], [main, small]] }], (b) => { body = b; }) }, 'b', page('x()'));
    expect(body!.loads[0]!.viewport.deviceScaleFactor).toBe(2);
    expect(got!.defects!.map((d) => d.selector)).toEqual(['canvas#scene']);
  });
});

describe('a page that throws is never kept as done', () => {
  const clean = (over: Partial<Look> = {}): Look => ({ frameMs: null, errors: [], smoke: true, ...over });
  it('no look, the smoke finds it throwing: fixed from where it threw, and kept once it plays', async () => {
    const told: string[][] = [];
    const r = await refine('<p>1</p>', {
      look: async () => null,
      smoke: async (h) => (h === '<p>1</p>' ? clean({ errors: ['TypeError: m is undefined at line 105 in ringAt'] }) : clean()),
      build: async (f) => { told.push(f); return '<p>2</p>'; },
    });
    expect(told).toEqual([['the page throws: TypeError: m is undefined at line 105 in ringAt']]);
    expect(r).toMatchObject({ html: '<p>2</p>', rounds: 1, looked: false, repair: { line: 'the page throws: TypeError: m is undefined at line 105 in ringAt', tried: true, changed: null } });
  });
  it('still throwing after its one repair: failed, not a done card over a blank screen', async () => {
    let built = 0;
    const r = await refine('<p>1</p>', { look: async () => null, smoke: async () => clean({ errors: ['TypeError: boom at line 105'] }), build: async () => `<p>${++built + 1}</p>` }, 2);
    expect(built).toBe(1);
    expect(r).toMatchObject({ failed: ['the page throws: TypeError: boom at line 105'], rounds: 1 });
  });
  it('a blank canvas the smoke finds goes to the fixer too', async () => {
    const blank = { kind: 'CANVAS_BLANK', selector: 'canvas', px: '', css: '', at: 'iPhone 16 front' };
    const r = await refine('<p>1</p>', { look: async () => null, smoke: async () => clean({ defects: [blank] }), build: async () => null });
    expect(r).toMatchObject({ failed: [expect.stringContaining('CANVAS_BLANK')] });
  });
  it('a page the smoke finds playing is shown and kept, with no fix asked', async () => {
    const shown: string[] = [];
    let built = 0;
    const r = await refine('<p>1</p>', { look: async () => null, smoke: async () => clean(), build: async () => { built++; return null; }, show: async (h) => { shown.push(h); } });
    expect(r).toEqual({ html: '<p>1</p>', rounds: 0, looked: false, smoked: true });
    expect(shown).toEqual(['<p>1</p>']);
    expect(built).toBe(0);
  });
  it('a fix that breaks a page that held keeps the page that held', async () => {
    const r = await refine('<p>1</p>', {
      look: async (h) => (h === '<p>1</p>' ? { frameMs: 30, errors: [] } : { frameMs: 4, errors: ['SyntaxError at line 9'] }),
      build: async () => '<p>2</p>',
    }, 1);
    expect(r).toMatchObject({ html: '<p>1</p>', left: [expect.stringMatching(/SyntaxError/)] });
  });
  it('a fix made once the time is up is smoked before it is kept', async () => {
    let clock = 0;
    const r = await refine('<p>1</p>', {
      look: async () => { clock += 30_000; return { frameMs: 30, errors: [] }; },
      smoke: async () => clean({ errors: ['ReferenceError: THREE is not defined at line 12'] }),
      build: async () => { clock += 60_000; return '<p>2</p>'; },
      until: 60_000, now: () => clock,
    });
    expect(r).toMatchObject({ html: '<p>1</p>', smoked: true, left: [expect.stringMatching(/THREE is not defined/)] });
  });
});

describe('a module that imports from a site it cannot reach is held before the look (G1)', () => {
  const mod = (body: string) => `<!doctype html><html><head><title>T</title></head><body><section class="face front"></section><section class="face back"><a href="https://a.example/x">go</a></section><script type="module">${body}</script></body></html>`;
  it('names each address imported, export ... from, or import(); five at most', () => {
    expect(externalImports(mod("import gsap from 'https://esm.sh/gsap';\nexport { a } from \"https://x.example/a.js\";\nconst m = await import( 'https://unpkg.com/y' );"))).toEqual(['https://esm.sh/gsap', 'https://x.example/a.js', 'https://unpkg.com/y']);
    expect(externalImports(mod("import * as THREE from 'three'; import x from './x.js'"))).toEqual([]);
  });
  it('turns back a site the page cannot reach as NOT_GRANTED; a granted host passes, and three on a CDN is read as its bare name', () => {
    const bad = gateFaults(mod("import gsap from 'https://cdn.skypack.dev/gsap'"));
    expect(bad).toEqual([expect.objectContaining({ code: 'NOT_GRANTED', at: 'import https://cdn.skypack.dev/gsap', says: expect.stringMatching(/a site a page cannot reach when it plays; load it from cdnjs/) })]);
    expect(gateFaults(mod("import gsap from 'https://esm.sh/gsap'"))).toEqual([]);
    // Never refused: three on a CDN plays as tiffin's own build, and the agent is told so (THREE_PINNED, tests/three-advice.test.ts).
    expect(gateFaults(mod("import * as THREE from 'https://esm.sh/three@0.170.0'; import { OrbitControls } from 'https://unpkg.com/three@0.160.0/examples/jsm/controls/OrbitControls.js'")).map((f) => f.code)).toEqual(['THREE_PINNED', 'THREE_PINNED']);
  });
});
