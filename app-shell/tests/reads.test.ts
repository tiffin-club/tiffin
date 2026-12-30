import { describe, expect, it } from 'vitest';
import { LOOK_FOR, TYPE_SIZES, qualityOf, qualitySaid, uploadQualityOf, uploadSaid, uploadSeen, type Seen } from '../src/make/reads.js';
import { previewLoad, previewOf } from '../src/page/preview.js';
import { SILENT } from '../src/play/sound.js';
import { previewSaid } from '../src/connector/mcp/seen.js';
// @ts-expect-error a plain script with no types
import { demo } from '../scripts/build-craft.mjs';

/*
 * What preview_page tells an agent of its page's quality (2026-12-24): each check by name, a score that only counts, and
 * what no code measured said as that. Plumbing: that pages get better for it is seen on real pages, not here.
 */
const frame = (words = 'A line', moved: number | null = 0.1, touch = false) => ({ words, moved, touch });
const seen = (more: Partial<Seen> = {}): Seen => ({ frames: [frame('A line', null), frame(), frame('A line', 0.2, true)], wall: null, measured: true, ...more });
const quiet = '<h1 style="font-size:40px">Voices</h1><p style="font-size:16px">Said</p><img src="a.jpg"><a href="https://example.org/story">Source</a>';
/** The same page heard: its own recording, on from the first tap. */
const heard = quiet + '<audio src="rain.mp3" autoplay loop></audio>';
const heardFiles = [{ name: 'rain.mp3' }];
/** A real data:audio recording: an ID3 header and past the wake-clip length (never played here). */
const MP3_B64 = Buffer.concat([Buffer.from('ID3'), Buffer.alloc(1200, 0x21)]).toString('base64');
const failed = (html: string, data: unknown = null, s = seen(), files = heardFiles): string[] => qualityOf(html, files, data, s).checks.filter((c) => !c.ok).map((c) => c.name);

