import { BOUNDARY } from '../make/boundary.js';
import { ON_IPHONE, VIEWPORTS, WIDE, WIDE_NAME } from '../make/critic.js';
import { PHONE_FLOOR } from '../make/phonefloor.js';
import { STAGES } from '../make/stages.js';
import { EMPTY, READS, TAKE_AWAY } from '../make/kept.js';
import { FORMAT, LINKS, MAGAZINE, QUALITY, REPORTED, TAGGED } from '../make/magazine.js';
import { PLAY } from '../make/safe.js';
import { PAGE_ALL_MAX, PAGE_ASSET_MAX, PAGE_FILES_MAX, PAGE_HTML_MAX } from '../page/limits.js';
import { FONTS_NOTE } from '../play/fonts.js';
import { GOOGLE_FONTS_NOTE } from '../play/googlefonts.js';
import { KIT_NOTE } from '../play/microkit.js';
import { SOUND_ON } from '../sound/catalog.js';
import { FRESH } from '../track/character.js';
import { PIECES, WHOLE } from './handover.js';

/*
 * What tiffin holds a connected agent to, and what it leaves to it (owner 2026-12-22): models keep getting better, so
 * nothing tiffin says may cap one. It asks for the best the agent can do now, and holds the frame alone: that a page
 * plays, its shape in the card, how people read it, and what is safe. How a page is made is in none of these.
 * It lives here, on the server, and is read as it stands today by every client: an installed plugin (plugins/tiffin)
 * points here and repeats none of it, so an old install is not an old rule.
 */

/** Said once at connect, in publish_page, and when a page is sent back: the making is the agent's, at its best of today. */
export const BEST = 'How it is made is yours: make the best work you are capable of today; nothing named here is a ceiling. tiffin holds the frame: plays on a phone, fills its card, worth a person\'s time, safe.';

/** The one gate every page is held to, whoever made it (src/make/inspect.ts, decision D2): what refuses it, and what is advice. */
export const FLOOR = 'It is refused only for what never plays: it reaches a server, throws, shows nothing, sends a phone elsewhere in place of the work, or wears tiffin\'s own glass controls; the same for every agent, tiffin\'s own included. tiffin plays it once, on phone, tablet and web screens, just before the Lounge has it, and one that does not play stays out: play it yourself first. What else it finds is advice, to you alone: devices, here or in page_status, says for each screen what to fix and how.';

/**
 * The box a page plays in, in numbers (12-23: an agent asked how large the content area is, whether html is the right form
 * and how data gets in, and nothing told it). Read from what the check plays and what publishing takes, never typed again.
 */
const SIZES = {
  screens: [...VIEWPORTS, { name: WIDE_NAME, ...WIDE }].map(({ name, width, height }) => ({ name, width, height })),
  how: 'The page plays as the whole screen, so its viewport is the whole of what it has: these are the CSS pixels the check plays it at, and any size between them is a real one. It is told its size after it starts and again when a phone unfolds or turns, so it lays out again on resize. What is longer than the screen scrolls in one box inside the page.',
  files: { html_bytes: PAGE_HTML_MAX, one_file_bytes: PAGE_ASSET_MAX, all_bytes: PAGE_ALL_MAX, files: PAGE_FILES_MAX },
} as const;

