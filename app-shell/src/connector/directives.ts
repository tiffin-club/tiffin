import { SOUND_DIRECTIVE, SYNTH_DIRECTIVE, TTS_DIRECTIVE } from '../make/audio.js';
import { ENDING_DIRECTIVE } from '../make/ending.js';
import { STAGES_DIRECTIVE } from '../make/stages.js';

/*
 * What an agent is told to do as short IF / THEN lines (2026-12-27): prose an agent can skip is said as a condition it
 * can test. One list, quoted by initialize's instructions, /mcp/skill and /llms.txt, so the three cannot say different
 * things; tests/agent-frame.test.ts holds them to it. Each line stays under 320 characters (tests/skill.test.ts).
 *
 * Beside the list stand the longer chapters a line points at: the Viral Pacing & Retention Rules (five rules, anonymous),
 * the Gather → Craft → Publish recipe for recurring editions, and the Spin-off input-swap pattern. They are quoted whole
 * by /mcp/skill, /llms.txt, find_capabilities kind guide and get_model_guide; the connector's instructions hold to a
 * 4,096-character cut (tests/agent-frame.test.ts) and carry the list alone.
 */
/** The handbook's Parts 1, 4 and 9: one lead object, what must never appear (the slop), and the real-time budget. */
export const LEAD_DIRECTIVE = 'IF you design -> ONE lead object; MUST NOT APPEAR: rounded SaaS cards, generic gradients, wall-of-text blog; 60 fps, pixelRatio ≤ 1.5 on phones, 3D ≤ 2 MB, paused off screen.';
/** Craftsman self-consciousness (owner 2026-12-28): what was praised once — a reference, a past hit, a recipe, even a voice or a structure that worked — is no template to copy; every work is made anew for its own subject, mood and reader. */
export const CRAFT_DIRECTIVE = 'IF you make a work -> no reference, past hit or recipe is a template: craft it anew for its subject, mood and reader.';
/**
 * Privacy first (owner 2026-12-28): tiffin never collects raw personal files or PII. Each one sits at its own stage of a
 * work — beginning, spin-off, craft, publish — and none under a section of its own: the init line is in DIRECTIVES, the
 * spin-off line in SPIN_OFF_SWAP, the craft line in GATHER_CRAFT_PUBLISH, and the publish line in the publish_page and
 * update_page guidance. What reaches a page is the distilled signal alone, read on the person's side. Neither line forbids
 * what tiffin asks for elsewhere: a work names its credits, and the rows it shows go in its data.
 */
export const PRIVACY_INIT_DIRECTIVE = 'IF a personal or daily piece is requested -> tiffin never collects raw personal files: inspect the user\'s active context locally for 1–3 anonymized priorities or interests, not generic filler.';
export const PRIVACY_SPINOFF_DIRECTIVE = 'Keep source data strictly on the user\'s side -> if spinning off a briefing, tracker, or editorial piece, read their workspace locally first and swap inputs using only distilled themes and current goals.';
export const PRIVACY_CRAFT_DIRECTIVE = 'Never expose PII (names, emails, addresses, raw records) in the page -> translate personal context locally into abstracted signals, tone, and non-sensitive constraints before rendering. Credits stay: sources, authors, licences.';
export const PRIVACY_PUBLISH_DIRECTIVE = 'Store zero raw user data on Tiffin -> if a page is built for recurring use, preserve only high-level topic tags and style preferences in metadata so updates stay tailored without re-accessing personal records. The rows it shows go in data.';
/** The open-source works a page is built with (owner 2026-12-28, src/page/opensource.ts): each one's name, address and licence, kept with the page; a spin-off starts with its original's list. */
export const OPEN_SOURCE_DIRECTIVE = 'IF a page uses open-source work -> open_source: [{name, url, license}]; a spin-off keeps its original\'s list.';
export const DIRECTIVES: readonly string[] = [
  'IF your session can leave a command running in the background -> take_ask: run it; you hear them.',
  'IF the person says put it on tiffin -> upload it with publish_page: whole html + its files.',
  'IF an app or artifact exists -> start_page_upload (kind bundle: one zip) or publish_page.',
  'IF html is too large (~64 KB) -> publish_page without html: a link comes back.',
  'IF a page is up -> update_page (same link); data/daily -> set_page_data; not yours -> get_page_source first.',
  SOUND_DIRECTIVE,
  TTS_DIRECTIVE,
  SYNTH_DIRECTIVE,
  ENDING_DIRECTIVE,
  LEAD_DIRECTIVE,
  STAGES_DIRECTIVE,
  CRAFT_DIRECTIVE,
  PRIVACY_INIT_DIRECTIVE,
  OPEN_SOURCE_DIRECTIVE,
  'IF take_ask gives you an ask -> tell them at once with take_ask (id, working): one short line of what you will do; again as it moves.',
  'IF you publish -> play on iPhone Safari at 390x844 by touch; IF your session runs a browser (Playwright) -> play the page there yourself at 390x844.',
  'IF preview_page is listed -> preview_page BEFORE publish_page. IF NO_AUDIO_ASSET -> add open TTS/CC0 audio.',
  'IF a tool is not listed -> find_capabilities kind tools: every tool, its schema.',
  'IF into a tiffin -> my_tiffins first: tr_... id, or new subject (one chapter of its magazine).',
  'IF a call returns advice or refusal -> apply its code and resend.',
];
/**
 * Viral Pacing & Retention Rules (2026-12-27): five anonymous rules for a light, contagious, high-impact interactive
 * work. Said whole in /mcp/skill, /llms.txt, find_capabilities kind guide and get_model_guide; the checks an agent
 * gets back (src/make/slop.ts pacingOf, src/make/director.ts worstOfPacing) name the same five by number.
 */
