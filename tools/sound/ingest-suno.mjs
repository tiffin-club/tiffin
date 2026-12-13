#!/usr/bin/env node
// Brings a sheet of sounds (one WAV from Suno, the sounds one after another with silence between) into the app:
// splits it where it is silent, trims, fades, brings each to its loudness, writes one mp3 per catalog slot into
// app-shell/web/public/sounds/, and tells the catalog which slots now have a file (PRESENT), so the engine fetches them.
//
//   node tools/sound/ingest-suno.mjs <sheet.wav> --kind sfx|ambience [--only tick1,flip] [--noise -45] [--gap 0.25] [--dry-run]
//
// The sounds on the sheet come in the catalog's order (app-shell/src/sound/catalog.ts: SLOTS for sfx, AMBIENCE for
// ambience), or in the order of --only, which names the slots a smaller sheet holds. A sheet whose number of sounds is
// not the number of names is refused with what was found, and nothing is written.
//
// Loudness: sfx -16 LUFS, ambience -24 LUFS (the catalog's LUFS), with a -1.5 dBTP limit. A sound shorter than 400 ms has
// no loudness of its own (EBU R128 measures in 400 ms blocks), so it is measured as if held in one second of silence,
// the same for every short sound, and the limit keeps a tick from being lifted into a crack. 44.1 kHz, 128 kbps mp3.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const REPO = resolve(HERE, '..', '..');
const FADE = 0.015, PRE = 0.01, POST = 0.04, MIN = 0.03, PEAK = 0.841;

/** The catalog, read from its TypeScript source so there is one list of names (it is pure data, with no imports). */
export async function catalogOf(root = REPO) {
  const { transformSync } = createRequire(join(REPO, 'app-shell', 'package.json'))('esbuild');
  const code = transformSync(readFileSync(join(root, 'app-shell/src/sound/catalog.ts'), 'utf8'), { loader: 'ts', format: 'esm' }).code;
  return import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
}

/** The stretches of a file that are not silent, from ffmpeg's silencedetect log; stretches under 30 ms are clicks and are left out. */
export function parseSilence(log, duration) {
  const silent = [];
  let open = null;
  for (const line of log.split('\n')) {
    const a = /silence_start: (-?[\d.]+)/.exec(line), b = /silence_end: (-?[\d.]+)/.exec(line);
    if (a) open = Math.max(0, Number(a[1]));
    if (b) { silent.push([open ?? 0, Number(b[1])]); open = null; }
  }
  if (open !== null) silent.push([open, duration]);
  const sounds = [];
  let at = 0;
  for (const [s, e] of silent) { if (s - at >= MIN) sounds.push({ start: at, end: s }); at = Math.max(at, e); }
  if (duration - at >= MIN) sounds.push({ start: at, end: duration });
  return sounds;
}

/** Which slot each sound on the sheet is: in the order of the names. Throws, listing what was found, when the counts differ. */
export function place(names, sounds) {
  if (sounds.length !== names.length) {
    const found = sounds.map((s, i) => `  ${i + 1}. ${s.start.toFixed(2)}s to ${s.end.toFixed(2)}s (${((s.end - s.start) * 1000).toFixed(0)} ms)`).join('\n');
    throw new Error(`The sheet holds ${sounds.length} sounds and ${names.length} are expected (${names.join(', ')}). Found:\n${found}\nLower --noise (such as -50) to split what is merged, raise it (such as -40) to join what is split, or name the slots with --only.`);
  }
  return sounds.map((s, i) => ({ slot: names[i], ...s }));
}

/** The catalog's source with PRESENT holding `lengths` (slot: milliseconds) besides what it held. Only the lines between its markers change. */
export function presentSource(source, lengths) {
  const m = /(\/\/ @sound-present:start\n)([\s\S]*?)(\/\/ @sound-present:end)/.exec(source);
  if (!m) throw new Error('catalog.ts has no @sound-present markers');
  const all = { ...Object.fromEntries([...m[2].matchAll(/(\w+):\s*(\d+)/g)].map(([, k, v]) => [k, Number(v)])), ...lengths };
  const body = Object.keys(all).sort().map((k) => `${k}: ${all[k]}`);
  const lines = [];
  for (let i = 0; i < body.length; i += 6) lines.push('  ' + body.slice(i, i + 6).join(', ') + ',');
  const lit = body.length ? `{\n${lines.join('\n')}\n}` : '{}';
  return source.slice(0, m.index) + m[1] + `export const PRESENT: Readonly<Record<string, number>> = ${lit};\n` + m[3] + source.slice(m.index + m[0].length);
}

const ff = (args) => {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-y', ...args], { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.error) throw new Error('ffmpeg is needed on the path: ' + r.error.message);
  return { ok: r.status === 0, log: r.stderr };
};
const seconds = (file) => {
  const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' });
  const d = Number.parseFloat(r.stdout);
  if (!Number.isFinite(d)) throw new Error(`ffprobe cannot read ${file}`);
  return d;
};

