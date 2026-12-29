import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { capabilitiesFor } from '../src/connector/capabilities.js';
import { craftFor, RECIPES } from '../src/connector/craft.js';
import { CODE } from '../src/connector/craft.gen.js';
import { DIRECTIVES, DIRECTIVES_TEXT, LEAD_DIRECTIVE } from '../src/connector/directives.js';
import { FRAME } from '../src/connector/frame.js';
import { QUALITY_CHAPTER } from '../src/connector/quality.js';
import { hasAudio, hasSynthSound, NO_AUDIO_ASSET, SYNTH_DIRECTIVE, TTS_DIRECTIVE } from '../src/make/audio.js';
import { directorRows, WORST_HEAD, WORST_MAX, worstLines } from '../src/make/director.js';
import { qualityOf, type Quality } from '../src/make/reads.js';
import { motionOf, proseOf, sceneOf, slopOf, slopFix, SLOP_CHARS } from '../src/make/slop.js';
import { askOf, previewLoad, previewOf } from '../src/page/preview.js';
import { rememberPreview, wasPreviewed } from '../src/page/previewed.js';
import { d1 } from './d1.js';
import { twinWorld } from './twin-world.js';

/*
 * The MCP quality hard gates (2026-12-27, handbook Parts 1, 4, 9, 10, 11; owner after "22만 GPU의 진짜 의미"):
 * - a long scroll of prose alone, with no scene and nothing that moves, is refused by publish_page (AI_SLOP_ESSAY),
 *   with the one line to fix first; a page with a scene or motion is not;
 * - an app's publish_page must have gone through preview_page (the same page, person and files, within a day): it is
 *   refused with PREVIEW_FIRST and kept:false until it has;
 * - Web Audio synth sound counts as sound (no NO_AUDIO_ASSET); a page with no sound at all is still named NO_AUDIO_ASSET;
 * - preview_page and refusals answer worst problem / where / exact fix, five rows at most, worst first;
 * - the directives and find_capabilities (frame, quality, craft) carry one lead object, the MUST NOT APPEAR slop bans,
 *   the 60 fps budget (pixelRatio 1.5 on phones, 3D 2 MB, off-screen 3D paused) and the Web Audio fallback recipe.
 */
const JPG = '/9j/' + 'A'.repeat(40);

/** The ChatGPT page of the owner's report: a dark grid, two sliders, and screens of prose — no picture, no scene, no motion. */
const PROSE = '엔비디아의 GPU 수요는 2023년 이후 폭발적으로 증가했고 데이터센터 투자는 해마다 기록을 갈아치웠다. 이 숫자를 그대로 읽으면 모든 것이 해결될 것처럼 보이지만 실제로는 그렇지 않다. ';
const SLOP_HTML = `<!doctype html><html><head><title>22만 GPU의 진짜 의미</title><style>body{background:#0b0d12;color:#e8e8e8;font:16px sans-serif}main{padding:24px;display:grid;gap:16px}section{display:grid;gap:8px}input[type=range]{width:100%}</style></head><body><main><h1>22만 GPU의 진짜 의미</h1>${Array.from({ length: 14 }, (_, i) => `<section><h2>${i + 1}. 왜 지금인가</h2><p>${PROSE.repeat(3)}</p></section>`).join('')}<label>투자 규모 <input type="range" min="0" max="100" value="50"></label><label>연도 <input type="range" min="2023" max="2030" value="2026"></label></main><script>document.querySelectorAll('input[type=range]').forEach(function(r){r.addEventListener('input',function(){document.body.dataset.v=r.value})})</script></body></html>`;

