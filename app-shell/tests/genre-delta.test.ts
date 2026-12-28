import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { genreOf } from '../src/make/genre.js';
import { SOUNDS } from '../src/connector/sounds.js';
import { CRAFT_DIRECTIVE, DIRECTIVES, DIRECTIVES_TEXT } from '../src/connector/directives.js';
import { NO_AUDIO_ASSET, TTS_DIRECTIVE, audioAdvice, hasAudio, hasSynthSound } from '../src/make/audio.js';
import { qualityOf, qualitySaid, uploadQualityOf, uploadSeen, type Seen as QSeen } from '../src/make/reads.js';
import { deltaOf, type Seen } from '../src/page/delta.js';
import { askOf, previewLoad, previewOf } from '../src/page/preview.js';
import { mcp } from '../src/connector/mcp.js';
import { d1 } from './d1.js';
import { sentTo } from './box.js';

/*
 * Genre and before-and-after (2026-12-28). A creator's review of a 3D toy world: 5 of 8 automated checks because it had
 * no real photograph, no outside source link and no recorded audio — editorial asks that do not fit a world made of
 * code — and "show exactly how each iteration improves quality". Both are read from what preview_page already measured.
 */
const frame = (words = 'A line', moved: number | null = 0.1, touch = false) => ({ words, moved, touch });
const seen = (more: Partial<QSeen> = {}): QSeen => ({ frames: [frame('A line', null), frame(), frame('A line', 0.2, true)], wall: null, measured: true, ...more });
const quiet = '<h1 style="font-size:40px">Voices</h1><p style="font-size:16px">Said</p><img src="a.jpg"><a href="https://example.org/story">Source</a>';
const heard = quiet + '<audio src="rain.mp3" autoplay loop></audio>';
const failed = (html: string, files: { name: string; bytes?: Uint8Array }[] = []): string[] => qualityOf(html, files, null, seen()).checks.filter((c) => !c.ok).map((c) => c.name);

/** A 3D world: a WebGL scene drawn by three.js, no photograph, no link, no audio. */
const WORLD = `<!doctype html><html><head><title>Lantern Bay</title><style>h1{font-size:40px}</style></head><body>
<canvas id="c"></canvas><h1>Lantern Bay</h1><p>Drag to look around.</p>
<script type="module">import * as THREE from 'three';
const r = new THREE.WebGLRenderer({ canvas: document.getElementById('c') }); r.setSize(innerWidth, innerHeight);
const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
addEventListener('pointerdown', () => {}); addEventListener('pointermove', () => {});
let t = 0; addEventListener('keydown', (e) => { t++; });
(function loop() { requestAnimationFrame(loop); r.render(s, cam); })();
</script></body></html>`;
/** A 2D canvas game: drawn every frame, steered by keys, no WebGL. */
const GAME = `<!doctype html><html><head><title>Orbit</title></head><body><canvas id="g"></canvas>
<script>const g = document.getElementById('g').getContext('2d');
addEventListener('keydown', (e) => {}); addEventListener('pointerdown', () => {});
(function f() { requestAnimationFrame(f); g.clearRect(0, 0, 9, 9); })();</script></body></html>`;

