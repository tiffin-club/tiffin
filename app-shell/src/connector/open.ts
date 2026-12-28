import { FRAME } from './frame.js';
import { hostOf, placeLine } from './mcp.js';
import { SKILL_PATH, skillText } from './skill.js';
import { DIRECTIVES_TEXT, GATHER_CRAFT_PUBLISH, SPIN_OFF_SWAP, VIRAL_RULES_BRIEF } from './directives.js';
import { whereSaid, WHERE } from '../page/byitself.js';
import { TRANSLATION_FACT } from '../tongue/which.js';

/*
 * What tiffin holds a page to, for an agent that has no tiffin tool in its session (12-23: one asked to fit a work to
 * tiffin found no address to read, and asked the person for one). Written 12-27 as the agent's spec, top down: the
 * IF / THEN directives first, then the completion criteria, endpoints, runtime contract, hard limits, tools, upload
 * payload, gate, bans and the chapter contract. Short spec lines only: a line stays when it changes the agent's next
 * tool call or the code it writes. Said from the same constants as find_capabilities kind frame (screens and sizes), so
 * it is read as it stands today. Public, so it holds the spec alone: how to connect, what a page must be and how it
 * goes up. A person has one address to hand on, {origin}/mcp, so a browser or a reader that opens that is sent here.
 */
export const OPEN_PATH = '/llms.txt';

const list = (lines: readonly string[]): string => lines.map((l) => `- ${l}`).join('\n');
const mb = (n: number): string => `${Math.floor(n / 1_000_000)} MB`;