describe('the AI-slop essay gate (src/make/slop.ts)', () => {
  it('reads the prose of a page: its characters, blocks and sentences, without its code', () => {
    const p = proseOf(SLOP_HTML);
    expect(p.chars).toBeGreaterThan(SLOP_CHARS);
    expect(p.blocks).toBeGreaterThanOrEqual(14);
    expect(p.text).not.toMatch(/querySelectorAll|addEventListener/);
  });
  it('refuses the long scroll of prose alone, with no scene and nothing that moves', () => {
    const s = slopOf(SLOP_HTML);
    expect(s).toMatchObject({ code: 'AI_SLOP_ESSAY' });
    expect(s!.chars).toBeGreaterThan(3000);
    expect(s!.screens).toBeGreaterThanOrEqual(4);
    expect(s!.says).toMatch(/characters of prose over about \d+ phone screens.*no picture, no drawing.*nothing that moves/);
    expect(s!.says).toMatch(/\/ where: .* \/ exact fix: cut it to one screen/);
    expect(slopFix(s!)).toMatch(/^AI_SLOP_ESSAY: cut it to one screen/);
  });
  it('never refuses a page with a scene or with motion, nor a short page of words', () => {
    expect(slopOf(SLOP_HTML.replace('<h1>', '<img src="gpu.jpg" alt=""><h1>'))).toBeNull();
    expect(slopOf(SLOP_HTML.replace('<h1>', '<canvas id="c"></canvas><h1>'))).toBeNull();
    expect(slopOf(SLOP_HTML.replace('</style>', '@keyframes up{from{opacity:0}}h1{animation:up 1s}</style>'))).toBeNull();
    expect(slopOf(SLOP_HTML.replace('<h1>', '<svg viewBox="0 0 400 300"><rect/><circle/><path/><line/><text>x</text></svg><h1>'))).toBeNull();
    expect(slopOf(SLOP_HTML, [{ name: 'scene.js', bytes: new TextEncoder().encode('requestAnimationFrame(function f(){requestAnimationFrame(f)}); const r = new THREE.WebGLRenderer();') }])).toBeNull();
    expect(slopOf('<!doctype html><html><body><h1>Short</h1><p>Two lines of words</p></body></html>')).toBeNull();
    // A slider is not a scene, and a gradient is not a picture.
    expect(sceneOf(SLOP_HTML)).toBe(false); expect(motionOf(SLOP_HTML)).toBe(false);
    expect(sceneOf('<div style="background:linear-gradient(#000,#fff)"></div>')).toBe(false);
  });
  it('publish_page refuses it: kept false, the one line to fix first, the fault, and no page kept', async () => {
    const w = await twinWorld();
    const r = await w.tool('staging', 'publish_page', { subject: 'GPU', title: '22만 GPU의 진짜 의미', html: SLOP_HTML });
    expect(r.error).toBe(true);
    expect(r.text).toContain('The page was not kept');
    expect(r.text).toContain('fix this one line first: AI_SLOP_ESSAY: cut it to one screen');
    expect(r.text).toMatch(/\n1\. AI_SLOP_ESSAY at html: \d[\d,]* characters of prose/);
    expect(r.structured).toMatchObject({ kept: false, refused: 'CHECK_FAILED', faults: [{ code: 'AI_SLOP_ESSAY', at: 'html' }] });
    expect(String(r.structured!.fix_this_first)).toMatch(/^AI_SLOP_ESSAY: cut it to one screen/);
    expect((r.structured!.worst as { problem: string; where: string; fix: string }[])[0]!.problem).toMatch(/^AI_SLOP_ESSAY: /);
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM pages').get()).toEqual({ n: 0 });
  });
  it('a long page that draws a scene, or moves, is kept as any other', async () => {
    const w = await twinWorld();
    const ok = await w.tool('staging', 'publish_page', { subject: 'GPU', title: '22만 GPU, 그림으로', html: SLOP_HTML.replace('<h1>', '<canvas id="c" width="390" height="300"></canvas><h1>') });
    expect(ok.error, ok.text).toBe(false);
    expect(ok.text).toMatch(/id: pg_/);
  });
});