describe('the genre of a work', () => {
  it('is interactive for a WebGL/three scene and for a canvas game steered by a key or a drag, and editorial for a page', () => {
    expect(genreOf(WORLD)).toBe('interactive');
    expect(genreOf(GAME)).toBe('interactive');
    expect(genreOf(WORLD.replace(/import \* as THREE[\s\S]*?<\/script>/, ''))).toBe('editorial');
    // A canvas that only draws (a chart), a still page, a link list: editorial.
    expect(genreOf('<canvas id="c"></canvas><script>const g = c.getContext("2d"); (function f() { requestAnimationFrame(f); })()</script>')).toBe('editorial');
    expect(genreOf(quiet + '<audio src="rain.mp3"></audio>')).toBe('editorial');
    expect(genreOf('<script src="app.js"></script>', [{ name: 'app.js', bytes: new TextEncoder().encode("import { Scene } from 'three'; new Scene()") }])).toBe('interactive');
  });

  it('does not count the editorial asks for an interactive world: no photograph, no outside link, no recording', () => {
    const q = qualityOf(WORLD, [], null, seen());
    expect(q.genre).toBe('interactive');
    expect(q.not_counted).toEqual(['media', 'sound', 'leads_on']);
    expect(q.checks.map((c) => c.name)).not.toEqual(expect.arrayContaining(['media', 'sound', 'leads_on']));
    // Everything code can still measure of it is counted: text, motion, touch, type, unspoken choice.
    expect(q.checks.map((c) => c.name)).toEqual(['text', 'motion', 'touch', 'type', 'unspoken_choice']);
    expect(q.score).toEqual({ passed: 5, of: 5 });
    expect(qualitySaid(q)).toMatch(/Kind: an interactive work \(a 3D world, game, simulation or creative tool drawn in code\): the editorial asks — media, sound, leads_on — are not counted here\./);
    // The same on an upload's own look.
    const up = uploadQualityOf(WORLD, [], null, uploadSeen({ compared: { layout: true, still: false, answers: true }, defects: [] }));
    expect(up.not_counted).toEqual(['media', 'sound', 'leads_on']);
    expect(up.checks.some((c) => c.name === 'media')).toBe(false);
  });

  it('still reads sound where an interactive work carries a recording, and passes it', () => {
    const q = qualityOf(GAME + '<audio src="theme.mp3"></audio>', [{ name: 'theme.mp3' }], null, seen());
    expect(q.genre).toBe('interactive');
    expect(q.not_counted).toEqual(['media', 'leads_on']);
    expect(q.checks.find((c) => c.name === 'sound')?.ok).toBe(true);
  });

  it('keeps every editorial check for a page that is not interactive', () => {
    expect(failed(heard, [{ name: 'rain.mp3' }])).toEqual([]);
    expect(failed(quiet)).toEqual(['sound']);
    expect(failed(heard.replace('<img src="a.jpg">', '<canvas></canvas>'), [{ name: 'rain.mp3' }])).toEqual(['media']);
    expect(failed(heard.replace(/<a .*<\/a>/, ''), [{ name: 'rain.mp3' }])).toEqual(['leads_on']);
  });

  it('leaves out the silent-audio advice for an interactive world in preview_page', () => {
    const ask = askOf({ at: [1.5, 6], touch: null })!, { names } = previewLoad(ask);
    const out = { ok: true, outputs: names.map((n) => (n.includes('shot') ? '/9j/' + 'A'.repeat(40) : n.includes('words') ? 'Lantern Bay' : n === 'geometry' || n === 'voids' || n === 'errs' || n === 'after' ? [] : n === 'touch0' ? [[1, 1], [9, 9]] : n === 'frames' ? 4 : null)), seen: names.filter((n) => n.includes('shot')).map(() => ({ moved: 0.1, flat: false })) };
    const world = previewOf(WORLD, [], ask, names, out)!, page = previewOf(quiet.replace('<img src="a.jpg">', ''), [], ask, names, out)!;
    expect(world.found.join()).not.toContain('NO_AUDIO_ASSET');
    expect(page.found.join()).toContain('NO_AUDIO_ASSET');
  });
});

describe('sound defaults: opt-out on an editorial work, and never asked of an interactive one', () => {
  it('TTS_DIRECTIVE makes narration and CC0 music the default of an editorial work (opt-out), with no house key', () => {
    expect(TTS_DIRECTIVE).toMatch(/^IF editorial \(story, chart, radar, guide\) -> sound ON by default \(opt-out\), made for this work, never silent:/);
    expect(TTS_DIRECTIVE).toMatch(/zero-key open TTS \(Kokoro 82M: EN\/JA\/ZH; Qwen3-TTS or Piper: Korean \+ 10\+ languages\)/);
    expect(TTS_DIRECTIVE).toMatch(/CC0 BGM .* as \.mp3\/\.wav\/\.m4a\/\.ogg/);
    expect(TTS_DIRECTIVE).toMatch(/NO house TTS key/);
    expect(TTS_DIRECTIVE.length).toBeLessThan(320);
    expect(SOUNDS.default_sound).toMatch(/^Opt-out by default/);
    expect(SOUNDS.default_sound).toMatch(/never asked for a recording/);
    expect(SOUNDS.default_sound).toMatch(/chosen for this work/);
  });
  it('keeps one short line on craftsman self-consciousness: no reference, past hit or recipe is a template, and sound is chosen for this work', () => {
    expect(DIRECTIVES).toContain(CRAFT_DIRECTIVE);
    expect(CRAFT_DIRECTIVE).toMatch(/^IF you make a work -> no reference, past hit or recipe is a template: craft it anew for its subject, mood and reader\.$/);
    expect(CRAFT_DIRECTIVE.length).toBeLessThan(140);
    for (const line of DIRECTIVES) expect(line.length).toBeLessThan(320);
    expect(DIRECTIVES_TEXT).toContain(CRAFT_DIRECTIVE);
    // The sound default is open: what this work itself asks for, never left silent, and no fixed format such as an alternating two-voice script.
    expect(TTS_DIRECTIVE).toMatch(/made for this work, never silent/);
    expect(TTS_DIRECTIVE).not.toMatch(/alternat|two voices|by turns|always/i);
  });
  it('a Web Audio synth is a sound in code and no audio asset: an editorial page with only a beep is still NO_AUDIO_ASSET', () => {
    const beep = '<script>const c = new AudioContext(); const o = c.createOscillator(); o.connect(c.destination); o.start();</script>';
    expect(hasSynthSound(beep)).toBe(true);
    expect(hasAudio(beep)).toBe(false);
    expect(audioAdvice(beep)).toBe(NO_AUDIO_ASSET);
    expect(NO_AUDIO_ASSET).toMatch(/a Web Audio synth is not counted as audio/);
    expect(audioAdvice(beep + '<audio src="voice.mp3"></audio>')).toBe(NO_AUDIO_ASSET);
    expect(audioAdvice(beep + '<audio src="voice.mp3"></audio>', [{ name: 'voice.mp3' }])).toBeNull();
    expect(audioAdvice(beep, [{ name: 'bgm.m4a' }])).toBeNull();
    // The editorial quality check says the same: an invented sound is not a recording.
    expect(qualityOf(beep, [], null, seen()).checks.find((c) => c.name === 'sound')).toMatchObject({ ok: false });
    // An interactive work with the same beep, or none, is not counted for sound at all.
    expect(qualityOf(GAME + beep, [], null, seen()).checks.some((c) => c.name === 'sound')).toBe(false);
  });
});