/** The integrated loudness of a stretch of the sheet (LUFS); a sound under a second is measured held in a second of silence. */
function measure(input, start, dur, target) {
  const { log } = ff(['-ss', String(start), '-t', String(dur), '-i', input, '-af', `apad=whole_dur=1,loudnorm=I=${target}:TP=-1.5:LRA=11:print_format=json`, '-f', 'null', '-']);
  const j = /\{[^{}]*"input_i"[^{}]*\}/.exec(log);
  const i = j ? Number.parseFloat(JSON.parse(j[0]).input_i) : Number.NaN;
  if (!Number.isFinite(i) || i < -70) throw new Error('a sound on the sheet is silent or too quiet to measure');
  return i;
}

/** Ingests a sheet. `root` is the repository (a test passes a copy); `dry` writes nothing. Returns what it made, slot by slot. */
export async function ingest({ input, kind, only, noise = -45, gap = 0.25, dry = false, root = REPO }) {
  const cat = await catalogOf(root);
  if (kind !== 'sfx' && kind !== 'ambience') throw new Error('--kind is sfx or ambience');
  const all = kind === 'sfx' ? [...cat.SLOTS] : [...cat.AMBIENCE];
  const names = only ?? all;
  for (const n of names) if (!all.includes(n)) throw new Error(`${n} is not a ${kind} slot (${all.join(', ')})`);
  if (!existsSync(input)) throw new Error(`${input} does not exist`);
  const total = seconds(input);
  const { log } = ff(['-i', input, '-af', `silencedetect=noise=${noise}dB:d=${gap}`, '-f', 'null', '-']);
  const sounds = place(names, parseSilence(log, total));
  const target = cat.LUFS[kind], out = join(root, 'app-shell/web/public/sounds', kind);
  if (!dry) mkdirSync(out, { recursive: true });
  const made = [];
  sounds.forEach((s, i) => {
    const start = Math.max(0, s.start - PRE), next = sounds[i + 1]?.start ?? total;
    const end = Math.min(s.end + POST, next, total), dur = end - start;
    const lufs = measure(input, start, dur, target), gain = Math.min(30, target - lufs);
    const chain = `volume=${gain.toFixed(2)}dB,alimiter=limit=${PEAK}:attack=1:release=20:level=disabled,afade=t=in:d=${FADE},afade=t=out:st=${Math.max(0, dur - FADE).toFixed(3)}:d=${FADE}`;
    const file = join(out, s.slot + '.mp3');
    if (dry) { made.push({ slot: s.slot, start, end, ms: Math.round(dur * 1000), lufs, gain }); return; }
    const r = ff(['-ss', String(start), '-t', String(dur), '-i', input, '-af', chain, '-ar', '44100', '-codec:a', 'libmp3lame', '-b:a', '128k', '-map_metadata', '-1', file]);
    if (!r.ok) throw new Error(`ffmpeg failed on ${s.slot}:\n${r.log.split('\n').slice(-6).join('\n')}`);
    made.push({ slot: s.slot, start, end, ms: Math.round(seconds(file) * 1000), lufs, gain, bytes: statSync(file).size });
  });
  if (!dry) {
    const cf = join(root, 'app-shell/src/sound/catalog.ts');
    writeFileSync(cf, presentSource(readFileSync(cf, 'utf8'), Object.fromEntries(made.map((m) => [m.slot, m.ms]))));
  }
  return made;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const a = process.argv.slice(2), flag = (n) => { const i = a.indexOf(n); return i < 0 ? undefined : a[i + 1]; };
  const input = a.find((x, i) => !x.startsWith('--') && !(i > 0 && a[i - 1].startsWith('--') && a[i - 1] !== '--dry-run'));
  if (!input || a.includes('--help')) { console.log('usage: node tools/sound/ingest-suno.mjs <sheet.wav> --kind sfx|ambience [--only a,b] [--noise -45] [--gap 0.25] [--dry-run]'); process.exit(input ? 0 : 2); }
  try {
    const made = await ingest({ input: resolve(input), kind: flag('--kind'), only: flag('--only')?.split(','), noise: Number(flag('--noise') ?? -45), gap: Number(flag('--gap') ?? 0.25), dry: a.includes('--dry-run') });
    for (const m of made) console.log(`${m.slot.padEnd(8)} ${m.start.toFixed(2)}-${m.end.toFixed(2)}s  ${String(m.ms).padStart(6)} ms  ${m.lufs.toFixed(1)} LUFS measured, ${m.gain >= 0 ? '+' : ''}${m.gain.toFixed(1)} dB${m.bytes ? `  ${m.bytes} B` : ''}`);
    console.log(a.includes('--dry-run') ? 'dry run: nothing written' : `${made.length} written to app-shell/web/public/sounds/, PRESENT updated`);
  } catch (e) { console.error(e.message); process.exit(1); }
}