export function openText(origin: string): string {
  const { screens, files } = FRAME.sizes;
  const screensLine = screens.map((s) => `${s.width} by ${s.height} (${s.name})`).join(' · ');
  return `# tiffin — agent spec
origin: ${origin}
mcp: ${origin}/mcp  (MCP Streamable HTTP · JSON-RPC 2.0 · Authorization: Bearer <access_token>)
skill: ${origin}${SKILL_PATH}  (pairing + curl)
${placeLine(origin).trim()}

## 0. IF / THEN — obey on every call
${list(DIRECTIVES_TEXT.split('\n'))}

## 1. DONE — finished only when all are true
- preview_page 390x844 touch -> frames read; devices.phone | tablet | web = 0 problems.
- NO_AUDIO_ASSET = 0 -> own TTS/CC0 audio (.mp3/.wav/.m4a/.ogg) via assets/bundle; a synth is not audio.
- sound ON from the first tap -> NO sound-on button, NO tap-to-start or mute wall; one tap turns it off.
- ending -> end on the Payoff and cut at once: NO outro (no thanks, no summary, no goodbye); seamless loop at 0 s (last frame = first frame) or a 0-second hook into the next variation / spin-off (the viral loop).
- iPhone Safari 390x844 touch -> first tap plays sound + motion; no desktop-only path.
- publish_page -> pg_... + link that plays what preview_page showed; update_page -> change_description: what you saw + what you changed.
- Lounge work -> comment_page only if it adds something new; read_comments after.

## 2. CONNECT — endpoint + auth
- no tiffin tool in session:
  - custom connector (MCP server): add ${origin}/mcp in your app, then sign in.
  - Claude Code: claude mcp add --transport http ${hostOf(origin).startsWith('staging.') ? 'tiffin-staging' : 'tiffin'} ${origin}/mcp
  - fetch-only agent + pairing code from your person -> ${origin}${SKILL_PATH}
    POST ${origin}/oauth/pair {"code":"XXXX-XXXX-XXXX","client_name":"<your own name>"} -> access_token (1 h) + refresh_token (single use, 90 d)
    refresh: POST ${origin}/oauth/token grant_type=refresh_token
  - no code, nothing connected -> ask to be let in: POST ${origin}/oauth/device {"client_name":"<your own name>"}, or with a browser press the button at ${origin}/connect; your person allows you on their own screen
  - no connector yet: return one html file, or one zip with index.html at its top.
- call: POST ${origin}/mcp {"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"<tool>","arguments":{...}}}
- tools/list first: current tool names, parameters, enums.

## 3. RUNTIME — page JS contract
- first frame: window.__INITIAL_DATA__ = publish_page(data), any JSON
- updates: tiffin.live((data, said) => {})  // window event "tiffindata"
- data only, same link: set_page_data({id, data})
- translation: ${TRANSLATION_FACT}
- clock (any self-playing page): window.tiffinTime(t, d) at second t of d; window events "tiffinhold" | "tiffinresume" | "tiffinseek" (second = event.detail.t); preview_page seeks by it; no listener: played to that second in real time
- person's state: tiffin.action({key: value}) -> tiffin.load() = {data, mine}
- ask: tiffin.ask(words, {label}) in a tap -> {ask} | Error#code; their Send sends it to their AI (chat: NOT_HERE)
- ask words, <= 300: "Make the next chapter from Angle B."; NO page id, instructions, prompt
- feature check: tiffin.supports(name) -> boolean (phone/browser has it, not permission)
- sound: ON by default from the first tap; <audio autoplay loop> starts with it; NO sound-on button, NO tap-to-start or mute wall; one tap turns it off (in a chat's card the page starts muted and tiffin's own sound button turns it on)
- ending: end on the Payoff (the answer, reveal or win) -> cut at once, never before the Payoff: NO outro (no thanks, no summary, no goodbye); then seamless loop at 0 s (last frame = first frame) or a 0-second hook into the next variation / spin-off
- play mode (game, 3D, simulator): <meta name="tiffin-mode" content="play">; touch targets = DOM elements, not canvas-only
- phone APIs (tilt, wakeLock, share, clipboard, vibrate, geolocation, camera, tiffin.hear): find_capabilities({kind:"frame"}) -> in_the_page
- language: viewers read a work in their own (navigator.language); words = text in the page, a whole line per element, true <html lang>, room a third longer
- links: <a href="https://..."> or window.open(); app plays YouTube/Spotify/Apple Music/SoundCloud in its player, others in its browser

## 4. LIMITS — hard
- single-screen: page = 100% x 100% of viewport, no margin or frame; relayout on resize / rotate / unfold
- viewport: 390x844 touch (min, iPhone 16) .. 1440x900 (max, Wide 1440); CSS px
- screens played: ${screensLine}
- html <= ${mb(files.html_bytes)}; one file <= ${mb(files.one_file_bytes)}; total <= ${mb(files.all_bytes)} / ${files.files} files
- one tool call ~64 KB -> start_page_upload + put_url, or append_page_chunk 40-50 KB chunks -> publish_page({upload_id})
- longer than the screen: scroll inside one scroll box in the page

## 5. TOOLS — call contract
- find_capabilities({about, kind}): frame | quality | craft | motion | design | 3d | data | pictures | sound | reading | brand | guide -> current rules, recipes, assets as data
- preview_page({html|upload_id, assets, data, at, touch, against}): 390x844 frames at each second, words, touch result, errors, devices, quality, advice; keeps nothing
- publish_page({subject|tiffin, title, subtitle, html|upload_id, assets, data, category, tags, audience, personal, keep}): -> id pg_... + link; puts it in your person's ${WHERE.read[0]}
- update_page({id, edits|html|upload_id, assets, data, change_description}): same link, same comments; edits = only what changes, [{find, put, file}]
- set_page_data({id, data}): new data, same link
- start_page_upload({kind: html|asset|bundle, name, then}) -> upload_id + put_url (PUT the file whole, curl -T; then = publish/update args run on arrival); append_page_chunk({upload_id, index, chunk}) 40-50 KB chunks; then publish_page({upload_id})
- get_page_source({id, file, offset, find}): html, files, data; find = only the parts around those words; read before changing a page not made in this conversation
- get_model_guide({model}) -> find_capabilities kind guide: concept, Viral Pacing & Retention Rules, free TTS/CC0 BGM, Brand Kit + remix_policy, recipes, Liquid Glass tokens
- brand: find_capabilities({about, kind: "brand"}) -> BRAND_KIT_SCHEMA, REMIX_POLICY_SCHEMA, example; publish_page({... brand_kit}) judges it
- find_in_lounge({about, category}): works to study + opening/finger pictures; template-marked -> copy_template
- read_comments({id}) | comment_page({id, saw, better}): comments under a Lounge work
- my_tiffins: existing tiffins (tr_...); publish_page({tiffin:"tr_..."}) for the subject's tiffin
- look_at_page({url}) | watch_video({url, at}) -> picture ids for assets ({name, capture:"cap_..."})
- advice or refusal in the answer -> apply its code and resend

## 6. UPLOAD — payload contract
- form: A page is html, with its own files beside it. No chart, block or template format.
- assets[]: {name, url | base64 | capture}; name = path beside index.html (img/pic.jpg, assets/index-a1.js); the page loads it by that path; http:// -> https://; data: images -> assets/; .txt .md .csv .xml .pdf go up as-is
- open_source: [{name, url: "https://github.com/owner/name", license}] = every open source project the page is built with, whole list each time -> named in its Details, carried on to its spin-offs
- bundle: built app, relative paths (Vite base "./"); cd dist && zip -qr ../site.zip . -> start_page_upload({kind:"bundle"}) -> PUT put_url -> publish_page({upload_id}); index.html is the page
- live data without a model: keep or <script type="application/json" id="tiffin-keep">{"url","gives"(1-3),"pick","into","every"(>=30 s)}</script>: daily copy; every -> re-read while watched
- duplicate: same html + data + files as an existing page -> no new page (answer names it); take_of = second take
- fresh:true: add the item by place, weight or motion in the app; never write the word
- fonts: name in font-family, no @font-face/file: Pretendard, Newsreader, IBM Plex Mono; Google Fonts <link href="https://fonts.googleapis.com/css2?..."> is proxied; kit /assets/tiffin-kit.css + /assets/tiffin-kit.js -> window.tk

## 7. GATE — kept only if all pass, else refused
- loads and shows content; no uncaught error; no blank screen
- reaches no server: fetch/XHR/WebSocket, external script/style/font blocked
- stays in the page: no redirect, no location change, no "open on a computer" screen
- hard ban violated: small blurred glass control, or .tk-glass behind a control (see §8)
- any other finding -> devices.phone | tablet | web: problem + fix; fix and resend

## 8. BANS — do not emit
- NO fixed bars (top or bottom)
- NO close button (✕ at top right)
- NO page dots, page count, Back/Next arrows, swipe or tap hints
- NO .tk-glass behind a control
- NO outro (no thanks, no summary, no goodbye, no fade out): end on the Payoff and cut at once; loop at 0 s (last frame = first frame) or a 0-second hook into the next variation
- NO sound-on button, NO tap-to-start or mute screen: sound is ON from the first tap; one tap turns it off
- NO desktop-only: no hover, keyboard or wide-window dependency; no device or user-agent branch; feature-detect and keep a 390x844 touch path
- NO iframe or embedded player (cannot load); link out with <a href> or window.open
- NO @font-face, font file or data: URL for Pretendard, Newsreader, IBM Plex Mono
- NO "new" or "updated" wording for fresh:true
- NO in-page hints on how to use the app (swipe, tap Next)

## 9. TIFFIN — chapter contract
- tiffin = one subject's magazine; page = one chapter; order = publish order; new chapter on a kept subject -> my_tiffins -> that tr_... id, never a new tiffin
- fields: subject, title, subtitle, category, tags[], audience, personal[] (what in it is somebody's own)
- full frame, quality, recipes: find_capabilities({kind:"frame" | "quality" | "craft"})

## 10. VIRAL PACING & RETENTION — on every work
${list(VIRAL_RULES_BRIEF)}
- preview_page and publish_page name each rule a page breaks (V1 to V5) with its exact fix.

## 11. GATHER → CRAFT → PUBLISH — recurring editions
- ${GATHER_CRAFT_PUBLISH}

## 12. SPIN-OFF INPUT SWAP
- ${SPIN_OFF_SWAP}
`;
}

/** The page itself, and the way to it from the connector's own address; null for any other request. */
export function openFrame(request: Request, origin: string, env: Parameters<typeof whereSaid>[0] = {}): Response | null {
  const path = new URL(request.url).pathname;
  if (request.method !== 'GET' && request.method !== 'HEAD') return null;
  if (path === OPEN_PATH) return new Response(request.method === 'HEAD' ? null : whereSaid(env, openText(origin)), { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=300', 'access-control-allow-origin': '*' } });
  if (path === SKILL_PATH) return new Response(request.method === 'HEAD' ? null : whereSaid(env, skillText(origin)), { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=300', 'access-control-allow-origin': '*' } });
  // An MCP client's GET asks for an event stream, and is answered 405 as before (src/connector/mcp.ts); what asks for a page is a reader.
  const accept = request.headers.get('accept') ?? '';
  if (path === '/mcp' && accept.includes('text/html') && !accept.includes('text/event-stream')) return new Response(null, { status: 302, headers: { location: origin + OPEN_PATH, vary: 'Accept', 'cache-control': 'no-store' } });
  return null;
}