describe('before and after: the same work against its last preview', () => {
  const prev = (o: Partial<Seen> = {}): Seen => ({ at: Date.parse('2026-12-28T07:20:00Z'), title: 'tide', frameMs: 18.4, passed: 5, of: 8, failed: ['media', 'sound', 'leads_on'], worst: 3, worstKeys: ['leads_on: it links nowhere', 'sound: no_audio_asset', 'media: no photograph'], refused: false, slop: false, pacing: 1, genre: 'editorial', ...o });

  it('reads better when the frame is shorter and the failed checks are resolved, as numbers and one line', () => {
    const d = deltaOf(prev(), prev({ at: Date.now(), frameMs: 5.8, passed: 8, of: 8, failed: [], worst: 0, worstKeys: [] }))!;
    expect(d.frame_ms).toEqual({ before: 18.4, after: 5.8, change: -12.6, pct: -68.5 });
    expect(d.checks).toMatchObject({ passed: 8, of: 8, before_passed: 5, before_of: 8, resolved: ['media', 'sound', 'leads_on'], added: [] });
    expect(d.worst).toEqual({ before: 3, after: 0, resolved: 3, added: 0 });
    expect(d.direction).toBe('better');
    expect(d.resolved).toBe(6);
    expect(d.said).toMatch(/^Since your last preview of this work \(2026-12-28 07:20 UTC\): frame \(p95, no-GPU browser\) 18\.4 ms -> 5\.8 ms \(-12\.6 ms, -68\.5%\); checks 5 of 8 -> 8 of 8 \(resolved: media, sound, leads_on\); worst rows 3 -> 0 \(3 resolved, 0 new\)\. Better on what was measured\.$/);
  });

  it('says worse when the frame runs longer and new faults appear, and same where nothing measured moved', () => {
    const worse = deltaOf(prev(), prev({ at: Date.now(), frameMs: 30, passed: 4, of: 8, failed: ['media', 'sound', 'leads_on', 'touch'], worst: 3, worstKeys: ['leads_on: it links nowhere', 'sound: no_audio_asset', 'touch: a finger changed nothing'], refused: true }))!;
    expect(worse.direction).toBe('worse');
    expect(worse.refused).toEqual({ before: false, after: true });
    expect(worse.said).toMatch(/Worse on what was measured\.$/);
    const same = deltaOf(prev(), prev({ at: Date.now() }))!;
    expect(same.direction).toBe('same');
    expect(same.said).toBe('Since your last preview of this work (2026-12-28 07:20 UTC): no measured change (frame 18.4 ms, checks 5 of 8, worst rows 3).');
  });
});

