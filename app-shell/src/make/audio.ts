/*
 * Audio as a mechanical directive (2026-12-27): a work is heard as well as seen, and tiffin holds no TTS key of its own.
 * Sound ON from the first tap is its own line; the TTS rule carries the audio an agent brings; the synth rule is the
 * handbook's Part 10 fallback for an interactive or game work with no audio file of its own — Web Audio makes its sound
 * in code, from the first tap. Both IF / THEN lines are quoted by the connector's instructions, /mcp/skill, /llms.txt,
 * publish_page's parameters and find_capabilities kind sound; a page with no sound at all (no audio file, no <audio>, no
 * Web Audio synth) answers NO_AUDIO_ASSET in advice.
 *
 * Rewritten 2026-12-27 (owner): the default is free, zero-key audio — open-source TTS and CC0 / royalty-free BGM —
 * never a harsh synthetic Web Audio beep. The synth is the last fallback for an interactive or game work and nothing more.
 *
 * 2026-12-28 (opt-out): a work that is editorial — a story, a briefing, a chart, a radar, an informational page — carries
 * free TTS narration and CC0 music by default, unless the person turns sound off; an interactive or game work (3D world,
 * game, simulation, creative tool) is not asked for a recording, and its own synth sound or its silence costs it nothing.
 * A Web Audio synth is a sound a page makes, and no audio asset: hasAudio reads only a recording or an <audio> source, so
 * a synth alone still answers NO_AUDIO_ASSET on an editorial page.
 */
/** Sound on by default: heard from the first tap, no sound-on button, no mute wall, one tap off; in a chat's card the platform keeps it silent until its own button is pressed (src/play/sound.ts, owner 12-28). One text, read wherever an agent reads tiffin. */
export const SOUND_DIRECTIVE = 'IF sound -> ON from the first tap: NO sound-on button, NO tap-to-start or mute wall; one tap turns it off. In chats, tiffin unmutes it.';
/** The IF / THEN line for sound an editorial work carries by default (opt-out since 2026-12-28): zero-key open-source voice and CC0 music, never tiffin's key and never a beep; an interactive or game work is not asked for it. */
export const TTS_DIRECTIVE = 'IF editorial (story, chart, radar, guide) -> sound ON by default (opt-out), made for this work, never silent: zero-key open TTS (Kokoro 82M: EN/JA/ZH; Qwen3-TTS or Piper: Korean + 10+ languages) or CC0 BGM (SFXMint, FreePD, OpenGameArt, ACE-Step) as .mp3/.wav/.m4a/.ogg. NO house TTS key.';
/** The handbook's Part 10, as a last fallback: an interactive or game work with no audio file of its own may make its sound in Web Audio, from the first tap. */
export const SYNTH_DIRECTIVE = 'IF an interactive or game work has no recording -> CC0 loop or open TTS first; last resort Web Audio synth from the first tap: 20 ms filtered-noise button, 120→50 Hz landing + click.';
/** The code an answer gives a page with no sound at all: a condition the agent can act on. */
export const NO_AUDIO_ASSET = 'NO_AUDIO_ASSET: If this work benefits from narration/podcast/sound, bring audio: zero-key open-source TTS (Kokoro 82M for EN/JA/ZH; Qwen3-TTS or Piper for Korean and 10+ languages) or CC0/royalty-free BGM (SFXMint, Uncommon Ear, FreePD, OpenGameArt, ACE-Step 1.5 MIT) as .mp3/.wav/.m4a/.ogg via assets or bundle/update_page; a Web Audio synth is not counted as audio. tiffin provides NO house TTS key.';
/**
 * Free audio an agent brings with no key and no house account (2026-12-27): open-source TTS by language, CC0 /
 * royalty-free music and loops, and the licences each carries. Data, read by kind sound, get_model_guide and the spec.
 */
