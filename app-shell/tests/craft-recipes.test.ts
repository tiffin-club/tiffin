import { readFileSync } from 'node:fs';
import { parse } from 'acorn';
import { describe, expect, it, vi } from 'vitest';
import catalog from '../craft/catalog.json';
import { capabilitiesFor } from '../src/connector/capabilities.js';
import { CODE } from '../src/connector/craft.gen.js';
import { CRAFT_LINE, RECIPES, STAGES, craftFor } from '../src/connector/craft.js';
import { EFFECTS, LOOKS } from '../src/connector/design.js';
import { SESSION, SKILLS } from '../src/connector/tools.js';
import { inlineScripts, scriptFaults } from '../src/make/scripts.js';
// @ts-expect-error a plain script with no types
import { craftCatalog, craftModule, demo } from '../scripts/build-craft.mjs';

/** The very text an agent is given, run: what each file declares, by name. */
function run<T>(file: string, names: string[], globals: Record<string, unknown> = {}): T {
  return new Function(...Object.keys(globals), `${CODE[file]}\nreturn { ${names.join(', ')} };`)(...Object.values(globals)) as T;
}
type Note = { id: string; pitch: number; velocity: number; startBeat: number; durationBeats: number; tone?: string };
type Clip = { beats: number; notes: Note[] };
interface Asked { recipes: { id: string }[]; also?: string[]; asked?: unknown; code?: Record<string, string>; recipe?: { id: string } }
const ask = (words: string) => craftFor(words) as unknown as Asked;

