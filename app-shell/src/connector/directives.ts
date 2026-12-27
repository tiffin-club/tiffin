import { SOUND_DIRECTIVE, TTS_DIRECTIVE } from '../make/audio.js';
import { ENDING_DIRECTIVE } from '../make/ending.js';

/*
 * What an agent is told to do as short IF / THEN lines (2026-12-27): prose an agent can skip is said as a condition it
 * can test. One list, quoted by initialize's instructions, /mcp/skill and /llms.txt, so the three cannot say different
 * things; tests/agent-frame.test.ts holds them to it.
 */
export const DIRECTIVES: readonly string[] = [
  'IF your session can leave a command running in the background -> begin with take_ask, run what it gives: you hear what they say to a work.',
  'IF the person says put it on tiffin -> upload it with publish_page: whole html and its own files.',
  'IF an artifact or built app exists -> start_page_upload (kind bundle: one zip) or publish_page as it is.',
  'IF html or a file is too large for one call (~64 KB) -> publish_page without html: it returns a link for the file.',
  'IF the page is up -> update_page with its id (keeps the link); IF only data changes -> set_page_data; IF not yours -> get_page_source first.',
  SOUND_DIRECTIVE,
  TTS_DIRECTIVE,
  ENDING_DIRECTIVE,
  'IF you publish -> play on iPhone Safari at 390x844 by touch. IF your session runs a browser (Playwright) -> play the page there yourself at 390x844, rebuild until it matches.',
  'IF preview_page is listed -> preview before publish_page: 390x844 frames, devices, advice. IF NO_AUDIO_ASSET -> attach audio as above, preview again.',
  'IF into a tiffin -> my_tiffins first: existing by tr_... id, new by subject (one chapter of its magazine).',
  'IF a call returns advice or a refusal -> apply the code and resend.',
];
export const DIRECTIVES_TEXT = DIRECTIVES.join('\n');
