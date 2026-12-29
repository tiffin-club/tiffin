import { BRIDGE_CLIENT } from './bridge.gen.js';
import { GLASS_CLIENT } from './glass.gen.js';
import { LENS_CLIENT } from './lens.gen.js';
import { STORE_CLIENT } from './store.gen.js';

/*
 * A small script (src/play/bridge.client.js) added to every page when it is served. A page plays sandboxed with no
 * origin (src/play/serve.ts), so it cannot leave its frame or speak to the app except through this. It only reports;
 * the app decides. Ported from Campsite's bridge, which carried the same messages under the name "campsite".
 *
 * What it reports, as {tiffin: kind, ...}:
 *   'open', url        an https link in the page was tapped. A sandboxed page cannot leave its frame, so this is the
 *                      one way out: the app decides where it goes (the commerce exit goes through tiffin's own
 *                      redirect, which keeps the purchase fee's attribution).
 *   'drag', dx | dy / 'release', dx | dy, v
 *                      a clearly sideways (dx: the page turn) or vertical (dy: the next tiffin) drag that scrolled
 *                      nothing, on an element the page does not claim (preventDefault, touch-action none / pan-x, a
 *                      listener for the moving finger on it, a canvas or svg it listens to), and its end (v in px/ms).
 *                      A brush stroke, a chart or a dial is never a page turn, Focus or not.
 *                      A release that carries `cancel` (the touch or pointer cancelled, the window blurred, the page hidden
 *                      or left) puts the drag back; it never turns the page. 'holding' every 100 ms while a drag is the app's.
 *                      The page's words cannot be selected or called out, on the stage or in focus; fields can.
 *   'touch'            the person touched the page; 'mouse' a mouse moved over it (at most twice a second).
 *                      A touch carries `claimed`: it began on what the page claims, so the app keeps a thin edge of the stage to turn it.
 *   'tap'              a short still press (under 300 ms, within 10 px), finger or mouse; in Focus the app brings its rail and ✕.
 *   'scrolled'         something in the page scrolled, said once a document: it no longer stands as it opened.
 *   'tone', c / 'foot', c, more   the page's colour at its top; and at its foot, under the ✕ and under the ⋯, where {tiffin:'foot', at} says they
 *                      stand. Again as they change.
 *   'away'             in Focus, a press or a key on a page that says it is played: the app's marks go. On such a page a 'tap' is
 *                      said only at its top edge, or for an Escape it keeps for itself, and a 'mouse' anywhere else is `quiet`: it brings nothing.
 *   'hand', on         in Focus, on a page that is played: a finger, a button of the mouse or a key is down on it, or the last one lifted. While one
 *                      is, no mark of the app's takes a press, and none shows but the grip (web/src/App.tsx, `hands`).
 *   'enter'            a tap on the page out of Focus: the way in. Out of Focus no press, tap or stroke reaches the page (its
 *                      own scrolling stays), and for a moment after Focus begins no press does (the second tap of a double tap).
 *   'down'             in Focus, a pull down that began at the page's top edge: the way out. The page has had it too.
 *   'key', key / 'wheel', dy / 'escape'
 *                      keys, wheel and Esc the page did not use.
 *   'time', t, d       where the page is in its own timeline, in seconds: a playing <video>/<audio>, a finite
 *                      animation, or what the page says with window.tiffinTime(t, d).
 *   'hold', on         a page that keeps time is held by the app's pause, or goes on.
 *   'play'             the page says it is played with the hands (<meta name="tiffin-mode" content="play">): the app never
 *                      goes in for the person. Said again as Focus begins.
 *   'live'             the page called tiffin.live(fn): it moves with its API (src/page/live.ts). While it is on the stage
 *                      the app sends {tiffin:'data', set, at}; set is laid over window.__INITIAL_DATA__, then fn(data, {set, at})
 *                      and 'tiffindata' {data, set, at}.
 *   'credential'       someone typed into a field for a password, a one-time code or a card. The bridge let none of it in and the
 *                      page heard none of it (bridge.client.js, Credentials; tests/bridge-credential.test.ts); said once, never what was typed.
 *   'bridge', nonce    the bridge of this document as it loads (and once more as the page comes on stage): a random name made
 *                      in its closure before any line of the page runs. An ask is taken from the bridge alone: one whose nonce is
 *                      not this frame's (a message the page posted itself) is refused NO_GESTURE and opens no sheet (web/src/Pages.tsx).
 *   'ask', op:'ask'    the page called tiffin.ask(words, {label}): a tap in the page proposes 1 to 300 characters for the person to
 *                      send to their own connected AI. The page only proposes: the app shows the exact words on a sheet
 *                      (web/src/PageAsk.tsx, web/src/pageask.ts), and one tap (Send) posts /api/pages/{id}/asks as the viewer, marked as
 *                      the page's own proposal (src/ask/proposed.ts);
 *                      with the work's ticket for it, put in the page as it was served (src/ask/ticket.ts), where it proposes.
 *                      nothing is posted by the page's own message. One prompt at a time, a cooldown, a dedupe of the same words and a
 *                      per-minute ceiling; an ask belongs to the viewer (`person_id`) and reaches only the viewer's own connected apps,
 *                      never the page maker's. Answered {tiffin:'answer', n, ok, body:{ask} | {error}}, and before it {held:true} as the sheet
 *                      comes up, from when the page waits for the person and not 8 s; codes NO_GESTURE, OFF_STAGE,
 *                      BAD_WORDS, CANCELLED, BUSY, COOLDOWN, RATE_LIMITED, NO_AI, SIGN_IN, TIMEOUT, LEFT.
 *   'sensors', want, ask
 *                      in Focus, which motion sensors the page listens for ('orientation', 'motion'), and whether to ask the person
 *                      for them now: said in a tap, where the browser asks (an iPhone). The app hears the sensors, as a frame with
 *                      no origin is given none, and sends {tiffin:'sensor', kind, v}, at most 60 a second, to the page played in
 *                      Focus alone; {tiffin:'sensors', state} is the person's answer. The page hears the standard events (web/src/sensors.ts).
 *   'device', doc, of, on
 *                      in Focus, what of the phone the page wants held on: 'awake', the screen (navigator.wakeLock). `doc` names the
 *                      document that asked, and a new one in the same frame is given nothing of the last one's. The app turns it on
 *                      while nothing covers the page and answers {tiffin:'device', of, off:true} when the phone would not, or let
 *                      it go (web/src/phone.ts). tiffin.supports(name) is the bridge's own answer.
 *   'device', doc, n, of: 'share' | 'copy', ...
 *                      in Focus and in a tap, what the page shares (title, text, url, files as {name, bytes}) or copies (text): the app
 *                      reads it (web/src/share.ts), does it and answers {tiffin:'device', n, ok, error}, the error by the browser's own name.
 *   'device', doc      this document began; with of: 'gone', it goes. What the phone held on for it is let go.
 *   'device', doc, of: 'buzz', pattern
 *                      in Focus, navigator.vibrate: the app plays it, held to a short feel (web/src/buzz.ts), and stops it when the page is covered.
 *   'device', doc, of: 'near' | 'exact', on
 *                      in Focus, whether the page waits for where the person is, roughly or exactly (navigator.geolocation). Once the person says
 *                      yes to this page the app answers {tiffin:'device', of, on:true}, then {of, fix} as they move, {of, error} by the browser's
 *                      own number, and {of, off:true} for a no (web/src/phone.ts, web/src/consent.ts).
 *   'device', doc, of: 'camera' | 'mic', on, facing
 *                      in Focus, whether the page waits for the camera (getUserMedia) or for how loud it is (tiffin.hear). Once the person says yes
 *                      the app answers {of:'camera', frame}, a picture, and the next only after {of:'camera', got:true}; {of:'mic', heard:{level,
 *                      bands}}, never the sound; and {of, off:true} for a no (web/src/phone.ts, web/src/senses.ts).
 *   'offers'           the page links to https pages: the app may answer {tiffin:'offersof', out, checkout, carts},
 *                      and the bridge takes rows of stores that will not sell out of the page and points the rest at
 *                      their checkout; the page hears 'tiffinoffers'.
 * The story's life is the same in every page: a touch never stops it (owner 12-13); the app's pause holds it ('tiffinhold'),
 * and let go it goes on ('tiffinresume' {t}); a page that does not go on is sent to its end ('tiffinseek' past its
 * duration), so its front turns to its back (.face.back). A page someone has entered (window.tiffinInside) is left alone.
 * An ask (tiffin.load / action / feedback / ask) is answered within 8 s, or fails with Error#code TIMEOUT (tiffin.ask() is held while the person reads it); the app answers a page off
 * the stage at once with OFF_STAGE, and one taken off mid-ask with LEFT. {tiffin:'stage', on} sets window.tiffinOnStage and fires
 * 'tiffinstage'. While the app's pause holds a drawn page (not in focus), its requestAnimationFrame waits and its CSS animations
 * stand (data-tf-calm, 'tiffincalm'). {tiffin:'still', on} (the pause menu) holds it in Focus too, with its clock, timers and sound;
 * {tiffin:'again'} loads it from its start.
 * The lens (src/play/lens.client.js) is a script of its own after the bridge: it says {tiffin:'lens', kind, lo, hi, least, most, w, h} as Focus
 * and the menu begin, and takes {tiffin:'look', on, yaw, pitch, near, x, y} from the camera (web/src/Camera.tsx).
 * A page given a translation carries a script of its own for it (src/play/tongue.ts): it says {tiffin:'tongue'} while its words are not all
 * made, and the app answers {tiffin:'tongue', words} as they come (web/src/tongue.ts). Where the app has the browser translate, the script says
 * {tiffin:'tongue', lines, lang}, what it shows, and {tiffin:'tongue', tap:true}, that it was tapped (web/src/translator.ts).
 * {tiffin:'under', on} (the player's curtain is down over the page, web/src/Player.tsx): a still press on the page is not the page's; it is
 * said back as {tiffin:'under'}, and closes the curtain.
 * The app may send {tiffin:'flip'}, {tiffin:'stay'}, {tiffin:'seek', t}, {tiffin:'pause', on, sings} (sings: only what it draws stands, its sound and its timers go on), {tiffin:'sound', on} and {tiffin:'touch'} (src/play/sound.ts), {tiffin:'safe', top, right, bottom, left} (the CSS
 * variables --tf-safe-*) and {tiffin:'inside', on, game}: in Focus the page keeps every drag, key, wheel and tap, as one that entered itself.
 */