/** What a page can ask of the app it plays in, each optional. */
const IN_THE_PAGE = {
  form: 'A page is html, with its own files beside it. tiffin has no chart, block or template format a work is turned into: what moves and answers in it is the page\'s own code.',
  data: 'window.__INITIAL_DATA__ holds the page\'s data from its first frame. tiffin.live(function (data, said) {...}) hears each new value of a page kept with every (also the tiffindata event).',
  data_changed: 'Rows, figures and series go in publish_page\'s data, any JSON, apart from the html; set_page_data gives the same page new data later, under the same link.',
  clock: 'A page that keeps time of its own (a timeline that plays by itself) can say so: window.tiffinTime(t, d), called as it plays, says it is at second t of d. The app\'s pause sends the window event tiffinhold, going on sends tiffinresume, and tiffinseek carries the second to show in event.detail.t. The preview and the check seek the same way, so a page that listens is seen at any second at once.',
  read: 'A work plays in the language you wrote it in, and its one link opens in another at once, in every browser, Safari and an app\'s own browser included, where you sent its lines in that language as translations (publish_page, update_page): words a script writes or draws on a canvas as text too. You are the one who knows what each line is to say. Where a language is not kept, somebody who reads it may have the work in theirs from their own browser: Chrome on a computer translates it as it does any page, offered as it opens or at once where they chose that, or with a translator of its own on the device, and Firefox translates it with its button. An app on an iPhone\'s Home Screen plays it as you wrote it. What both read well: words that are text in the page, each sentence whole in one element, and written back whole once an intro that moves them letter by letter or word by word has ended; a line that changes, written into its element with textContent; a figure and its unit in one element; what a button does next kept in the code\'s own state, since the browser rewrites its label; a name in Latin letters; and words over a canvas or an SVG as HTML over the drawing. <html lang> names the language they are written in: beside the title and the subtitle it is what tells a browser there is something to translate, and the new one is put there once it has, so :lang(ko) { word-break: keep-all } keeps a Korean word whole where a line ends. Boxes grow with their words: in German, Spanish or French a line of Korean comes out half again to twice as wide and a short label two to three times, a line of English about a third wider and a short label now and then twice. preview_page shows your page with words that wide in it, and names what of it a browser would read apart. A page that speaks several languages itself finds the viewer\'s in navigator.language.',
  kept: 'tiffin.action({key: value}) keeps what the person did, and tiffin.load() gives it back as {data, mine} on their next visit. tiffin answers both once the work is in the person\'s hands; while it is only watched, as a card or in full, each rejects at once with an Error whose code is OFF_STAGE. window.tiffinOnStage says whether it is, and the window event tiffinstage (event.detail.on) when that changes, sometimes more than once. So a page draws itself with what it has, calls load as it comes on stage, and calls action in what the person does.',
  ask: 'tiffin.ask(words, {label}) hands the person\'s choice in the page to their own AI, with no copy and paste. Call it in their tap. tiffin shows them the face of their AI, your words, and Send; nothing goes before they press Send, and it goes to that AI alone, never to the page\'s maker. words: 1 to 300 characters, as the person would say it, because they read all of it before they send it. To choose: "Make the next chapter from Angle B." To go on: "Make the next chapter." To fit it to them: "Change this trip to May 3 to 6." Never show them a page id, making instructions or a long prompt: those stay in the page\'s own code, which their AI reads as it takes the ask. label: your name for the button, up to 60 characters. It resolves {ask} once they send, however long they read, so keep the page as it is meanwhile. After it, their AI\'s work on it shows on the same screen, and what it makes comes up in the same place. It fails with Error#code: CANCELLED (say nothing, go back to the choice), BAD_WORDS, NO_GESTURE, OFF_STAGE, BUSY, COOLDOWN, RATE_LIMITED, NO_AI, TIMEOUT or LEFT. In a chat\'s card it does not work yet and fails with NOT_HERE: there, and where tiffin.ask is not there, offer the words to copy. Their AI is told that the page wrote the words, and uses them only to make or change this page.',
  played: PLAY,
  tilt: 'A page can be steered by tilting the phone, with the standard events and nothing of tiffin\'s: deviceorientation (alpha, beta, gamma, absolute) and devicemotion (acceleration, accelerationIncludingGravity, rotationRate, interval), at most 60 a second, while the person plays it in full screen; as a card, or under a menu, it hears none. An iPhone asks the person once: call DeviceOrientationEvent.requestPermission() in a tap where it exists, or only listen, and tiffin asks on their first tap. They may say no and a computer has no sensors, so the page also plays by touch. The generic sensor classes (Gyroscope, Accelerometer) are not there.',
  phone: 'What else of the phone a page may use, by the browser\'s own names, while the person plays it in full screen; as a card or under a menu it has none, and it is given back when they return. tiffin.supports(name) answers at once, from the first line, whether this phone and browser have it (never whether the person said yes): ask it, and have another way where it is false. wakeLock: navigator.wakeLock.request(\'screen\') keeps the screen on (a tilt game, a timer, a score, a meditation), and asks the person nothing; an iPhone has it from iOS 16.4 in Safari and may lack it in an app on the Home Screen before 18.4. share: navigator.share({title, text, url, files}) in a tap opens the phone\'s own share sheet; files are pictures alone (image/png, image/jpeg, image/webp), four at most and 10 MB in all, a score card drawn on a canvas for one; url: location.href goes out as the page\'s own link; navigator.canShare says beforehand, and an AbortError is a sheet the person closed. Many computers have no share sheet: there copy instead. clipboard: navigator.clipboard.writeText(text) in a tap; a page cannot read the clipboard. vibrate: navigator.vibrate(pattern) on Android, a pulse of 200 ms at most and about a second of buzz in two; no iPhone vibrates for a web page, there tiffin.supports(\'vibrate\') is false and navigator.vibrate is not there, so a knock or a beat is also seen and heard. geolocation: navigator.geolocation as in a browser, getCurrentPosition, watchPosition and clearWatch. tiffin asks the person, once for this page and again for a new version of it, so call it in a tap where they see why; a no comes as error code 1. It is where they are to about a kilometre; {enableHighAccuracy: true} is the very spot, asked apart, for a page that needs it (a walk, a hunt). The person sees it is on and can stop it at any time, so the page also works without. camera: navigator.mediaDevices.getUserMedia({video: {facingMode}}) as in a browser, a stream of 640 px at most to play in a video or draw on a canvas; the pictures stand still under a menu and go on after. microphone: tiffin.hear(fn) calls fn 20 times a second with {level, bands}, how loud it is (0 to 1) and how that is spread over 32 bands from low to high, or once with null for a no, and returns a function that stops it: enough for a breath, a clap, a beat, a light that follows a voice; the sound itself is never given, so getUserMedia({audio}) is refused. tiffin asks the person for each, for this page and until they close the app, so call it in a tap where they see why; they see it is on and can stop it at any time. Stop the track when the page is done with it. sensors: the tilt above. There is no AmbientLightSensor, Web NFC or Web Bluetooth.',
  sound: SOUND_ON,
} as const;