const ORIGIN = 'https://staging.tiffin.club', T = 'a'.repeat(32), JPG = '/9j/AAAA';
type Said = { content: { type: string; text?: string }[]; isError?: boolean; structuredContent?: Record<string, unknown> };
type Sent = { page: string; files: { name: string }[]; loads: { steps: Record<string, unknown>[] }[] };
async function world() {
  const { db, raw } = d1(), kept = new Map<string, Uint8Array>(), state = { frames: 18.4 };
  const bytes = (v: unknown): Uint8Array => (v instanceof Uint8Array ? v : new TextEncoder().encode(String(v)));
  const r2 = {
    put: async (k: string, v: unknown) => { kept.set(k, bytes(v)); return {}; },
    get: async (k: string) => { const o = kept.get(k); return o ? { size: o.length, httpMetadata: {}, arrayBuffer: async () => o.slice().buffer, text: async () => new TextDecoder().decode(o) } : null; },
    list: async (o: { prefix: string }) => ({ objects: [...kept].filter(([k]) => k.startsWith(o.prefix)).map(([key, v]) => ({ key, size: v.length })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); }, head: async () => null,
  };
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'p1', 'c_1', ?)").run(Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(T))), (b) => b.toString(16).padStart(2, '0')).join(''), Date.now() + 3_600_000);
  const fetchBox = (b: Sent): Response => Response.json({ outs: [{ ok: true, outputs: b.loads[0]!.steps.map((s) => {
    const e = String(s.eval ?? '');
    return s.shot ? JPG : s.touch ? [[10, 10], [80, 20]] : e.includes('tiffinseek') ? [1.5, false] : e.includes('checkVisibility') ? 'The shortest day' : e.includes('__tiffinT0') ? 7 : e.includes('__tiffinFrames') ? state.frames : []; }), errors: [], asked: [], seen: b.loads[0]!.steps.filter((s) => s.shot).map((_, i) => ({ moved: i ? 0.25 : null, flat: false })) }] });
  const CSIDE = { fetch: async (_: string, init: RequestInit) => { const j = await sentTo(init) as unknown as Sent; return fetchBox(j); } };
  const ASSETS = { fetch: async (r: Request) => new Response(readFileSync(new URL('../web/public' + new URL(r.url).pathname, import.meta.url)), { headers: { 'content-type': 'image/jpeg' } }) };
  const env = { DB: db, R2: r2, CSIDE, APP_ORIGIN: ORIGIN, ASSETS };
  const call = async (args: object): Promise<Said> => ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'preview_page', arguments: args } }) }), env as never)).json()) as { result: Said }).result;
  return { call, state, raw };
}
const text = (r: Said): string => r.content.filter((c) => c.type === 'text').map((c) => c.text).join('\n');
const A = '<!doctype html><html><head><title>Tide table</title></head><body><h1 style="font-size:40px">Tide</h1><p>The shortest day</p></body></html>';
const B = '<!doctype html><html><head><title>Tide table</title></head><body><h1 style="font-size:40px">Tide</h1><p>The shortest day</p><img src="a.jpg"><a href="https://example.org/tide">Source</a><audio src="rain.mp3"></audio></body></html>';
/** A real recording as the file's bytes: an ID3 header and past the wake-clip length (the gate reads the bytes, G3f/G3g). */
const RECORDING = Buffer.concat([Buffer.from('ID3'), Buffer.alloc(1200, 0x21)]).toString('base64');

describe('preview_page against its last preview (in the tool answer)', () => {
  it('keeps the numbers of the first preview and reports the change on the next one of the same work', async () => {
    const w = await world();
    const one = await w.call({ html: A });
    expect(one.isError, text(one)).toBeUndefined();
    expect(one.structuredContent).not.toHaveProperty('delta');
    expect(text(one)).not.toMatch(/Since your last preview/);
    expect(one.structuredContent).toMatchObject({ frame_ms: 18.4 });
    expect((one.structuredContent!.quality as { genre: string; not_counted?: string[] }).genre).toBe('editorial');

    w.state.frames = 5.8;
    const two = await w.call({ html: B, assets: [{ name: 'a.jpg', base64: btoa('x') }, { name: 'rain.mp3', base64: RECORDING }] });
    expect(two.isError, text(two)).toBeUndefined();
    const d = two.structuredContent!.delta as { frame_ms: { before: number; after: number; change: number }; checks: { passed: number; of: number; resolved: string[] }; direction: string; said: string };
    expect(d.frame_ms).toMatchObject({ before: 18.4, after: 5.8, change: -12.6 });
    expect(d.checks).toMatchObject({ before_passed: 5, before_of: 8, passed: 8, of: 8 });
    expect(d.checks.resolved).toEqual(['media', 'sound', 'leads_on']);
    expect(d.direction).toBe('better');
    expect(d.said).toMatch(/^Since your last preview of this work \(\d{4}-\d\d-\d\d \d\d:\d\d UTC\): frame \(p95, no-GPU browser\) 18\.4 ms -> 5\.8 ms/);
    expect(text(two)).toContain('Since your last preview of this work');
  });

  it('is kept per work by its title, not by its last preview of another page', async () => {
    const w = await world();
    await w.call({ html: A });
    const other = await w.call({ html: A.replace('Tide table', 'Another work') });
    expect(other.structuredContent).not.toHaveProperty('delta');
    // Its title as a person wrote it and as the page sets it are the same work.
    const same = await w.call({ html: A.replace('<title>Tide table</title>', '<title>  TIDE   table </title>') });
    expect(same.structuredContent).toHaveProperty('delta');
  });
});
