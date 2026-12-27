/*
 * Audio as a mechanical directive (2026-12-27): a work is heard as well as seen, and tiffin holds no TTS key of its own.
 * Sound ON from the first tap is its own line (owner 2026-12-27: at the tail of the TTS rule agents skipped it); the
 * TTS rule carries the audio an agent brings; the synth rule is the handbook's Part 10 fallback for an interactive or
 * game work with no audio file of its own — Web Audio makes its sound in code, from the first tap. Both IF / THEN
 * lines are quoted by the connector's instructions, /mcp/skill, /llms.txt, publish_page's parameters and
 * find_capabilities kind sound; a page with no sound at all (no audio file, no <audio>, no Web Audio synth) answers
 * NO_AUDIO_ASSET in advice.
 */
/** Sound on by default: heard from the first tap, no sound-on button, no mute wall, one tap off. One text, read wherever an agent reads tiffin. */
export const SOUND_DIRECTIVE = 'IF a page has sound -> ON from the first tap: NO sound-on button, NO tap-to-start or mute wall; one tap turns it off.';
/** The IF / THEN line for the audio a work needs: the agent's own connected TTS, never tiffin's. */
export const TTS_DIRECTIVE = 'IF a work needs voice, story, music or the sound of its place -> attach your own connected TTS audio (e.g. Google/Gemini TTS ko-kr-podcaster-9) as .mp3/.wav/.m4a/.ogg via assets. Platform provides NO house TTS key.';
/** The handbook's Part 10: an interactive or game work with no audio file of its own makes its sound in Web Audio, from the first tap. */
export const SYNTH_DIRECTIVE = 'IF an interactive or game work has no TTS or audio file -> Web Audio synth from the first tap: 20 ms filtered-noise button, 120→50 Hz landing + click.';
/** The code an answer gives a page with no sound at all: a condition the agent can act on. */
export const NO_AUDIO_ASSET = 'NO_AUDIO_ASSET: If this work benefits from narration/podcast/sound, generate audio using your own connected TTS plugin (e.g., Google/Gemini TTS ko-kr-podcaster-9) and attach it via bundle/update_page (assets: .mp3/.wav/.m4a/.ogg); an interactive or game work with no audio file may play a Web Audio synth from the first tap. tiffin provides NO house TTS key.';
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
/** Whether the page carries sound a phone plays: an audio file or <audio> source, or a Web Audio synth started in its code. */
export function hasAudio(html: string, files: readonly { name: string; bytes?: Uint8Array }[] = []): boolean {
  if (files.some((f) => AUDIO_FILE.test(f.name))) return true;
  if (/<audio\b[^>]*\bsrc\s*=/i.test(html) || /<audio\b[\s\S]*?<source\b[^>]*\bsrc\s*=/i.test(html)) return true;
  return AUDIO_REF.test(html) || /data:audio\//i.test(html) || hasSynthSound(html, files);
}
/** What a page with no sound at all is told, or null where it has some (a recording, or a Web Audio synth). */
export const audioAdvice = (html: string, files: readonly { name: string; bytes?: Uint8Array }[] = []): string | null => (hasAudio(html, files) ? null : NO_AUDIO_ASSET);
