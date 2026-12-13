import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { REPO, catalogOf, ingest, parseSilence, place, presentSource } from './ingest-suno.mjs';

const have = spawnSync('ffmpeg', ['-version']).status === 0 && spawnSync('ffprobe', ['-version']).status === 0;
const ffmpeg = (...a) => { const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-y', ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stderr; };

/** A sheet as Suno gives one: sounds (noise bursts of a length and a level) one after another with half a second of silence between. */
function sheet(dir, bursts, name = 'sheet.wav') {
  const args = [], parts = [];
  const fmt = 'aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=mono';
  bursts.forEach(([d, a], i) => {
    args.push('-f', 'lavfi', '-i', `anoisesrc=d=${d}:c=pink:a=${a}:r=44100`, '-f', 'lavfi', '-t', '0.5', '-i', 'anullsrc=r=44100:cl=mono');
    parts.push(`[${i * 2}]${fmt}[b${i}]`, `[${i * 2 + 1}]${fmt}[s${i}]`);
  });
  const chain = bursts.map((_, i) => `[b${i}][s${i}]`).join('');
  const file = join(dir, name);
  ffmpeg(...args, '-filter_complex', `${parts.join(';')};${chain}concat=n=${bursts.length * 2}:v=0:a=1[o]`, '-map', '[o]', file);
  return file;
}
/** A copy of the repository's catalog in a place of its own, so a test never writes into the real one. */
function root() {
  const r = mkdtempSync(join(tmpdir(), 'ingest-'));
  mkdirSync(join(r, 'app-shell/src/sound'), { recursive: true });
  cpSync(join(REPO, 'app-shell/src/sound/catalog.ts'), join(r, 'app-shell/src/sound/catalog.ts'));
  return r;
}
const loudness = (file) => {
  const log = ffmpeg('-i', file, '-af', 'loudnorm=I=-16:print_format=json', '-f', 'null', '-');
  return Number.parseFloat(JSON.parse(/\{[^{}]*"input_i"[^{}]*\}/.exec(log)[0]).input_i);
};
const probe = (file, entry) => spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries', `stream=${entry}`, '-of', 'csv=p=0', file], { encoding: 'utf8' }).stdout.trim();

test('splits where the sheet is silent, and leaves out a click', () => {
  const log = 'silence_start: 0.5\nsilence_end: 1.0 | silence_duration: 0.5\nsilence_start: 1.02\nsilence_end: 1.5 | silence_duration: 0.48\nsilence_start: 2.0';
  assert.deepEqual(parseSilence(log, 2.0).map((x) => [x.start, x.end]), [[0, 0.5], [1.5, 2.0]]);
  // a sheet that begins in silence begins its first sound after it, and one that is only silence has none
  assert.deepEqual(parseSilence('silence_start: 0\nsilence_end: 0.5 | x\nsilence_start: 1', 1).map((x) => [x.start, x.end]), [[0.5, 1]]);
  assert.equal(parseSilence('silence_start: 0', 1).length, 0);
});

test('refuses a sheet with the wrong number of sounds and says what it found', () => {
  assert.throws(() => place(['a', 'b', 'c'], [{ start: 0, end: 1 }]), /holds 1 sounds and 3 are expected \(a, b, c\)[\s\S]*1\. 0\.00s to 1\.00s/);
  assert.deepEqual(place(['a', 'b'], [{ start: 0, end: 1 }, { start: 2, end: 3 }]).map((x) => x.slot), ['a', 'b']);
});

test('rewrites only the lines between the markers, keeps what was there, and reads back what it wrote', () => {
  const real = readFileSync(join(REPO, 'app-shell/src/sound/catalog.ts'), 'utf8');
  const one = presentSource(real, { flip: 380, knock2: 210 });
  const two = presentSource(one, { flip: 400, tick1: 90 });
  assert.match(two, /flip: 400/);
  assert.match(two, /knock2: 210/);
  assert.match(two, /tick1: 90/);
  assert.doesNotMatch(two, /flip: 380/);
  const before = real.split('// @sound-present:start')[0], after = real.split('// @sound-present:end')[1];
  assert.ok(two.startsWith(before) && two.endsWith(after));
  assert.throws(() => presentSource('export const X = 1;', {}), /markers/);
});

test('reads its names from the catalog the app uses', async () => {
  const c = await catalogOf();
  assert.equal(c.SLOTS.length, 16);
  assert.deepEqual([...c.AMBIENCE], ['wind', 'water', 'city', 'night']);
  assert.deepEqual(c.LUFS, { sfx: -16, ambience: -24 });
});

test('ingests a sheet of sounds into one mp3 a slot, at 44.1 kHz and 128 kbps, loudness and peak held, ends faded', { skip: !have }, async () => {
  const cat = await catalogOf(), dir = mkdtempSync(join(tmpdir(), 'sheet-')), r = root(), real = readFileSync(join(REPO, 'app-shell/src/sound/catalog.ts'), 'utf8');
  // sixteen sounds of different lengths and levels; slots 7 and 8 (tick1, tick2) are the long ones that have a loudness of their own
  const bursts = cat.SLOTS.map((slot, i) => (slot.startsWith('tick') ? [1.2, i === 6 ? 0.04 : 0.5] : [0.12 + (i % 4) * 0.08, 0.1 + (i % 5) * 0.12]));
  const input = sheet(dir, bursts);
  const made = await ingest({ input, kind: 'sfx', root: r });
  assert.deepEqual(made.map((m) => m.slot), [...cat.SLOTS]);
  const out = join(r, 'app-shell/web/public/sounds/sfx');
  assert.deepEqual(readdirSync(out).sort(), cat.SLOTS.map((s) => s + '.mp3').sort());
  for (const m of made) {
    const f = join(out, m.slot + '.mp3');
    assert.equal(probe(f, 'sample_rate'), '44100');
    assert.ok(Math.abs(Number(probe(f, 'bit_rate')) - 128000) < 8000, m.slot + ' bitrate ' + probe(f, 'bit_rate'));
    const peak = /max_volume: (-?[\d.]+) dB/.exec(ffmpeg('-i', f, '-af', 'volumedetect', '-f', 'null', '-'))[1];
    assert.ok(Number(peak) <= -0.5, `${m.slot} peaks at ${peak} dB`);
    // the first three milliseconds are inside the fade-in
    const head = /max_volume: (-?[\d.]+) dB/.exec(ffmpeg('-t', '0.003', '-i', f, '-af', 'volumedetect', '-f', 'null', '-'))[1];
    assert.ok(Number(head) < Number(peak) - 12, `${m.slot} starts at ${head} dB, peaks at ${peak} dB`);
  }
  // the two long sounds, a quiet one and a loud one, end at the same loudness
  const [a, b] = ['tick1', 'tick2'].map((s) => loudness(join(out, s + '.mp3')));
  assert.ok(Math.abs(a - b) < 1.5, `tick1 ${a} LUFS, tick2 ${b} LUFS`);
  assert.ok(Math.abs(b + 16) < 1.5, `tick2 is ${b} LUFS, not -16`);
  // the catalog now says which slots have a file
  const written = readFileSync(join(r, 'app-shell/src/sound/catalog.ts'), 'utf8');
  for (const m of made) assert.match(written, new RegExp(`\\b${m.slot}: ${m.ms}\\b`));
  assert.ok(existsSync(join(REPO, 'app-shell/src/sound/catalog.ts')));
  assert.equal(readFileSync(join(REPO, 'app-shell/src/sound/catalog.ts'), 'utf8'), real, 'the real catalog is not touched by a test');
});

test('an ambience is brought to -24 LUFS', { skip: !have }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sheet-')), r = root();
  const input = sheet(dir, [[3, 0.5], [3, 0.2], [3, 0.35], [3, 0.1]]);
  const made = await ingest({ input, kind: 'ambience', root: r });
  assert.deepEqual(made.map((m) => m.slot), ['wind', 'water', 'city', 'night']);
  for (const m of made) {
    const l = loudness(join(r, 'app-shell/web/public/sounds/ambience', m.slot + '.mp3'));
    assert.ok(Math.abs(l + 24) < 1.5, `${m.slot} is ${l} LUFS`);
  }
});

test('writes nothing for a sheet with the wrong count, nor for a dry run', { skip: !have }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sheet-')), r = root();
  const three = sheet(dir, [[0.3, 0.3], [0.3, 0.3], [0.3, 0.3]]);
  await assert.rejects(ingest({ input: three, kind: 'sfx', root: r }), /holds 3 sounds and 16 are expected/);
  assert.ok(!existsSync(join(r, 'app-shell/web/public/sounds/sfx')));
  const made = await ingest({ input: three, kind: 'sfx', only: ['flip', 'out', 'drop'], dry: true, root: r });
  assert.deepEqual(made.map((m) => m.slot), ['flip', 'out', 'drop']);
  assert.ok(!existsSync(join(r, 'app-shell/web/public/sounds/sfx')));
  assert.equal(readFileSync(join(r, 'app-shell/src/sound/catalog.ts'), 'utf8'), readFileSync(join(REPO, 'app-shell/src/sound/catalog.ts'), 'utf8'));
  await assert.rejects(ingest({ input: three, kind: 'sfx', only: ['beep'], root: r }), /not a sfx slot/);
});