describe('find_capabilities, kind craft', () => {
  it('is built from the files as they stand', () => {
    expect(readFileSync(new URL('../src/connector/craft.gen.ts', import.meta.url), 'utf8')).toBe(craftModule());
    expect(readFileSync(new URL('../craft/catalog.json', import.meta.url), 'utf8')).toBe(craftCatalog());
  });

  it('holds eleven sources, each with its licence as read, and every recipe is of one of them', () => {
    expect(catalog.items).toHaveLength(11);
    const ids = catalog.items.map((i) => i.id);
    for (const i of catalog.items) { expect(i.license, i.id).toBeTruthy(); expect(i.licenseRead, i.id).toBeTruthy(); expect(RECIPES.some((r) => r.item === i.id), i.id).toBe(true); }
    for (const r of RECIPES) {
      expect(ids).toContain(r.item);
      for (const k of ['id', 'tier', 'license', 'offlineSafe', 'threeCompat', 'bundleBudgetKb', 'whenToUse', 'avoidWhen', 'sourceUrl'] as const) expect(r, `${r.id} ${k}`).toHaveProperty(k);
      if (r.tier === 'C') expect(r.code.length, r.id).toBe(0);
      if (r.code.length) expect(r.offlineSafe && r.tier === 'A', r.id).toBe(true);
    }
    expect(new Set(RECIPES.map((r) => r.id)).size).toBe(RECIPES.length);
  });

  it('says of a tool the same licence the open tools say', () => {
    const tools = [...SESSION, ...SKILLS];
    for (const i of catalog.items) for (const name of [i.tool ?? []].flat()) {
      const t = tools.find((x) => x.name === name);
      expect(t, name).toBeDefined();
      expect([i.sourceUrl, ...(('also' in i ? i.also : undefined) ?? [])]).toContain(t!.repo);
      expect(t!.license.startsWith(i.license.split(/[ ;]/)[0]!), name).toBe(true);
    }
  });

  it('names every effect and look tiffin knows, how a finger does each effect, and when a look reads as generated', () => {
    expect(Object.keys(catalog.ten).sort()).toEqual(EFFECTS.map((e) => e.name).sort());
    expect(catalog.words).toHaveLength(20);
    expect(catalog.words.map((w) => w.name).filter((n) => n !== 'text scramble').sort()).toEqual(LOOKS.map((l) => l.name).sort());
    for (const w of catalog.words) expect(w.when && w.reads_as_generated_when, w.name).toBeTruthy();
  });

  it('a stage gives the two to four it begins with, and names the rest', () => {
    for (const s of STAGES) {
      const a = ask(s);
      expect(a.recipes.length, s).toBeGreaterThanOrEqual(2);
      expect(a.recipes.length, s).toBeLessThanOrEqual(4);
      expect([...a.recipes.map((r) => r.id), ...(a.also ?? [])].sort()).toEqual(RECIPES.filter((r) => r.stage === s).map((r) => r.id).sort());
    }
  });

  it('filters by stage, category, tier and offline together, and anything else gives the index', () => {
    expect(ask('sound tier a offline').recipes.map((r) => r.id)).toEqual(['sound-transport', 'sound-theory', 'piano-roll', 'piano-keys', 'take-grading', 'audio-chroma']);
    expect(ask('build, 3d tier-b').recipes.map((r) => r.id)).toEqual(['anime-render', 'diorama']);
    expect(ask('tier c').recipes.map((r) => r.id)).toEqual(['design-refs', 'music-model']);
    for (const w of ['', 'a playable keyboard with a four-bar loop', 'constructor', 'build a house']) { const a = ask(w); expect(a.recipes, w).toHaveLength(RECIPES.length); expect(a.asked).toBeUndefined(); }
  });

  it('a recipe\'s id gives it whole, with its code as it stands and its credit in the first line', () => {
    for (const r of RECIPES) {
      const a = ask(r.id.toUpperCase());
      expect(a.recipe!.id).toBe(r.id);
      expect(Object.keys(a.code ?? {})).toEqual(r.code);
      for (const [n, text] of Object.entries(a.code ?? {})) expect(text, n).toBe(readFileSync(new URL(`../craft/code/${n}.js`, import.meta.url), 'utf8'));
    }
    for (const [n, text] of Object.entries(CODE)) {
      const first = text.split('\n')[0]!;
      expect(first, n).toMatch(/Copyright.*(Apache-2\.0|MIT)|^\/\/ tiffin /);
      if (/Apache-2\.0/.test(first)) expect(text.split('\n').slice(0, 2).join(' '), n).toMatch(/Changed: /);
      expect(RECIPES.some((r) => (r.code as string[]).includes(n)), n).toBe(true);
    }
  });

  it('gives code that parses together in one script, asks nothing of the network, and stands in an html file', () => {
    parse(Object.values(CODE).join('\n'), { ecmaVersion: 'latest', sourceType: 'script' });
    for (const [n, text] of Object.entries(CODE)) {
      expect(text, n).not.toMatch(/https?:|\bfetch\(|XMLHttpRequest|WebSocket|import\(|^import |<\/script|localStorage|innerHTML|\beval\(/m);
      expect(Buffer.byteLength(text), n).toBeLessThan(8 * 1024);
    }
  });

  it('makes a whole page of it: two demos, each one html file under 60 KB that loads nothing', () => {
    for (const n of ['four-bars', 'storm-count']) {
      const html = demo(n) as string;
      expect(html).not.toMatch(/\/\* craft: /);
      expect(Buffer.byteLength(html), n).toBeLessThan(60 * 1024);
      expect(inlineScripts(html)).toHaveLength(1); expect(scriptFaults(html)).toEqual([]);
      expect(html, n).not.toMatch(/\b(?:src|srcset)=|<link|@import|url\(|\bfetch\(/);
    }
  });

  it('comes in a line with the whole answer and whole by its kind', () => {
    expect(capabilitiesFor('a koi pond', undefined, false).craft).toBe(CRAFT_LINE);
    expect(CRAFT_LINE.length).toBeLessThan(500);
    expect(CRAFT_LINE).toContain('"craft:');
    expect(capabilitiesFor('polish', 'craft', false)).toEqual({ subject: 'polish', craft: craftFor('polish') });
    expect(JSON.stringify(catalog)).not.toMatch(/API_KEY|sk-[a-z0-9]{8}|AIza/i);
  });
});

describe('sound-theory', () => {
  const t = run<{ pitchLabel(p: number, k?: string): string; chordPitches(s: string, low?: number): number[]; progression(s: string[]): Clip; clipFaults(c: unknown): string[]; soundingAt(n: Note[], b: number): Set<number> }>('sound-theory', ['pitchLabel', 'chordPitches', 'progression', 'clipFaults', 'soundingAt']);
  it('spells a note as its key does, the octave with the letter', () => {
    expect([[60, 'C#'], [59, 'Cb'], [67, 'G#m'], [70, 'C'], [70, 'B'], [60, 'C'], [66, 'G'], [63, 'Eb']].map(([p, k]) => t.pitchLabel(p as number, k as string))).toEqual(['B#3', 'Cb4', 'F##4', 'Bb4', 'A#4', 'C4', 'F#4', 'Eb4']);
  });
  it('puts chords near one another, and a progression makes a clip with no fault', () => {
    expect(t.chordPitches('Am')).toEqual([57, 60, 64]);
    expect(t.chordPitches('F')).toEqual([57, 60, 65]);
    expect(() => t.chordPitches('H')).toThrow(/No such chord/);
    const c = t.progression(['Am', 'F', 'C', 'G']);
    expect(c.beats).toBe(16);
    expect(c.notes).toHaveLength(16);
    expect(t.clipFaults(c)).toEqual([]);
    expect([...t.soundingAt(c.notes, 4.5)].sort((a, b) => a - b)).toEqual([41, 57, 60, 65]);
    expect(t.soundingAt(c.notes, 3.9).size).toBe(0);
  });
  it('says in words what cannot be played', () => {
    expect(t.clipFaults(null)).toEqual(['beats must be above 0', 'notes must be a list']);
    expect(t.clipFaults({ beats: 4, notes: [{ id: 'a', pitch: 128, velocity: 0, startBeat: 4, durationBeats: 0 }, { id: 'a', pitch: 60, velocity: 1, startBeat: 0, durationBeats: 1 }] })).toHaveLength(5);
  });
});

/** As much of Web Audio as the transport asks, on a clock the test moves. */
function fakeAudio() {
  const started: { hz: number; at: number }[] = [], stops: number[] = [];
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
  const node = () => ({ connect() {}, disconnect() {} });
  const ctx = { currentTime: 0, state: 'running', destination: {}, resume: async () => {}, close: async () => {},
    createDynamicsCompressor: node, createGain: () => ({ ...node(), gain: param() }), createBiquadFilter: () => ({ ...node(), type: '', frequency: param() }),
    createOscillator: () => { const o = { ...node(), type: '', frequency: param(), onended: null, start: (at: number) => started.push({ hz: Math.round(o.frequency.value), at }), stop: (at: number) => stops.push(at) }; return o; } };
  return { ctx, started, stops };
}
interface Transport { play(): Promise<void>; pause(): void; seek(b: number): void; setBpm(n: number): void; setClip(c: Clip): void; noteOn(p: number): void; noteOff(p: number): void; readonly beat: number; readonly playing: boolean; readonly bpm: number }
describe('sound-transport', () => {
  const four: Clip = { beats: 4, notes: [0, 1, 2, 3].map((b) => ({ id: `n${b}`, pitch: 69, velocity: 100, startBeat: b, durationBeats: 0.5 })) };
  const setup = () => {
    vi.useFakeTimers();
    const audio = fakeAudio(), { createTransport } = run<{ createTransport(o: object): Transport }>('sound-transport', ['createTransport']);
    const t = createTransport({ context: () => audio.ctx, bpm: 120 }); t.setClip(four);
    const pass = async (s: number) => { for (let i = 0; i < Math.round(s / 0.025); i++) { audio.ctx.currentTime += 0.025; await vi.advanceTimersByTimeAsync(25); } };
    return { ...audio, t, pass };
  };
  it('starts every note of a loop once, on the audio clock, lap after lap', async () => {
    const { t, started, pass } = setup();
    await t.play(); await pass(4.5);
    expect(started.filter((s) => s.at < 4).map((s) => +s.at.toFixed(3))).toEqual([0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5]);
    expect(t.beat).toBeCloseTo(1, 5);
    t.pause(); vi.useRealTimers();
  });
  it('keeps its place when the tempo changes, when it is held and when it is moved', async () => {
    const { t, started, pass } = setup();
    await t.play(); await pass(0.75); expect(t.beat).toBeCloseTo(1.5, 5);
    t.setBpm(60); expect(t.beat).toBeCloseTo(1.5, 5); await pass(1); expect(t.beat).toBeCloseTo(2.5, 5);
    t.pause(); expect(t.playing).toBe(false); const n = started.length; await pass(1); expect(started.length).toBe(n); expect(t.beat).toBeCloseTo(2.5, 5);
    t.seek(3); await t.play(); expect(t.beat).toBeCloseTo(3, 5); expect(started.length).toBe(n + 1);
    t.setBpm(9999); expect(t.bpm).toBe(300); t.pause(); vi.useRealTimers();
  });
  it('plays nothing late after the tab slept, and one voice a held key', async () => {
    const { t, ctx, started, stops, pass } = setup();
    await t.play(); await pass(0.5); const n = started.length;
    ctx.currentTime += 60; await vi.advanceTimersByTimeAsync(25);
    expect(started.length - n).toBeLessThanOrEqual(1);
    t.pause(); const k = started.length; t.noteOn(60); t.noteOn(60); expect(started.length).toBe(k + 1);
    const s = stops.length; t.noteOff(60); t.noteOff(60); expect(stops.length).toBe(s + 1); vi.useRealTimers();
  });
});

describe('piano-roll and piano-keys', () => {
  it('lays a clip out in whole bars, twelve pitches at least, and finds the cell under a finger', () => {
    const { rollLayout } = run<{ rollLayout(c: Clip, o?: object): { min: number; max: number; rows: number; beats: number; box(n: Note): { x: number; y: number; w: number; h: number }; cell(x: number, y: number): { beat: number; pitch: number } } }>('piano-roll', ['rollLayout']);
    const empty = rollLayout({ beats: 1, notes: [] }); expect([empty.min, empty.max, empty.beats]).toEqual([60, 72, 4]);
    const n: Note = { id: 'a', pitch: 64, velocity: 90, startBeat: 2, durationBeats: 1 }, l = rollLayout({ beats: 5, notes: [n] });
    expect(l.beats).toBe(8); expect(l.max - l.min).toBeGreaterThanOrEqual(12);
    const b = l.box(n); expect(l.cell(b.x + b.w / 2, b.y + b.h / 2)).toEqual({ beat: 2.5, pitch: 64 });
    expect(l.cell(-1, 5)).toEqual({ beat: 0, pitch: l.min }); expect(l.cell(2, -1).pitch).toBe(l.max);
  });
  it('sets black keys over the seam between white ones, and a touch there is theirs', () => {
    const k = run<{ keyGeometry(a: number, b: number): { whites: number; keys: { pitch: number; x: number; w: number }[]; at(x: number, y: number): number | null }; midiNote(d: number[]): unknown }>('piano-keys', ['keyGeometry', 'midiNote']);
    const g = k.keyGeometry(60, 71); expect(g.whites).toBe(7);
    const cs = g.keys.find((x) => x.pitch === 61)!; expect(cs.x + cs.w / 2).toBeCloseTo(1 / 7, 6);
    expect(g.at(1 / 7, 0.2)).toBe(61); expect(g.at(1 / 7 + 0.001, 0.9)).toBe(62); expect(g.at(0.01, 0.2)).toBe(60); expect(g.at(1.2, 0.5)).toBeNull();
    expect(k.midiNote([0x91, 60, 80])).toEqual({ on: true, pitch: 60, velocity: 80 });
    expect(k.midiNote([0x90, 60, 0])).toEqual({ on: false, pitch: 60, velocity: 0 }); expect(k.midiNote([0xb0, 1, 2])).toBeNull();
  });
});

describe('take-grading, audio-chroma, motion-tokens and the pools', () => {
  it('uses each played note once, and says early, late and missed', () => {
    const { gradeTake } = run<{ gradeTake(t: object[], p: object[]): { notes: { id: string; how: string }[]; extra: number; on: number; of: number } }>('take-grading', ['gradeTake']);
    const target = [0, 1, 2, 3].map((b) => ({ id: `${b}`, pitch: 60, startBeat: b }));
    const g = gradeTake(target, [{ pitch: 60, startBeat: 0.05 }, { pitch: 60, startBeat: 0.75 }, { pitch: 60, startBeat: 2.3 }, { pitch: 61, startBeat: 3 }]);
    expect(g.notes.map((n) => n.how)).toEqual(['on', 'early', 'late', 'missed']); expect([g.on, g.of, g.extra]).toEqual([1, 4, 1]);
  });
  it('hears a triad in a spectrum, and nothing in silence', () => {
    const { chromaOf, triadOf } = run<{ chromaOf(d: Float32Array, r: number, n: number): Float32Array; triadOf(c: Float32Array): { name: string; near: number } | null }>('audio-chroma', ['chromaOf', 'triadOf']);
    const db = new Float32Array(4096).fill(-Infinity); for (const p of [57, 60, 64]) db[Math.round(440 * 2 ** ((p - 69) / 12) * 8192 / 48000)] = -20;
    expect(triadOf(chromaOf(db, 48000, 8192))).toMatchObject({ name: 'Am' }); expect(triadOf(chromaOf(new Float32Array(4096).fill(-Infinity), 48000, 8192))).toBeNull();
  });
  it('writes a spring as a CSS curve that starts at 0, rests at 1 and passes it only with a bounce', () => {
    const { springCurve } = run<{ springCurve(o?: object): { ms: number; ease: string } }>('motion-tokens', ['springCurve']);
    const of = (s: { ease: string }) => s.ease.slice(7, -1).split(',').map(Number), calm = of(springCurve()), lively = of(springCurve({ bounce: 0.4 }));
    for (const l of [calm, lively]) { expect(l[0]).toBe(0); expect(l.at(-1)).toBe(1); }
    expect(Math.max(...calm)).toBeLessThanOrEqual(1); expect(Math.max(...lively)).toBeGreaterThan(1.02);
  });
  it('a pool takes its oldest place when it is full', () => {
    const { createPool } = run<{ createPool(n: number, f?: string[]): { add(v: object): number; x: Float32Array } }>('eco-stage', ['createPool']);
    const p = createPool(2, ['x']); expect([p.add({ x: 1 }), p.add({ x: 2 }), p.add({ x: 3 })]).toEqual([0, 1, 0]); expect([...p.x]).toEqual([3, 2]);
  });
});
