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
  'IF they want it brought again each day or week -> one work, never a new page each time: set your own app\'s schedule, where it has one, with the words set_page_data gives for it.',
  SOUND_DIRECTIVE,
  TTS_DIRECTIVE,
  ENDING_DIRECTIVE,
  'IF you publish -> play on iPhone Safari at 390x844 by touch. IF your session runs a browser (Playwright) -> play the page there yourself at 390x844, rebuild until it matches.',
  'IF preview_page is listed -> preview before publish_page: 390x844 frames, devices, advice. IF NO_AUDIO_ASSET -> attach audio as above, preview again.',
  'IF into a tiffin -> my_tiffins first: existing by tr_... id, new by subject (one chapter of its magazine).',
  'IF a call returns advice or a refusal -> apply the code and resend.',
];
/**
 * What a run an agent's own app starts by itself has to know, for it starts with none of this talk: which work it is, that what the
 * person said to it comes first, and that they are not there to be asked (2026-12-27).
 */
export const eachTime = (id: string): string => `Where the person wants this work brought again each day or week, and your app can start you by itself at a set time, that run begins with none of this talk. Put this in it, with what they asked for in their own words: "For tiffin work ${id}. 1. take_ask with wait false: what they said to it since, made first. 2. get_page_source with id ${id}: the shape its data has. 3. Gather what is new, and send it with set_page_data: id ${id}, the whole data in that shape, change_description, and personal, [] where nothing in it is somebody's own. Never a new page. Where nothing is new, send nothing."`;
export const DIRECTIVES_TEXT = DIRECTIVES.join('\n');