describe('preview_page before publish_page (src/page/previewed.ts)', () => {
  it('refuses a page never played by preview_page where preview_page is listed, and passes the same page after it', async () => {
    // C-Side answering both preview_page's steps and the look publish_page plays: a phone screen that moves.
    let shots = 0;
    const fake = { fetch: async (_u: string, init: RequestInit) => {
      const { loads } = JSON.parse(String(init.body)) as { loads: { viewport?: { width?: number }; steps: Record<string, unknown>[] }[] };
      return Response.json({ outs: loads.map((l) => {
        if (l.viewport?.width !== 390) return { ok: false };
        const steps = l.steps;
        const outputs = steps.map((s) => {
          const e = String(s.eval ?? ''), i = shots++;
          if (s.shot) return JPG.slice(0, -2) + String.fromCharCode(65 + (i % 26)) + String.fromCharCode(65 + (i % 23));
          if (s.touch) return [[10, 10], [80, 20]];
          if (e.includes('tiffinseek')) return [1.5, false];
          if (e.includes('__tiffinFrames')) return 4;
          if (e.includes('__tiffinT0')) return 7;
          if (e.includes('createTreeWalker')) return 'Tide table';
          return [];
        });
        return { ok: true, outputs, errors: [], asked: [], seen: steps.filter((s) => s.shot).map((_, i) => ({ moved: i ? 0.25 : null, flat: false })) };
      }) });
    } } as unknown as Fetcher;
    const { db, raw } = d1();
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('pA', 'a@x', 'A', '', 0)").run();
    raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
    const T = 't'.repeat(32), sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');
    raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at, audience) VALUES (?, 'access', 'pA', 'c_1', ?, 'https://staging.tiffin.club')").run(await sha(T), Date.now() + 3_600_000);
    const kept = new Map<string, Uint8Array>();
    const R2 = { put: async (k: string, v: unknown) => { kept.set(k, typeof v === 'string' ? new TextEncoder().encode(v) : new Uint8Array(v as Uint8Array)); return {}; }, get: async (k: string) => { const o = kept.get(k); return o ? { size: o.length, httpMetadata: {}, arrayBuffer: async () => o.slice().buffer, text: async () => new TextDecoder().decode(o) } : null; }, head: async () => null, list: async () => ({ objects: [], truncated: false }), delete: async () => undefined } as unknown as R2Bucket;
    const env = { DB: db, R2, CSIDE: fake, APP_ORIGIN: 'https://staging.tiffin.club' };
    const html = '<!doctype html><html><head><title>Tide</title></head><body><main><h1>Tide table</h1><p>High 06:12</p></main></body></html>';
    const call = async (name: string, args: Record<string, unknown>) => ((await (await mcp(new Request('https://staging.tiffin.club/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) }), env as never)).json()) as { result: { content: { type: string; text?: string }[]; isError?: boolean; structuredContent?: Record<string, unknown> } }).result;

    const refused = await call('publish_page', { subject: 'Tides', title: 'Tide table', html });
    expect(refused.isError).toBe(true);
    expect(refused.content[0]!.text).toMatch(/The page was not kept: it has not been through preview_page/);
    expect(refused.content[0]!.text).toContain('preview_page');
    expect(refused.structuredContent).toMatchObject({ kept: false, refused: 'PREVIEW_FIRST' });
    expect(raw.prepare('SELECT COUNT(*) AS n FROM pages').get()).toEqual({ n: 0 });

    const seen = await call('preview_page', { html, at: [1.5] });
    expect(seen.isError, seen.content[0]!.text).toBeUndefined();
    expect(seen.content[0]!.text).toContain(WORST_HEAD);

    const up = await call('publish_page', { subject: 'Tides', title: 'Tide table', html });
    expect(up.content[0]!.text, JSON.stringify(up)).not.toMatch(/PREVIEW_FIRST|has not been through preview_page/);
    expect(up.content[0]!.text).toMatch(/id: pg_/);
  });
  it('a preview_page whose box did not answer says nothing about the page, and still counts as the preview before publish_page', async () => {
    const w = await twinWorld({ CSIDE: { fetch: async () => new Response('', { status: 504 }) } as unknown as Fetcher });
    const html = '<!doctype html><html><head><title>Tide</title></head><body><main><h1>Tide table</h1><p>High 06:12</p></main></body></html>';
    const seen = await w.tool('staging', 'preview_page', { html });
    expect(seen.text).toMatch(/did not answer/);
    // Said as well as kept: an agent that is not told takes the next refusal for a shut door and gives the work up.
    expect(seen.text).toMatch(/publish_page is not blocked/);
    expect(seen.error).toBe(true);
    const up = await w.tool('staging', 'publish_page', { subject: 'Tides', title: 'Tide table', html });
    expect(up.text).not.toMatch(/has not been through preview_page/);
    expect(up.text).toMatch(/id: pg_/);
  });
  it('holds a page that has been previewed, keyed by person, html, data and files, for a day', async () => {
    const { db } = d1();
    const html = '<!doctype html><html><body><p>Same page</p></body></html>';
    await rememberPreview(db, 'p1', { html, data: { a: 1 } });
    expect(await wasPreviewed(db, 'p1', { html, data: { a: 1 } })).toBe(true);
    expect(await wasPreviewed(db, 'p2', { html, data: { a: 1 } })).toBe(false);
    expect(await wasPreviewed(db, 'p1', { html, data: { a: 2 } })).toBe(false);
    expect(await wasPreviewed(db, 'p1', { html: html + ' ', data: { a: 1 } })).toBe(false);
    expect(await wasPreviewed(db, 'p1', { html, data: { a: 1 }, assets: [{ name: 'a.js', base64: 'eA==' }] })).toBe(false);
    await rememberPreview(db, 'p1', { html, data: { a: 1 }, assets: [{ name: 'a.js', base64: 'eA==' }] });
    expect(await wasPreviewed(db, 'p1', { html, data: { a: 1 }, assets: [{ name: 'a.js', base64: 'eA==' }] })).toBe(true);
    expect(await wasPreviewed(db, 'p1', { html, data: { a: 1 }, assets: [{ name: 'a.js', base64: 'eQ==' }] })).toBe(false);
    expect(await wasPreviewed(db, 'p1', { html, data: { a: 1 } }, Date.now() + 25 * 3600_000)).toBe(false);
  });
});

describe('the sound gate and Web Audio (Parts 10)', () => {
  it('counts a Web Audio synth as sound in code and not as an audio asset; a page with no recording is NO_AUDIO_ASSET', () => {
    const synth = '<script>const c = new AudioContext(); const o = c.createOscillator(); o.connect(c.destination); o.start(); addEventListener("pointerdown", () => c.resume());</script>';
    expect(hasSynthSound(synth)).toBe(true);
    // 2026-12-28: a synth alone is not audio — an editorial page is still asked for a recording (TTS or CC0 BGM).
    expect(hasAudio(synth)).toBe(false);
    expect(hasAudio(synth, [{ name: 'game.js', bytes: new TextEncoder().encode('const c = new AudioContext(); const o = c.createOscillator(); o.connect(c.destination); o.start();') }])).toBe(false);
    expect(hasAudio('<p>High 06:12</p>')).toBe(false);
    // A context named and never wired or started is no sound.
    expect(hasAudio('<script>const c = new AudioContext();</script>')).toBe(false);
    expect(hasAudio('<script>const o = c.createOscillator();</script>')).toBe(false);
    // A recording, with or without a synth beside it, is audio.
    expect(hasAudio(synth + '<audio src="voice.mp3"></audio>', [{ name: 'voice.mp3' }])).toBe(true);
    expect(hasAudio(synth, [{ name: 'bgm.m4a' }])).toBe(true);
  });
  it('preview_page names NO_AUDIO_ASSET for a silent or synth-only editorial page, and not for an interactive game that synthesises its sound', () => {
    const ask = askOf({ at: [1.5], touch: [] as [number, number][][] })!, { names } = previewLoad(ask);
    const out = { ok: true, outputs: names.map((n) => (n.startsWith('atshot') ? JPG : n === 'geometry' || n === 'voids' || n === 'errs' || n === 'after' ? [] : null)) };
    const silent = previewOf('<!doctype html><html><body><p>High 06:12</p></body></html>', [], ask, names, out)!;
    expect(silent.found).toContain(NO_AUDIO_ASSET);
    const beep = '<!doctype html><html><body><p>High 06:12</p><script>const c = new AudioContext(); const o = c.createOscillator(); o.connect(c.destination); o.start();</script></body></html>';
    expect(previewOf(beep, [], ask, names, out)!.found).toContain(NO_AUDIO_ASSET);
    // A 3D world or a game drawn in code is read by its kind: its own synth sound, or its silence, is no fault.
    const game = '<!doctype html><html><body><canvas></canvas><p>Tap</p><script>const x = document.querySelector("canvas").getContext("2d"); addEventListener("keydown", () => {}); (function f() { requestAnimationFrame(f); x.clearRect(0, 0, 9, 9); })(); const c = new AudioContext(); const o = c.createOscillator(); o.connect(c.destination); o.start(); addEventListener("pointerdown", () => { c.resume(); });</script></body></html>';
    const syn = previewOf(game, [], ask, names, out)!;
    expect(syn.found).not.toContain(NO_AUDIO_ASSET);
    expect(previewOf(game.replace(/<script>[\s\S]*<\/script>/, '<script>const x = document.querySelector("canvas").getContext("2d"); addEventListener("keydown", () => {}); (function f() { requestAnimationFrame(f); x.clearRect(0, 0, 9, 9); })();</script>'), [], ask, names, out)!.found).not.toContain(NO_AUDIO_ASSET);
  });
  it('SYNTH_DIRECTIVE is in the directives, and the craft recipe sound-sfx plays the handbook\'s cues', () => {
    expect(DIRECTIVES).toContain(SYNTH_DIRECTIVE);
    expect(DIRECTIVES_TEXT).toContain(SYNTH_DIRECTIVE);
    expect(SYNTH_DIRECTIVE).toMatch(/Web Audio synth from the first tap.*20 ms filtered-noise button.*120→50 Hz landing \+ click/);
    expect(TTS_DIRECTIVE).toMatch(/zero-key open TTS|CC0 BGM/);
    expect(RECIPES.some((r) => r.id === 'sound-sfx')).toBe(true);
    const one = craftFor('sound-sfx') as unknown as { recipe: { id: string }; code?: Record<string, string> };
    expect(one.recipe.id).toBe('sound-sfx');
    expect(Object.keys(one.code ?? {})).toEqual(['sound-sfx']);
    expect(CODE['sound-sfx']).toMatch(/createSfx/);
    const calls: string[] = [];
    const param = (v = 0) => ({ value: v, setValueAtTime() {}, exponentialRampToValueAtTime() { calls.push('ramp'); } });
    const node = () => ({ connect() {} });
    const ctx = { currentTime: 0, sampleRate: 48000, destination: {},
      createGain: () => ({ ...node(), gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} } }),
      createBuffer: (_: number, n: number) => ({ getChannelData: () => new Float32Array(n) }),
      createBufferSource: () => ({ ...node(), buffer: null, loop: false, start() { calls.push('noise'); }, stop() {} }),
      createBiquadFilter: () => ({ ...node(), type: '', frequency: param(), Q: param() }),
      createOscillator: () => ({ ...node(), type: '', frequency: param(), start() { calls.push('osc'); }, stop() {} }) };
    const sfx = (new Function(`${CODE['sound-sfx']}\nreturn createSfx;`)() as (c: unknown) => Record<string, (...a: unknown[]) => unknown>)(ctx);
    sfx.click!(); sfx.land!(); sfx.whoosh!(); sfx.success!(); (sfx.night!() as () => void)();
    expect(calls).toContain('osc'); expect(calls).toContain('noise'); expect(calls.filter((c) => c === 'osc')).toHaveLength(3);
  });
});

describe('the picky art director: worst problem / where / exact fix, five at most, worst first (Part 11)', () => {
  it('caps the rows at five, drops repeats, and reads as numbered lines', () => {
    const q = qualityOf('<!doctype html><html><body><p>picked just for you</p></body></html>', [], null, { frames: [{ words: 'picked just for you', moved: null, touch: false }], wall: '612', measured: true });
    const rows = directorRows({ refused: 'the page throws: x is not defined; fix the throw at the line named', quality: q, advice: ['NO_AUDIO_ASSET: attach audio', 'advice: the page\'s own work in a frame is 40 ms'] });
    expect(rows.length).toBeLessThanOrEqual(WORST_MAX);
    expect(rows[0]!.problem).toMatch(/^the page throws/);
    const lines = worstLines(rows);
    expect(lines[0]).toBe(WORST_HEAD);
    expect(lines).toHaveLength(rows.length + 1);
    for (const l of lines.slice(1)) expect(l).toMatch(/^\d+\. .+ \/ where: .+ \/ exact fix: .+$/);
    expect(new Set(rows.map((r) => r.problem.slice(0, 44))).size).toBe(rows.length);
  });
  it('preview_page gives the rows with its frames, at most five, and keeps them in structuredContent.worst', () => {
    const ask = askOf({ at: [1.5, 6], touch: [] as [number, number][][] })!, { names } = previewLoad(ask);
    const wall = [{ kind: 'TEXT_WALL', selector: 'body', px: '520 characters of words on one screen', css: '' }];
    const out = { ok: true, outputs: names.map((n) => (n.includes('shot') ? JPG : n.includes('words') ? 'x'.repeat(520) : n === 'geometry' ? wall : n === 'voids' || n === 'errs' || n === 'after' ? [] : null)), seen: names.filter((n) => n.includes('shot')).map(() => ({ moved: 0, flat: false })) };
    const v = previewOf(`<!doctype html><html><body><p>${'엄청나게 긴 문장이 화면을 가득 채운다 '.repeat(30)}</p></body></html>`, [], ask, names, out)!;
    const lines = worstLines(v.worst);
    expect(lines[0]).toBe(WORST_HEAD);
    expect(v.worst.length).toBeLessThanOrEqual(WORST_MAX);
    expect(v.worst.length).toBeGreaterThan(0);
    const row = v.worst.find((r) => r.problem.startsWith('TEXT_WALL: '))!;
    expect(row.where).toBe('iPhone 16 front · body');
    expect(row.problem).toMatch(/^TEXT_WALL: 520 characters of words on one screen/);
    expect(row.fix).toMatch(/say less on one screen/);
    const motion = v.worst.find((r) => r.problem.startsWith('motion: '));
    expect(motion?.problem).toMatch(/motion: nothing moved between the seconds seen/);
    expect(motion?.where).toBe('between the frames seen');
    expect(motion?.fix).toMatch(/let a quantity, a sequence or a place arrive in motion/);
  });
  it('a refused publish_page answers the same, numbered, the code still read back by upload-misses', async () => {
    const w = await twinWorld();
    const r = await w.tool('staging', 'publish_page', { subject: 'GPU', title: '22만 GPU의 진짜 의미', html: SLOP_HTML });
    expect(r.error).toBe(true);
    expect(r.text).toMatch(/\n1\. AI_SLOP_ESSAY at html: /);
    expect(String(r.structured!.refused)).toBe('CHECK_FAILED');
  });
});

describe('the directives and find_capabilities carry the 60 fps budget and the slop bans (Parts 1, 4, 9)', () => {
  it('in DIRECTIVES: one lead object, the MUST NOT APPEAR slop, the real-time numbers', () => {
    expect(DIRECTIVES).toContain(LEAD_DIRECTIVE);
    expect(LEAD_DIRECTIVE).toMatch(/ONE lead object/);
    expect(LEAD_DIRECTIVE).toMatch(/MUST NOT APPEAR: rounded SaaS cards, generic gradients, wall-of-text blog/);
    expect(LEAD_DIRECTIVE).toMatch(/60 fps, pixelRatio ≤ 1\.5 on phones, 3D ≤ 2 MB, paused off screen/);
    for (const d of DIRECTIVES) expect(d.length, d.slice(0, 30)).toBeLessThan(320);
  });
  it('in kind frame: budget (lead object, must_not_appear, pixel ratio 1.5, 3D 2 MB, off-screen pause)', () => {
    const f = FRAME.budget;
    expect(f.one_lead_object).toMatch(/One lead object per screen/);
    expect(f.must_not_appear.join(' ')).toMatch(/rounded SaaS cards.*generic gradients.*wall-of-text blog scroll/);
    expect(f.must_not_appear.join(' ')).toMatch(/AI_SLOP_ESSAY/);
    expect(f.performance.pixel_ratio).toMatch(/1\.5 on phones/);
    expect(f.performance.three_total_mb).toBe(2);
    expect(f.performance.three_off_screen).toMatch(/paused.*stops its frame loop/);
    expect(f.runs_at).toMatch(/60 frames a second.*16\.7 ms/);
    expect(capabilitiesFor('a page', 'frame', false).frame).toBe(FRAME);
  });
  it('in kind quality: what must not appear, and the motion budget', () => {
    const q = QUALITY_CHAPTER as unknown as { must_not_appear: string[]; motion_budget: string[] };
    expect(q.must_not_appear.join(' ')).toMatch(/wall-of-text blog scroll.*AI_SLOP_ESSAY/);
    expect(q.must_not_appear.join(' ')).toMatch(/Rounded SaaS cards.*generic gradients/);
    expect(q.motion_budget.join(' ')).toMatch(/60 frames a second.*16\.7 ms/);
    expect(q.motion_budget.join(' ')).toMatch(/pixel ratio is capped at 1\.5.*3D files in total are 2 MB.*pauses its frame loop/);
  });
  it('in kind craft: the Web Audio fallback is a recipe with code', () => {
    const c = capabilitiesFor('build', 'craft', false).craft as unknown as { recipes: { id: string }[]; also?: string[] };
    expect([...c.recipes.map((r) => r.id), ...(c.also ?? [])]).toContain('sound-sfx');
  });
});