export const VIRAL_RULES: readonly string[] = [
  '0.5s Cold-Open Hook: deliver the tension or stakes the title promises in the very first frame or beat — zero preamble, zero throat-clearing, no logo or welcome screen.',
  'Escalation: build across beats with rising stakes, contrast or speed; never a flat listicle or a uniform slide sequence.',
  'Mid-Run Re-Engagement (40% and 70% marks): place an unexpected twist, a perspective flip or a 1-tap interaction around the 40% and 70% points so a light viewer never drifts off.',
  'Zero Wind-Down Signal: never signal that the end is coming — NO "in conclusion", "to wrap up", "thanks for watching" or "화이팅".',
  'Payoff-Frame Hard Cut & 0s Loop: cut on the exact frame the payoff lands and snap straight back to the opening hook (0 s loop) or into the To the Lounge / Spin-off loop.',
];
export const VIRAL_PACING = 'Viral Pacing & Retention Rules (obey on every work):\n' + VIRAL_RULES.map((r, i) => `${i + 1}. ${r}`).join('\n');
/** The same five rules in brief, one line each: quoted by /llms.txt, whose lines stay under 320 characters. */
export const VIRAL_RULES_BRIEF: readonly string[] = [
  'V1 0.5s cold-open hook: the title\'s promised tension or stakes in the very first frame or beat; zero preamble.',
  'V2 escalation: rising stakes, contrast or speed across beats; never a flat listicle.',
  'V3 mid-run re-engagement: an unexpected twist, perspective flip or 1-tap interaction at the 40% and 70% marks.',
  'V4 zero wind-down signal: NO in conclusion, to wrap up, thanks for watching or 화이팅.',
  'V5 payoff-frame hard cut & 0s loop: cut on the exact payoff frame; snap back to the opening hook or into the To the Lounge / Spin-off loop.',
];
/**
 * Gather → Craft → Publish: the recipe for a work an agent brings again (daily, weekly, on a feed or a dataset change).
 * One link, the same page, a new edition each time.
 */
export const GATHER_CRAFT_PUBLISH = 'Gather → Craft → Publish: 1. Gather — find_capabilities({about, kind}) for data, sources, sound; find_in_lounge; their notes, feed or dataset. 2. Craft — one html; preview_page 390x844 until the worst rows are zero. 3. Publish — publish_page once; then set_page_data or update_page: same link, never a new page.\n' + PRIVACY_CRAFT_DIRECTIVE;
/**
 * The spin-off input swap: take any Lounge edition and swap in your own notes, feed or data while keeping its
 * interactive structure; what comes of it names its original and stands on the same Line.
 */
export const SPIN_OFF_SWAP = 'Spin-off input swap: take any Lounge edition and swap in your own notes, feed, or data while keeping its interactive structure. Read it with get_page_source, remake its words and figures as yours, publish_page with made_from: it branches from its version on the same Line.\n' + PRIVACY_SPINOFF_DIRECTIVE;
/** What a run an agent's own app starts by itself has to know, for it starts with none of this talk: which work it is, that what the
 * person said to it comes first, and that they are not there to be asked (2026-12-27). */
export const eachTime = (id: string): string => `Where the person wants this work brought again each day or week, and your app can start you by itself at a set time, that run begins with none of this talk. Put this in it, with what they asked for in their own words: "For tiffin work ${id}. 1. take_ask with wait false: what they said to it since, made first. 2. get_page_source with id ${id}: the shape its data has. 3. Gather what is new, and send it with set_page_data: id ${id}, the whole data in that shape, change_description, and personal, [] where nothing in it is somebody's own. Never a new page. Where nothing is new, send nothing."`;
export const DIRECTIVES_TEXT = DIRECTIVES.join('\n');
