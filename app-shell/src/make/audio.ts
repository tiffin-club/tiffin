/*
 * Audio as a mechanical directive (2026-12-27): a work is heard as well as seen, and tiffin holds no TTS key of its own.
 * The same IF / THEN line is quoted by the connector's instructions, /mcp/skill, /llms.txt, publish_page's parameters
 * and find_capabilities kind sound; a page with no audio asset answers NO_AUDIO_ASSET in advice.
 */
/** The IF / THEN line for narration and sound. One text, read wherever an agent reads tiffin. */
export const TTS_DIRECTIVE = 'IF briefing / podcast / story / explainer -> generate audio via your own connected TTS (e.g. Google/Gemini TTS ko-kr-podcaster-9) and attach the .mp3/.wav via publish_page/update_page assets or a bundle. Platform provides NO house TTS key. Sound on by default: first tap, no button; one touch off.';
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