export const FREE_AUDIO = {
  tts: [
    { name: 'Kokoro 82M', languages: 'English, Japanese, Chinese and more', licence: 'Apache-2.0', key: 'none', note: '82M parameters, runs locally in the agent\'s own session; the default voice for English, Japanese and Chinese.' },
    { name: 'Qwen3-TTS', languages: 'Korean and 10+ languages', licence: 'Apache-2.0', key: 'none', note: 'Korean first: natural prosody and voice design from a short text description.' },
    { name: 'Piper', languages: 'Korean and 10+ languages', licence: 'MIT', key: 'none', note: 'small, fast, runs on a CPU; one voice model per language.' },
  ],
  bgm: [
    { name: 'SFXMint', kind: 'CC0 loops and effects (MCP)', licence: 'CC0-1.0', key: 'none', note: 'CC0 music loops and one-shot effects served as an MCP server, or taken as loops.' },
    { name: 'Uncommon Ear', kind: 'CC0 packs', licence: 'CC0-1.0', key: 'none', note: 'CC0 music packs.' },
    { name: 'FreePD', kind: 'public-domain music', licence: 'CC0-1.0', key: 'none', note: 'public-domain tracks by mood and tempo.' },
    { name: 'OpenGameArt', kind: 'CC0 packs', licence: 'CC0-1.0', key: 'none', note: 'CC0 music and loops; check each pack\'s line.' },
    { name: 'ACE-Step 1.5', kind: 'generated music in the agent\'s own session', licence: 'MIT', key: 'none', note: 'make a track to the scene\'s tempo and length.' },
  ],
  rule: 'Zero-key open-source TTS and CC0 / royalty-free BGM come before any synthetic Web Audio beep: a story, briefing, chart, radar or guide brings narration and music by default (opt-out, unless the person turns sound off), and a beep is never audio — it is the last fallback for an interactive or game work alone.',
  credit: 'Credit on the page what is not CC0; CC0 needs no credit, and a line of attribution is always welcome.',
} as const;
export const AUDIO_FILE = /\.(?:mp3|m4a|ogg|wav)$/i;
const AUDIO_REF = /\.(?:mp3|m4a|ogg|wav)\b/i;
type AudioFile = { name: string; bytes?: Uint8Array };
/** Web Audio making sound in code: a synth node or a buffer the page fills itself, wired to the output and started. */
const SYNTH = /\bcreateOscillator\s*\(|\bcreateBufferSource\s*\(|\bcreatePeriodicWave\s*\(|\bnew\s+OscillatorNode\b|\bnew\s+AudioBufferSourceNode\b|\bTone\.(?:Synth|Oscillator|OmniOscillator|Noise|MembraneSynth|MetalSynth|AMSynth|FMSynth)\b/;
const WIRED = /\.connect\s*\(/, STARTED = /\.start\s*\(/;
const codeOf = (html: string, files: readonly { name: string; bytes?: Uint8Array }[]): string => `${html}\n${files
  .filter((f) => /\.m?js$/i.test(f.name) && f.bytes).map((f) => new TextDecoder().decode(f.bytes)).join('\n')}`;
/** Whether the page synthesises its sound with Web Audio (AudioContext, an oscillator or a buffer), wired and started. */
export function hasSynthSound(html: string, files: readonly { name: string; bytes?: Uint8Array }[] = []): boolean {
  const code = codeOf(html, files);
  return SYNTH.test(code) && WIRED.test(code) && STARTED.test(code);
}
/** The shortest decoded bytes a data:audio recording may be: it is past the 124-byte SILENT wake clip (src/play/sound.ts). */
const MIN_AUDIO_BYTES = 1024;
const asciiAt = (b: Uint8Array, at: number, text: string): boolean => {
  if (b.length < at + text.length) return false;
  for (let i = 0; i < text.length; i++) if (b[at + i] !== text.charCodeAt(i)) return false;
  return true;
};
/** Whether the first bytes open a recording a phone plays: WAV, MP3 (ID3 or frame sync), Ogg, FLAC, MP4/M4A or WebM. */
export function audioHeader(bytes: Uint8Array): boolean {
  if (asciiAt(bytes, 0, 'RIFF') && asciiAt(bytes, 8, 'WAVE')) return true;
  if (asciiAt(bytes, 0, 'ID3') || asciiAt(bytes, 0, 'OggS') || asciiAt(bytes, 0, 'fLaC')) return true;
  const b0 = bytes[0], b1 = bytes[1];
  if (b0 === 0xff && b1 !== undefined && (b1 & 0xe0) === 0xe0 && (b1 & 0x18) !== 0x08 && (b1 & 0x06) !== 0x00) return true;
  if (asciiAt(bytes, 4, 'ftyp')) return true;
  if (b0 === 0x1a && b1 === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return true;
  return false;
}
/**
 * Whether a delivered file is a recording a phone plays: its name ends in an audio extension, and the bytes that came
 * with it (every preview and upload brings them) are at least past the wake clip and open with an audio header. A
 * name given with no bytes is a listing, or a test fixture, and its name alone is read. A 0-byte silence.mp3 or a
 * 10-byte fake.mp3 was counted as a recording by its name alone (G3f, G3g, 2026-12-28).
 */
export function isRealAudioFile(file: AudioFile): boolean {
  if (!AUDIO_FILE.test(file.name)) return false;
  if (file.bytes === undefined) return true;
  return file.bytes.length >= MIN_AUDIO_BYTES && audioHeader(file.bytes);
}
/**
 * Whether a data: URI holds a real recording: base64 audio past the wake-clip length whose first bytes carry an audio
 * header. A one-byte `data:audio/mpeg;base64,AA==` or the 124-byte SILENT clip is no recording.
 */
export function isRealAudioDataUri(uri: string): boolean {
  const m = /^data:audio\/[a-z0-9.+-]+(?:;[a-z0-9.+-]+=[^;,]*)*;base64,([A-Za-z0-9+/=\s]+)$/i.exec(uri.trim());
  if (!m) return false;
  const clean = m[1]!.replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(clean) || clean.length % 4 === 1) return false;
  const pad = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  if (Math.floor((clean.length * 3) / 4) - pad < MIN_AUDIO_BYTES) return false;
  try {
    const bin = atob(clean.slice(0, 64));
    return audioHeader(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  } catch {
    return false;
  }
}
const DATA_AUDIO = /data:audio\/[a-z0-9.+-]+(?:;[a-z0-9.+-]+=[^,\s"'`)]*)*;base64,[A-Za-z0-9+/=]+/gi;
/** Whether any data:audio URI written in the text holds a real recording. */
export function hasRealAudioDataUri(text: string): boolean {
  for (const m of text.matchAll(DATA_AUDIO)) if (isRealAudioDataUri(m[0])) return true;
  return false;
}
/** The html without its comments, so a tag written inside <!-- --> is no tag. */
export function stripHtmlComments(html: string): string {
  return html.replace(/<!--[\s\S]*?-->/g, '');
}
interface JsPart { kind: 'code' | 'string' | 'comment'; text: string; body?: string }
const REGEX_BEFORE = /(?:^|[=(:,;[!&|?{}+\-*%^~<>])\s*$/;
const REGEX_WORD = /\b(?:return|typeof|case|in|of|delete|void|throw|new|yield|await|else|do)$/;
/** JavaScript split into code, string literals and comments, so no gate reads a word that stands only in a comment or a string. */
function lexJs(src: string): JsPart[] {
  const out: JsPart[] = [];
  let code = '';
  let i = 0;
  const flush = (): void => { if (code) { out.push({ kind: 'code', text: code }); code = ''; } };
  while (i < src.length) {
    const c = src[i]!, n = src[i + 1];
    if (c === '/' && n === '/') {
      flush();
      let j = i + 2;
      while (j < src.length && src[j] !== '\n' && src[j] !== '\r') j++;
      out.push({ kind: 'comment', text: src.slice(i, j) }); i = j; continue;
    }
    if (c === '/' && n === '*') {
      flush();
      let j = i + 2;
      while (j < src.length && !(src[j] === '*' && src[j + 1] === '/')) j++;
      j = Math.min(src.length, j + 2);
      out.push({ kind: 'comment', text: src.slice(i, j) }); i = j; continue;
    }
    if (c === '/' && n !== undefined) {
      const before = code.trimEnd(), prev = out[out.length - 1];
      if (prev?.kind !== 'string' && (before === '' || REGEX_BEFORE.test(before) || REGEX_WORD.test(before))) {
        let j = i + 1, inClass = false;
        while (j < src.length) {
          const d = src[j]!;
          if (d === '\\') { j += 2; continue; }
          if (d === '[') inClass = true; else if (d === ']') inClass = false;
          else if (d === '/' && !inClass) { j++; break; }
          else if (d === '\n' || d === '\r') break;
          j++;
        }
        code += src.slice(i, j); i = j; continue;
      }
    }
    if (c === '"' || c === "'" || c === '`') {
      flush();
      let j = i + 1, closed = false;
      while (j < src.length) {
        const d = src[j]!;
        if (d === '\\') { j += 2; continue; }
        if (d === c) { j++; closed = true; break; }
        if (c !== '`' && (d === '\n' || d === '\r')) break;
        j++;
      }
      const text = src.slice(i, j);
      out.push({ kind: 'string', text, body: closed ? text.slice(1, -1) : text.slice(1) }); i = j; continue;
    }
    code += c; i++;
  }
  flush();
  return out;
}
/** JavaScript with its comments cut out. */
export function stripJsComments(src: string): string {
  return lexJs(src).filter((p) => p.kind !== 'comment').map((p) => p.text).join('');
}
/** JavaScript with its comments cut and each string's body blanked, at the same length, so regexes read code only. */
export function maskJsStrings(src: string): string {
  return lexJs(src).filter((p) => p.kind !== 'comment').map((p) => {
    if (p.kind !== 'string') return p.text;
    const q = p.text[0]!;
    return p.text.length >= 2 ? q + ' '.repeat(p.text.length - 2) + p.text[p.text.length - 1]! : p.text;
  }).join('');
}
const audioCallee = (name: string): boolean => {
  const tail = name.slice(name.lastIndexOf('.') + 1);
  if (tail === 'Audio' || tail === 'Howl' || tail === 'fetch' || tail === 'decodeAudioData') return true;
  if (/^Tone\.(?:Sampler|Player|Players|GrainPlayer|BufferSource)$/.test(name)) return true;
  return /^(?:load|play|make|create)(?:Audio|Sound|Music|Track|Bgm|Song)$/i.test(tail);
};
/** The callees of the calls that enclose a position in the masked code. */
function callsAround(masked: string, at: number): string[] {
  const names: string[] = [];
  let p = 0, b = 0, c = 0;
  for (let i = at - 1; i >= Math.max(0, at - 4000); i--) {
    const ch = masked[i]!;
    if (ch === ')') p++;
    else if (ch === ']') b++;
    else if (ch === '}') c++;
    else if (ch === '(') {
      if (p > 0) p--; else {
        const m = /([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\s*$/.exec(masked.slice(Math.max(0, i - 120), i).trimEnd());
        if (m) names.push(m[1]!);
      }
    } else if (ch === '[') { if (b > 0) b--; }
    else if (ch === '{') { if (c > 0) c--; }
    else if ((ch === ';' || ch === '\n' || ch === '\r') && p === 0 && b === 0 && c === 0) break;
  }
  return names;
}
/** Whether a string naming an audio file at this position is loaded by the page: a call to Audio, fetch, a sampler or a player, or a src assignment. */
function loadsAudio(masked: string, at: number): boolean {
  const before = masked.slice(Math.max(0, at - 400), at);
  if (/\.src\s*=\s*[^;{}]*$/.test(before)) return true;
  return callsAround(masked, at).some(audioCallee);
}
/** Whether JavaScript loads a recording: a validated data:audio URI, a web address, or a path in an audio call or a src assignment that matches a delivered file — never a mere mention in a comment or a bare string. */
export function audioRefInCode(code: string, files: readonly AudioFile[] = []): boolean {
  const live = stripJsComments(code);
  if (hasRealAudioDataUri(live)) return true;
  const masked = maskJsStrings(live);
  let at = 0;
  for (const part of lexJs(live)) {
    if (part.kind === 'string' && loadsAudio(masked, at) && validAudioSource(part.body ?? '', files)) return true;
    at += part.text.length;
  }
  return false;
}
/**
 * Whether JavaScript loads an audio source it cannot play: a string written whole as the argument of an audio call or a
 * src assignment (new Audio, fetch, a sampler, .src = ...) that names a local audio path not among the delivered files,
 * or a data:audio URI that holds no recording. `new Audio("/sub/../nope.mp3")` with no such file is a broken source,
 * not sound by some other way (G3d, 2026-12-28). A path built in code (`'sound/' + n + '.mp3'`) is not judged here.
 */
export function missingAudioInCode(code: string, files: readonly AudioFile[] = []): boolean {
  const live = stripJsComments(code), masked = maskJsStrings(live);
  let at = 0;
  for (const part of lexJs(live)) {
    const end = at + part.text.length;
    if (part.kind === 'string' && loadsAudio(masked, at)) {
      const body = (part.body ?? '').trim();
      const built = body.includes('${') || live.slice(0, at).trimEnd().endsWith('+') || live.slice(end).trimStart().startsWith('+');
      const named = AUDIO_REF.test(body) || /^data:audio\//i.test(body);
      if (!built && named && !validAudioSource(body, files)) return true;
    }
    at = end;
  }
  return false;
}
/** Whether JavaScript creates an <audio> or <video> element itself (`document.createElement('audio')`), in code and not in a string. */
export function createsMediaElement(code: string): boolean {
  const live = stripJsComments(code), masked = maskJsStrings(live);
  let at = 0;
  for (const part of lexJs(live)) {
    if (part.kind === 'string' && (part.body === 'audio' || part.body === 'video') && /\bcreateElement\s*\(\s*$/.test(masked.slice(Math.max(0, at - 40), at))) return true;
    at += part.text.length;
  }
  return false;
}
const attrOf = (tag: string, name: string): string | null => {
  const m = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>]+))`, 'i').exec(tag);
  return m ? (m[1] ?? m[2] ?? m[3] ?? '') : null;
};
/**
 * A page's own path: './', '/', and a leading 'assets/' all name the same file the page was sent with, and a query or
 * hash is not part of its name (src/page/paths.ts). Null for a path that climbs or is not whole.
 */
function pagePath(raw: string): string | null {
  let p = raw.trim();
  const cut = p.search(/[?#]/);
  if (cut >= 0) p = p.slice(0, cut);
  try { p = decodeURIComponent(p); } catch { return null; }
  for (;;) {
    if (p.startsWith('./')) { p = p.slice(2); continue; }
    if (p.startsWith('/')) { p = p.slice(1); continue; }
    if (/^assets\//i.test(p)) { p = p.slice(7); continue; }
    break;
  }
  if (!p || p.includes('\\') || p.split('/').some((part) => !part || part === '.' || part === '..')) return null;
  return p;
}
/**
 * Whether a source names a recording a phone plays: an http(s) address or a real data:audio URI, or a page-relative file
 * that was actually delivered with the page. A local path whose file is absent is no recording, whether or not
 * preload="none" would keep the browser from asking for it (G3, 2026-12-28).
 */
const validAudioSource = (raw: string, files: readonly AudioFile[] = []): boolean => {
  const src = raw.trim();
  if (!src || /\s/.test(src)) return false;
  if (/^data:/i.test(src)) return isRealAudioDataUri(src);
  if (/^https?:\/\//i.test(src)) return AUDIO_REF.test(src);
  if (src.startsWith('#') || /^[a-z][a-z0-9+.-]*:/i.test(src)) return false;
  const path = pagePath(src);
  if (!path || !AUDIO_REF.test(path)) return false;
  for (const f of files) if (pagePath(f.name) === path && isRealAudioFile(f)) return true;
  return false;
};
const VIDEO_REF = /\.(?:mp4|webm|ogv|mov|m4v)\b/i;
const validVideoSource = (raw: string): boolean => {
  const src = raw.trim();
  if (!src || /\s/.test(src)) return false;
  if (/^data:/i.test(src)) return /^data:video\//i.test(src);
  if (src.startsWith('#') || (/^[a-z][a-z0-9+.-]*:/i.test(src) && !/^https?:/i.test(src))) return false;
  return VIDEO_REF.test(src);
};
/** Whether a <video> tag (or a <source> inside one) names a real film: non-empty src, a video path or a data:video URI. */
export function videoTagHasSource(html: string): boolean {
  const markup = stripHtmlComments(html);
  for (const m of markup.matchAll(/<video\b[^>]*>/gi)) {
    const src = attrOf(m[0], 'src');
    if (src !== null && validVideoSource(src)) return true;
  }
  for (const block of markup.matchAll(/<video\b[^>]*>([\s\S]*?)<\/video\s*>/gi)) {
    for (const s of block[1]!.matchAll(/<source\b[^>]*>/gi)) {
      const src = attrOf(s[0], 'src');
      if (src !== null && validVideoSource(src)) return true;
    }
  }
  return false;
}
/** Whether an <audio> tag (or a <source> inside one) names a real recording: non-empty src, an audio path or a validated data:audio URI. */
export function audioTagHasSource(html: string, files: readonly AudioFile[] = []): boolean {
  const markup = stripHtmlComments(html);
  for (const m of markup.matchAll(/<audio\b[^>]*>/gi)) {
    const src = attrOf(m[0], 'src');
    if (src !== null && validAudioSource(src, files)) return true;
  }
  for (const block of markup.matchAll(/<audio\b[^>]*>([\s\S]*?)<\/audio\s*>/gi)) {
    for (const s of block[1]!.matchAll(/<source\b[^>]*>/gi)) {
      const src = attrOf(s[0], 'src');
      if (src !== null && validAudioSource(src, files)) return true;
    }
  }
  return false;
}
/**
 * Whether the page carries an audio asset a phone plays: an audio file among its own, an <audio> whose src is non-empty
 * and names an audio file or a validated data:audio URI, or a recording loaded by its code (a call to Audio, fetch or a
 * sampler, a src assignment, or a validated data:audio URI). Comments and bare mentions are not audio, and a one-byte
 * `data:audio/mpeg;base64,AA==` or the SILENT wake clip is no recording. A Web Audio synth is not an audio asset
 * (2026-12-28): hasSynthSound says whether the page makes its own sound in code, and audioAdvice still asks an
 * editorial page for a recording where it has only a synth.
 */
export function hasAudio(html: string, files: readonly AudioFile[] = []): boolean {
  if (files.some((f) => isRealAudioFile(f))) return true;
  const markup = stripHtmlComments(html);
  if (audioTagHasSource(markup, files)) return true;
  const scripts: string[] = [];
  for (const m of markup.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)) scripts.push(m[1]!);
  const code = [...scripts, ...files.filter((f) => /\.m?js$/i.test(f.name) && f.bytes).map((f) => new TextDecoder().decode(f.bytes))].join('\n');
  return audioRefInCode(code, files);
}
/** What a page with no audio asset is told, or null where it has one (a recording, an <audio> source); a synth alone is no asset. */
export const audioAdvice = (html: string, files: readonly AudioFile[] = []): string | null => (hasAudio(html, files) ? null : NO_AUDIO_ASSET);