/** What a chapter of a tiffin is, beside its card and its links (holds). */
const CHAPTER_IS = [MAGAZINE, REPORTED, QUALITY, TAGGED] as const;

/** tiffin's own check of a page as one file (plugins/tiffin/check), where the plugin's public repository keeps it: for a session with a browser, the plugin installed or not. */
export const CHECK_SAID = 'tiffin\'s check: curl -fsSLO https://raw.githubusercontent.com/tiffin-club/tiffin-plugin/main/plugins/tiffin/skills/see-it-play/scripts/check.mjs && node check.mjs index.html (needs Playwright) -> PASS, or FAIL and what to fix first. A FAIL is kept out of the Lounge.';
/** How a work goes up, in full: publish_page's own text keeps to what an agent needs before the call (12-24). */
const GOING_UP = {
  check: CHECK_SAID,
  files: 'Each file is an asset, an https address tiffin fetches once, now, or base64, named by its path beside index.html, folders and all (img/pic.jpg, assets/index-a1.js), and it plays at that same path: loop.mp4 and sub/data.json load as written. Pictures written into the html as data: addresses are taken out into assets, and an http:// address is made https://. Data, notices and documents (.txt .md .csv .xml .pdf) go up as they are.',
  built: 'A built app goes up as built, with relative paths (Vite base: \'./\'). Many files go best as one zip of the built folder (cd dist && zip -qr ../site.zip . , or python3 -c "import shutil; shutil.make_archive(\'site\', \'zip\', \'dist\')"), sent with start_page_upload kind bundle to its put_url, then publish_page with that upload_id and no html: its index.html is the page, and a file of a kind not listed (a source map, a favicon) is left out and named.',
  large: `Where one tool call carries only about 64 KB: start_page_upload gives an upload_id and a put_url. ${PIECES} Then publish_page with the upload_id in place of html, or of an asset's url or base64. ${WHOLE} It goes there as it is, never retyped (curl -T), and with this call's arguments given as then, the put_url publishes it once the file arrives.`,
  fed: 'A page whose data comes from a public JSON API with no key stays alive with no model: give keep, or declare it in the page\'s head as <script type="application/json" id="tiffin-keep">{"url", "gives" (one to three), "pick" (the paths read), "into" (page data path: picked path), "every" (optional)}</script>. tiffin copies the picked values into its data daily; with every (seconds, 30 at least) it reads the API that often while someone watches, once for everyone watching.',
  fonts: `${FONTS_NOTE}. ${GOOGLE_FONTS_NOTE}`,
  kit: KIT_NOTE,
  fresh: FRESH,
  again: 'The same html, data and files as a page already in their Mine make no second page: the answer names that page. take_of keeps a second take of the same work beside it.',
} as const;

/** The handbook's Parts 1, 4 and 9 budget for a page that runs in real time: one lead object, what must never appear, and the numbers. */
const BUDGET = {
  runs_at: 'Real time: this has to run at 60 frames a second on a laptop and a phone; one frame of the page\'s own work is under 16.7 ms.',
  one_lead_object: 'One lead object per screen: one thing a person reaches for — an object, a place or a scene — that stays while the rest moves around it. One leader per moment; start the rest 4 frames later.',
  must_not_appear: [
    'rounded SaaS cards repeated whatever the subject is',
    'generic gradients: purple-blue mesh, neon glow, a dark gradient behind everything',
    'a wall-of-text blog scroll: a long essay of prose alone, with no scene, no figure and nothing that moves (refused: AI_SLOP_ESSAY)',
    'stock icons or emoji where the subject\'s own photograph or drawing belongs',
  ],
  performance: {
    main_content_s: 2.5, reaction_ms: 200, layout_shift: 0.1,
    pixel_ratio: 'capped at 2, and 1.5 on phones: min(devicePixelRatio, 1.5) for a page\'s main drawing',
    three_total_mb: 2,
    three_off_screen: 'paused: a 3D scene outside the screen stops its frame loop, and starts again when it shows',
  },
} as const;

/** find_capabilities, kind frame: all of it, from the constants the gate and the tools use themselves. */
export const FRAME = {
  yours: BEST,
  holds: { plays: FLOOR, phone: ON_IPHONE, card: FORMAT, app: BOUNDARY, links: LINKS },
  in_the_hand: PHONE_FLOOR,
  budget: BUDGET,
  sizes: SIZES,
  stages: STAGES,
  how_people_read: { lines: READS, change: TAKE_AWAY, empty: EMPTY },
  in_the_page: IN_THE_PAGE,
  chapter: CHAPTER_IS,
  going_up: GOING_UP,
} as const;
/** The same in a line, where the whole answer was asked for. */
export const FRAME_LINE = 'Ask again with kind frame, or with about opening "frame:", for what tiffin holds a page to today (that it plays, its shape in the card, what is safe), how people on tiffin read a page, what a chapter is, how files, data and fonts go up, and what a page can ask of the app.';
