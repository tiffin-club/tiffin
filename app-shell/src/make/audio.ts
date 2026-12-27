/*
 * Audio as a mechanical directive (2026-12-27): a work is heard as well as seen, and tiffin holds no TTS key of its own.
 * Sound ON from the first tap is its own line (owner 2026-12-27: at the tail of the TTS rule agents skipped it); the
 * TTS rule carries the audio an agent brings. Both IF / THEN lines are quoted by the connector's instructions,
 * /mcp/skill, /llms.txt, publish_page's parameters and find_capabilities kind sound; a page with no audio asset answers
 * NO_AUDIO_ASSET in advice.
 */
/** Sound on by default: heard from the first tap, no sound-on button, no mute wall, one tap off. One text, read wherever an agent reads tiffin. */
export const SOUND_DIRECTIVE = 'IF a page has sound -> ON from the first tap: NO sound-on button, NO tap-to-start or mute wall; one tap mutes it (the only sound control).';
/** The IF / THEN line for the audio a work needs: the agent's own connected TTS, never tiffin's. */
export const TTS_DIRECTIVE = 'IF a work needs voice, story, music or the sound of its place -> attach your own connected TTS audio (e.g. Google/Gemini TTS ko-kr-podcaster-9) as .mp3/.wav/.m4a/.ogg via publish_page/update_page assets or a bundle. Platform provides NO house TTS key.';
/** The code an answer gives a page with no audio asset: a condition the agent can act on. */
export const NO_AUDIO_ASSET = 'NO_AUDIO_ASSET: If this work benefits from narration/podcast/sound, generate audio using your own connected TTS plugin (e.g., Google/Gemini TTS ko-kr-podcaster-9) and attach it via bundle/update_page (assets: .mp3/.wav/.m4a/.ogg). tiffin provides NO house TTS key.';
export const AUDIO_FILE = /\.(?:mp3|m4a|ogg|wav)$/i;
const AUDIO_REF = /\.(?:mp3|m4a|ogg|wav)\b/i;
/** Whether the page carries audio a phone plays: an <audio> element with a source, an audio file in the bundle, or an audio source named or written into the page. */
export function hasAudio(html: string, files: readonly { name: string }[] = []): boolean {
  if (files.some((f) => AUDIO_FILE.test(f.name))) return true;
  if (/<audio\b[^>]*\bsrc\s*=/i.test(html) || /<audio\b[\s\S]*?<source\b[^>]*\bsrc\s*=/i.test(html)) return true;
  return AUDIO_REF.test(html) || /data:audio\//i.test(html);
}
/** What a page without audio is told, or null where it has some. */
export const audioAdvice = (html: string, files: readonly { name: string }[] = []): string | null => (hasAudio(html, files) ? null : NO_AUDIO_ASSET);