// The store (src/play/store.client.js) goes first, in a script of its own: a page's first line may reach for localStorage
// (in the app it says {tiffin:'kept', keys} of what it keeps there, web/src/kept.ts),
// a cookie or IndexedDB, which its sandbox denies, and the look (src/make/critic.ts forLook) plays it with the same store.
const STORE = `<script>${STORE_CLIENT}</script>`, BRIDGE = `<script>${BRIDGE_CLIENT}</script><script>${LENS_CLIENT}</script><script>${GLASS_CLIENT}</script>`;

/** Puts scripts inside <head> (or right after <html>/doctype), never before the doctype, so standards mode holds. */
export function atHead(html: string, tags: string): string {
  const head = html.match(/<head[^>]*>/i);
  if (head && head.index !== undefined) { const at = head.index + head[0].length; return html.slice(0, at) + tags + html.slice(at); }
  const root = html.match(/<html[^>]*>/i) ?? html.match(/<!doctype[^>]*>/i);
  if (root && root.index !== undefined) { const at = root.index + root[0].length; return html.slice(0, at) + tags + html.slice(at); }
  return tags + html;
}

/** The store and the bridge, as every page tiffin plays gets them. `ticket`: the work's ticket for an ask it proposes (src/ask/ticket.ts), read by the bridge before any line of the page runs. */
export function withBridge(html: string, ticket: string | null = null): string {
  return atHead(html, STORE + (ticket ? `<script>window.__tiffinAskTicket=${JSON.stringify(ticket)}</script>` : '') + BRIDGE);
}

/** The store alone: what a page keeps where its sandbox denies it, and nothing of the app. */
export function withStore(html: string): string {
  return atHead(html, STORE);
}