describe('the quality read of a preview', () => {
  it('passes a page with none of the faults, and counts only what was measured', () => {
    const q = qualityOf(heard, [{ name: 'a.jpg' }, ...heardFiles], null, seen());
    expect(q.checks.map((c) => c.name)).toEqual(['text', 'motion', 'touch', 'media', 'sound', 'leads_on', 'type', 'unspoken_choice']);
    expect(q.score).toEqual({ passed: 8, of: 8 });
    const blind = qualityOf(heard, heardFiles, null, seen({ measured: false, frames: [frame('A line', null)] }));
    expect(blind.checks.map((c) => c.name)).toEqual(['media', 'sound', 'leads_on', 'type', 'unspoken_choice']);
  });
  it('names each fault', () => {
    expect(failed(heard, null, seen({ wall: '612 characters' }))).toEqual(['text']);
    expect(failed(heard, null, seen({ frames: [frame('A', null), frame('A', 0), frame('A', 0, true)] }))).toEqual(['motion', 'touch']);
    expect(failed(heard.replace('<img src="a.jpg">', '<canvas></canvas>'))).toEqual(['media']);
    expect(failed(heard.replace(/<a .*<\/a>/, ''))).toEqual(['leads_on']);
    expect(failed(heard + `<style>${Array.from({ length: TYPE_SIZES + 1 }, (_, i) => `.t${i}{font-size:${i + 50}px}`).join('')}</style>`)).toEqual(['type']);
  });
  it('a clip linked, or kept in the data, is media and a way on', () => {
    expect(failed('<canvas></canvas><audio src="rain.mp3"></audio>', { next: 'https://www.youtube.com/watch?v=abc' })).toEqual([]);
  });
  it('hears a page say why it was chosen, or who it takes the person for, in English and Korean, in the html or the data', () => {
    for (const w of ['Because you liked Paris', 'Based on your interests', 'Picked for you', 'For people like you', '회원님을 위한 추천', '관심사를 바탕으로 골랐습니다', '맞춤 추천']) {
      expect(failed(heard + `<p>${w}</p>`), w).toEqual(['unspoken_choice']);
      expect(failed(heard, { line: w }), w).toEqual(['unspoken_choice']);
    }
    for (const w of ['Based on your answers, the tide is high', 'Because you can hear it', 'A film made for you to touch', '추천 도서']) expect(failed(heard + `<p>${w}</p>`), w).toEqual([]);
    expect(failed(heard + '<script>// picked for you</script>')).toEqual([]);
  });
  it('hears a page whose every sound is generated, wherever its code is', () => {
    const says = (html: string, files: { name: string; bytes?: Uint8Array }[] = []) => qualityOf(html, files, null, seen()).checks.find((c) => c.name === 'sound');
    const beeps = '<script>const o = ctx.createOscillator(); o.start()</script>', hiss = '<script>const b = ctx.createBuffer(1, 9, 9), d = b.getChannelData(0); for (let i = 0; i < 9; i++) d[i] = Math.random(); s = ctx.createBufferSource(); s.buffer = b</script>', tone = '<script>new Tone.PolySynth(Tone.Synth).toDestination()</script>';
    for (const w of [beeps, hiss, tone]) { expect(says(quiet + w)?.ok, w).toBe(false); expect(says(quiet + w)!.says).toMatch(/recorded instrument.*kind craft, sound-instrument.*kind sound/); }
    expect(says(quiet + '<script src="app.js"></script>', [{ name: 'app.js', bytes: new TextEncoder().encode('x.createOscillator()') }])?.ok).toBe(false);
    // Recordings, and whatever shapes them, are the real thing: the two demos of the craft recipes, a file played, a clip.
    for (const n of ['clair-de-lune', 'storm-count']) expect(says(quiet + demo(n), [{ name: 'a.m4a' }])?.ok, n).toBe(true);
    expect(says(quiet + beeps + '<audio src="harp.mp3"></audio>', [{ name: 'harp.mp3' }])?.ok).toBe(true);
    expect(says(quiet + '<script>fetch("https://cdn.jsdelivr.net/gh/a/b/harp.m4a"); ctx.createOscillator()</script>')?.ok).toBe(true);
    expect(says(quiet + '<script>new Tone.Sampler({ A1: "A1.mp3" }); new Tone.Synth()</script>', [{ name: 'A1.mp3' }])?.ok).toBe(true);
    expect(says(quiet + '<script>fetch(`https://cdn.example/audio/${n}.mp3`); ctx.createOscillator()</script>')?.ok).toBe(true);
    expect(says(quiet + `<script>a = new Audio("data:audio/mpeg;base64,${MP3_B64}"); ctx.createOscillator()</script>`)?.ok).toBe(true);
    // The silence that wakes a phone's sound is no recording.
    expect(says(quiet + beeps + `<script>new Audio("${SILENT}").play()</script>`)?.ok).toBe(false);
    expect(says(quiet + `<audio src="${SILENT}"></audio>`)?.ok).toBe(false);
  });
  it('names a silent page, for sound is on by default (owner 12-26), and judges no page whose sound it cannot tell', () => {
    const says = (html: string, files: { name: string; bytes?: Uint8Array }[] = []) => qualityOf(html, files, null, seen()).checks.find((c) => c.name === 'sound');
    const js = (code: string) => ({ name: 'app.js', bytes: new TextEncoder().encode(code) });
    for (const page of [quiet, quiet + '<p>createOscillator is a method</p>', quiet + '<script src="https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js"></script>']) expect(says(page)?.ok, page).toBe(false);
    expect(says(quiet)!.says).toMatch(/silent.*on by default.*voice, music or the sound of its place.*first tap.*kind sound.*kind craft.*quiet needs none/i);
    expect(says(quiet + '<script src="./app.js?v=2"></script>', [js('draw()')])?.ok).toBe(false);
    for (const code of ['new AudioContext()', 'new Audio(src)', 'speechSynthesis.speak(u)', 'new Howl({ src })', 'document.createElement("audio")']) expect(says(quiet + `<script>${code}</script>`), code).toBeUndefined();
    expect(says(quiet + '<video src="a.mp4" muted></video>', [{ name: 'a.mp4' }])).toBeUndefined();
    // A script it names and did not send, or sent without its bytes, may hold the sound.
    expect(says(quiet + '<script src="app.js"></script>')).toBeUndefined(); expect(says(quiet, [{ name: 'app.js' }])).toBeUndefined();
  });
  it('asks a paid link to say so, and asks nothing where none is paid', () => {
    const paid = heard + '<a href="https://shop.example/x?tag=ab-20">Buy</a>';
    expect(failed(paid)).toEqual(['disclosure']);
    expect(failed(paid + '<small>Affiliate link</small>')).toEqual([]);
  });
  it('says what nobody measured, and never puts it in the score', () => {
    const q = qualityOf(heard, heardFiles, null, seen()), said = qualitySaid(q);
    expect(q.look_for).toBe(LOOK_FOR);
    expect(said).toMatch(/Not measured.*starts at zero.*motion carries data/s);
    expect(q.checks.map((c) => c.name)).not.toContain('scale');
  });
});

