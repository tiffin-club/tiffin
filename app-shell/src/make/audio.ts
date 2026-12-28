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
/**
 * Whether the page carries an audio asset a phone plays: an audio file among its own, an <audio> src, an audio address
 * in its code or html, or audio written into it (data:audio). A Web Audio synth is not an audio asset (2026-12-28):
 * hasSynthSound says whether the page makes its own sound in code, and audioAdvice still asks an editorial page for a
 * recording where it has only a synth.
 */
export function hasAudio(html: string, files: readonly { name: string; bytes?: Uint8Array }[] = []): boolean {
  if (files.some((f) => AUDIO_FILE.test(f.name))) return true;
  if (/<audio\b[^>]*\bsrc\s*=/i.test(html) || /<audio\b[\s\S]*?<source\b[^>]*\bsrc\s*=/i.test(html)) return true;
  return AUDIO_REF.test(html) || /data:audio\//i.test(html);
}
/** What a page with no audio asset is told, or null where it has one (a recording, an <audio> source); a synth alone is no asset. */
export const audioAdvice = (html: string, files: readonly { name: string; bytes?: Uint8Array }[] = []): string | null => (hasAudio(html, files) ? null : NO_AUDIO_ASSET);