describe('in preview_page', () => {
  it('comes with the frames, and changes nothing of whether publishing would keep the page', () => {
    const ask = { at: [1.5, 6], touch: null }, { names } = previewLoad(ask);
    const out = { ok: true, outputs: names.map((n) => (n.includes('shot') ? '/9j/' + 'A'.repeat(40) : n.includes('words') ? 'Picked for you' : n === 'touch0' ? [[1, 1], [9, 9]] : ['geometry', 'voids', 'errs', 'after'].includes(n) ? [] : null)), seen: names.filter((n) => n.includes('shot')).map(() => ({ moved: 0.1, flat: false })) };
    const v = previewOf('<!doctype html><html><body><canvas></canvas></body></html>', [], ask, names, out)!;
    expect([v.refused, v.once]).toEqual([null, []]);
    expect(v.quality.checks.filter((c) => !c.ok).map((c) => c.name)).toEqual(['media', 'sound', 'leads_on', 'unspoken_choice']);
    expect(v.found.join()).not.toContain('Picked for you');
    const said = previewSaid(v);
    expect(said.structuredContent).toMatchObject({ kept: true, quality: { score: v.quality.score } });
    expect((said.content[0] as { text: string }).text).toContain('Quality, for you alone');
  });
});

describe('in an upload\'s answer', () => {
  const names = (q: ReturnType<typeof uploadQualityOf>, ok: boolean): string[] => q.checks.filter((c) => c.ok === ok).map((c) => c.name);
  const compared = { layout: true, still: false, answers: true };
  it('counts what the upload\'s own look measured, and names each fault', () => {
    const q = uploadQualityOf(heard, heardFiles, null, uploadSeen({ compared, defects: [] }));
    expect([q.score, names(q, true)]).toEqual([{ passed: 8, of: 8 }, ['text', 'motion', 'touch', 'media', 'sound', 'leads_on', 'type', 'unspoken_choice']]);
    const bad = uploadQualityOf(heard, heardFiles, null, uploadSeen({ compared: { layout: true, still: true, answers: false }, defects: [{ kind: 'TEXT_WALL', selector: 'body', px: '612 characters on one screen', css: '', at: 'iPhone 16 front' }] }));
    expect(names(bad, false)).toEqual(['text', 'motion', 'touch']);
    expect(uploadSaid(bad)).toMatch(/5 of 8 measured checks passed[\s\S]*fix this first: text: one screen holds 612 characters [\s\S]*- motion: /);
    expect(uploadSaid(bad)).not.toMatch(/frames below|fullest screen/);
  });
  it('never counts as passed what was not measured: no look, the smoke, or nothing to drag', () => {
    const blind = ['media', 'sound', 'leads_on', 'type', 'unspoken_choice'];
    for (const seen of [undefined, uploadSeen({ smoke: true, compared, defects: [] }), uploadSeen({ compared: { layout: false, still: null, answers: null } })])
      expect(uploadQualityOf(heard, heardFiles, null, seen).checks.map((c) => c.name)).toEqual(blind);
    expect(uploadQualityOf(heard, heardFiles, null, uploadSeen({ compared: { ...compared, answers: null } })).checks.map((c) => c.name)).not.toContain('touch');
  });
});
