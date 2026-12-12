import { personOf } from '../account/auth.js';
import { ask, RailDown, Stopped, type Attached, type Rails } from '../model/ask.js';
import { forkText } from '../store/fork.js';
import { filesOf, htmlOf, talkOf, titleOf, type TalkEnv } from '../model/talk.js';
import { railsOf, type KeepEnv } from '../keep/keeper.js';
import { SCRIPT_HOSTS } from '../play/serve.js';
import { FONTS_NOTE } from '../play/fonts.js';
import { KIT_NOTE } from '../play/microkit.js';
import type { Part } from '../safety/outside.js';
import { noNewSites, plain } from '../safety/outside.js';
import { spendMake } from '../store/routes.js';
import { keyOf, subjectOf } from '../track/track.js';
import { CHARACTERS, motionFaults, stageFaults, type Character } from '../track/character.js';
import { STAGE } from '../make/stage.js';
import { PLAY, SAFE } from '../make/safe.js';
import { FRAME, SCRIM } from '../make/frame.js';
import { MAKE, makeTiffin } from '../make/maker.js';
import { REFERENCE } from '../make/reference.js';
import { capture, PAGES_AT_MOST, type CSideEnv, type Picture } from '../make/capture.js';
import { CRITIC_ROUNDS, LOOK_BUDGET_MS, lookAt, machineFaults, refine } from '../make/critic.js';
import { lensFor, lensPart } from '../make/lens.js';
import { stackPart, stacksFor } from '../make/stacks.js';
import { soundFor, soundPart, type SoundMaker } from '../make/sound.js';
import { gateFaults } from '../make/gate.js';
import { references, referencesText } from '../make/refs.js';
import { giveStance } from '../track/stance.js';
import { readings } from '../make/tools.js';
import { VISUAL_WAYS } from '../model/visual.js';
import { recentVisual } from '../model/lines.js';
import { askStop, end, metered, openRun, recentRuns, rulesOf, runOf, send, showing, stopWatch, teller, viewOf, type Row, type RunsEnv, type Step } from '../run/runs.js';
import { publishPage, pagesIn, replaceHtml, type PageEnv } from './bundle.js';
import { kitIn, type TiffinKit } from './kit.js';
import { recordRun } from './meta.js';

/*
 * A page made from the talk (ledger step 5). Campsite never quite got here: a brand kit, then the playbook, then one
 * whole page, made in the app and fast. The talk names the page (its brief) and the tiffin it goes in
 * (src/model/craft.ts briefOf); the model makes it to that tiffin's brand kit and the playbook, looking the subject up
 * first; the page it wrote is published into the tiffin as a bundle (src/page/bundle.ts). staging.tiffin.club is not
 * a demo: no part of a page is written here, no template, no stand-in. What the model could not make
 * ends the run with a code; nothing is kept.
 *
 * It is a run (src/run/runs.ts): asked for here, made by the queue's consumer, watched by the app from the run's row.
 * The person sees it being made (as Pickle makes a mini app): the tiffin, each search, each page read,
 * how much is written, the check, then the page's link, with the time it has taken. Closing the app loses nothing.
 */
/** `sound`: the maker of a page's sound, where the environment binds one (src/make/sound.ts); none is bound today. */
export interface MakeEnv extends TalkEnv, PageEnv, KeepEnv, RunsEnv, CSideEnv { sound?: SoundMaker }

/** How every page is made: a constant of this repository, the same for every person, tiffin and market. */
export const PLAYBOOK = [
  'You are the tiffin maker. You make one page for one person: a playable unit enjoyed on one phone screen without scrolling, on any size from 360 by 640 up.',
  'The material holds their first name ("name"), what they said they like ("likes"), the talk so far ("talk", their lines start with "Them:"), the page\'s brief ("brief": what the talk said the page would hold) and the tiffin it goes in ("tiffin"). Make that page, for this person, in the language of their talk.',
  'Work quickly. Look the subject up on the web first, in a few searches: what is happening in it now, who does it best, where to see it. Write only what you found or what is well established; never make up facts, figures, names, quotes, prices or dates. Where you found nothing, leave it out.',
  'A tiffin has a brand kit: its colors, its two typefaces and its motif. Make the page to the kit the material gives, so it sits with the tiffin\'s other pages, and do not make again a page it already has.',
  'Where the tiffin is new or its kit is not set, set it, fitted to the subject: put in the head <script type="application/json" id="tiffin-kit">{"palette": ["#RRGGBB", two to six, the main one first], "type": {"display": "a Google Fonts family", "text": "a Google Fonts family"}, "motif": "what recurs in its pictures and motion, in a line"}</script>, and make the page to it.',
  'Answer with one complete HTML document and nothing else: from <!doctype html> to </html>, no fence, no words before or after. It holds a <title> with the page\'s name, at most forty characters, and <meta name="theme-color" content="#RRGGBB"> with its main color.',
  `It is self-contained: styles and scripts inline. Libraries only from ${SCRIPT_HOSTS.join(', ')}. Fonts: ${FONTS_NOTE}; any other only from Google Fonts. ${KIT_NOTE}. It plays sandboxed with no network: any fetch fails, and the only pictures it shows are the files it is given. Where it is given none, draw with type, CSS, SVG or canvas.`,
  'It has two faces. <section class="face front"> plays: a motion piece with depth and timing, 12 to 24 seconds long, every value drawn from the time so it can be held and scrubbed; its first three seconds are the moment that makes the person stay. <section class="face back"> stands still: a composition that works like a small app, what to read, watch or open next, each with a link (https) to a page your search found.',
  'It keeps its own time: t in seconds and its length d. Each animation frame moves t on, unless held, and calls window.tiffinTime(t, d) when there is one. It listens for the window events tiffinhold (stop), tiffinresume (go on) and tiffinseek (jump to event.detail.t). When t reaches d the body takes the class turned: the front fades and the back shows.',
  'The back face answers touch. Every page gives the person something to tap, drag, turn or throw that changes what the screen shows, and the answer starts within 100 milliseconds, with no loading screen. Nothing on the back plays by itself: a motion starts from a touch and comes to rest.',
  'Where the subject is something held, thrown, spun or opened (dice, cards, a coin, a yut set, a globe, a product), make it a real 3D object with three.js, loaded from the script hosts: lit, with a shadow, that the finger can throw or turn and that settles by physics worked out in its script. What it lands on picks what the person sees next (a die\'s face picks the option, a throw picks the move). The 3D scene fills its own region and no text sits under it; its canvas runs at a pixel ratio of 2 at most.',
  'Where the subject is a structure, a flow or a relation (a system, a process, a lineage, who depends on whom), draw it as one inline <svg class="diagram"> and not as a list: at most 9 nodes and 12 edges, each node a <g class="node"> and each edge a <path class="edge">. Draw it flat: a one-pixel line for every border, no shadow and no blur, corners rounded 8 pixels at most, one accent color from the palette on the one or two nodes the person should look at and the rest in the ink color. Edges run at right angles, never cross a node they do not start or end at, and a label on an edge sits on a background that hides the line under it. Type in a node is 12 pixels or more, fits inside it and is never cut off.',
  STAGE,
  'Under prefers-reduced-motion: reduce the page starts with its motion finished (t at d) and nothing moves by itself, and touch still answers.',
  'A page is HTML in motion and never a video file: no mp4, webm or gif is made or shown, and nothing is recorded; every movement is drawn by the page itself.',
  'The app lays its header over the top of the page, with the Lounge and Mine capsule in the middle and its own marks on either side: the CSS variable --tf-top is how far down it reaches (at least 96 pixels: write max(96px, var(--tf-top, 0px))). Its rail covers the right 72 and the page\'s name and the tiffins the bottom 150. No text, mark or control goes under them, on either face, left, middle or right; only backgrounds run edge to edge. Keep side margins. Nothing scrolls: html and body hide overflow.',
  SAFE,
  PLAY,
  FRAME,
  SCRIM,
  'When the material has "pictures" (photographs captured from the pages your subject was found on: each file, what it shows, and where it came from) or "photos" (the person\'s own), they are this page\'s own files. Show them by those names (such as assets/web-1.jpg), large, as the page\'s main material, where they serve it and say what the picture shows. They are the only pictures a page may show: never link, draw or invent a photograph you were not given. Their documents, also sent, are material like the rest.',
  `The back face takes the form the subject asks for, the same forms the talk draws its working screens in. ${VISUAL_WAYS.slice(1, -1).join(' ')}`,
  'When the material has "lens", you are the expert it names. The brief says what the page holds; the lens says what that expert judges first and leaves out. Build the page on that one judgement and drop what the lens leaves out. Show a checked fact only where it was found; where it was not found, say nothing of it. Choose the form that expert would show it in (a map, a chart, a timeline, a poster), not a template. Where the lens has a "Spec", it says in build terms what to make: build to it. Where it has a "Strategy", the page opens on that hook; where it has "Front" and "Back app", the front is built as that and the back works as that small app.',
  'When the material has "stack" (one guide, or two: the front\'s first), it is the tested way to build this page\'s heart: its libraries, the kit\'s calls and what to check before it is done. Build with it; the stage, the safe box and the rules above still hold.',
  'When the material has "readings", tiffin read them just now, exactly: they are facts and their numbers are right. Build the page on them and show them as read; never add a number of the same kind that they do not give.',
  'When the material has "visual", it is a working screen the curator drew in the talk. Build the page on it: keep what it works out and how it answers touch, and give it this page\'s brand kit, pictures and depth.',
  REFERENCE,
  'Set type with care and leave room. One idea at a time. No bullet lists of facts, no emoji, no placeholder text, no words about tiffin or about how the page was made.',
].join('\n');

/** Added to the playbook when a page made in one call is written again (the stage's floor, src/make/stage.ts). */
const REDO = 'When the material has "faults", the page in "page" broke these rules: answer the whole page again with them fixed and nothing else changed. Look nothing up.';

/** What the scout is told: a lookup that reads and never writes the page. A constant of this repository. */
export const SCOUT = 'You are the scout for one page. The material holds its brief ("brief"), the tiffin it goes in ("tiffin") and the talk so far ("talk"). Search the web for the subject, and find the pages that show real photographs of it: the subject\'s own and official pages, and press or agency galleries. Do not write the page. Answer in one line naming what you found.';

/**
 * The pictures for a page, where C-Side is bound (staging): the scout, on the cheap family, searches for the subject;
 * the pages it read are opened in C-Side and their photographs kept. Nothing found, or no C-Side, is no pictures, and the
 * page is made without them. 'STOPPED' where the person stopped the run meanwhile.
 */
async function picturesFor(env: MakeEnv, run: Row, rails: Rails, tell: (s: Step) => void, a: MakeAsk, tiffin: string): Promise<Picture[] | 'STOPPED'> {
  if (!env.CSIDE) return [];
  try {
    const out = await ask(rails, { tier: 'scout', search: true, system: SCOUT, maxTokens: 600, own: ['brief', 'talk'], user: [{ name: 'brief', text: a.brief }, { name: 'tiffin', text: tiffin }, { name: 'talk', text: a.talk || 'none' }] }, tell);
    // Four pages at a time, and the next four when those show none (staging 12-11: an F1 make's scout read formula1.com,
    // whose article gives C-Side no photograph, and the page went out with none while ESPN's and SI's had them).
    const read = out.read ?? [];
    let got: Picture[] = [];
    for (let i = 0; i < 2 * PAGES_AT_MOST && !got.length && i < read.length; i += PAGES_AT_MOST) got = await capture(env, run.id, read.slice(i, i + PAGES_AT_MOST));
    // Told even when none, so a run says whether its page had pictures to show.
    tell({ step: 'pictures', n: got.length });
    return got;
  } catch (e) {
    if (e instanceof Stopped) return 'STOPPED';
    return [];
  }
}

/** Sites any page may name besides those it read: libraries, fonts, and SVG's own namespace. */
const ALSO = [...SCRIPT_HOSTS, 'fonts.googleapis.com', 'fonts.gstatic.com', 'www.w3.org'].map((h) => 'https://' + h);
const MAX_PAGE = 600_000;
const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

/** The page in a model's answer: the document whole, with two faces and its own time, or null. */
export function pageIn(answer: string): string | null {
  return pageFaults(answer).length ? null : wholeIn(answer);
}

const wholeIn = (answer: string): string | null => {
  const start = answer.search(/<!doctype html|<html[\s>]/i), end = answer.toLowerCase().lastIndexOf('</html>');
  return start < 0 || end < start ? null : answer.slice(start, end + 7);
};

/**
 * What an answer lacks to be a page, each as the builder can fix it (staging 2026-12-11: "not one whole html document"
 * told it nothing, twice). A face's classes are taken in either order: "face front" or "front face".
 */
export function pageFaults(answer: string): string[] {
  const html = wholeIn(answer);
  if (!html) return ['the answer is one whole html document, from <!doctype html> to </html>'];
  const face = (side: string): boolean => [...html.matchAll(/class=["']([^"']*)["']/gi)].some((m) => { const c = m[1]!.split(/\s+/); return c.includes('face') && c.includes(side); }) || new RegExp(`class=["'][^"']*\\bface\\b[^"']*\\b${side}\\b`, 'i').test(html);
  return [
    ...(html.length > MAX_PAGE ? [`the page is under ${MAX_PAGE} characters`] : []),
    ...(face('front') ? [] : ['the page has <section class="face front">']),
    ...(face('back') ? [] : ['the page has <section class="face back">']),
    ...(/tiffinTime/.test(html) ? [] : ['the page calls window.tiffinTime(t, d) every frame']),
  ];
}

/** What a make run was asked: kept on its row, so the consumer needs nothing else. */
export interface MakeAsk { visual?: string; /** A twist (Lounge Fork step 2): the person's fork page it is made on, as the server read it (src/store/fork.ts). */ original?: string; brief: string; into: string; talk: string; name: string; likes: string[]; keep?: { character: Character; subject: string; lang: string }; files?: Held[] }

/**
 * What the person attached, held in R2 for the run (a row cannot carry it): their own page, photos or documents
 * (an album page made elsewhere had no way in from the app). Kept as base64 under runs/, gone once the
 * run has used them.
 */
export interface Held { name: string; type: string; key: string }
const heldKey = (token: string, i: number): string => `runs/${token}/${i}`;

async function hold(r2: R2Bucket, files: Attached[]): Promise<Held[]> {
  const token = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(36).padStart(2, '0')).join('');
  return Promise.all(files.map(async (f, i) => {
    const key = heldKey(token, i);
    await r2.put(key, f.data, { httpMetadata: { contentType: 'text/plain' } });
    return { name: f.name ?? `file-${i + 1}`, type: f.type, key };
  }));
}
async function held(r2: R2Bucket, files: Held[] = []): Promise<Attached[]> {
  const got = await Promise.all(files.map(async (f) => ({ type: f.type, name: f.name, data: (await (await r2.get(f.key))?.text()) ?? '' })));
  return got.filter((f) => f.data);
}
const letGo = (r2: R2Bucket, files: Held[] = []): Promise<unknown> => (files.length ? r2.delete(files.map((f) => f.key)).catch(() => undefined) : Promise.resolve());
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };

/** Where a look and its fixes run from: the run that asks, and the rails and the card it tells. */
interface Playing { env: MakeEnv; run: Row; rails: Rails; tell: (s: Step) => void }

/**
 * The page is played on four phone screens in C-Side, its layout measures what is wrong with no model, and the
 * builder fixes the faults (src/make/critic.ts): for a page made to a work order, in one call, or for a tiffin.
 * A fix still running when its time is up is stopped and the page it had is kept; the person's own stop is not that
 * signal, and still ends the run.
 */
function playAndMend(c: Playing, files: readonly { name: string; base64: string; type?: string }[], html: string, fix: (h: string, f: string[], round: number, stop?: AbortSignal) => Promise<string | null>, more: Partial<Parameters<typeof refine>[1]> = {}): ReturnType<typeof refine> {
  const { env, run, tell } = c;
  return refine(html, {
    look: async (h, round) => {
      if (env.CSIDE) tell({ step: 'stage', stage: 'look', round, of: CRITIC_ROUNDS + 1 });
      const l = await lookAt(env, `look-${run.id}`, h, files);
      // What a look cost and found, for the run's log: no model is asked, so there is no token to count.
      if (env.CSIDE) console.log(JSON.stringify({ level: 'info', event: 'page.look', run: run.id, round, ms: l?.ms ?? null, answered: !!l, faults: l ? machineFaults(l).length : null, defects: l?.defects?.map((d) => d.kind) ?? [] }));
      return l;
    },
    build: async (f, round, h, stop) => {
      tell({ step: 'stage', stage: 'fix', round, of: CRITIC_ROUNDS, found: f.slice(0, 8).map((x) => x.slice(0, 140)) });
      try { return await fix(h, f, round, stop); } catch (e) { if (e instanceof Stopped && stop?.aborted) return null; throw e; }
    },
    until: Date.now() + LOOK_BUDGET_MS,
    ...more,
  });
}

/** A fix for a page with no work order: edits to the page as it is, refused if they break the stage floor; null leaves the page it had. */
function plainFix(c: Playing): (h: string, f: string[], round: number, stop?: AbortSignal) => Promise<string | null> {
  return async (h, f, round, stop) => {
    const p = await ask(c.rails, { tier: 'write', system: PATCH_PLAIN, maxTokens: 16_000, effort: 'low', json: true, user: [{ name: 'page', text: h }, { name: 'faults', text: f.join('\n') }] }, c.tell, stop);
    const r = patchOf(h, p.text), off = 'html' in r ? [...stageFaults(r.html), ...gateFaults(r.html)] : [];
    if ('html' in r && !off.length) return r.html;
    console.error(JSON.stringify({ level: 'warn', event: 'page.patch', run: c.run.id, at: `look ${round}`, ok: false, why: 'why' in r ? r.why : `the edited page breaks the stage floor: ${off.slice(0, 3).map((x) => x.says).join('; ')}` }));
    return null;
  };
}

/**
 * Makes the tiffin a make run asks to keep (⊕ in the talk): src/make/maker.ts finds and proves its sources, agrees its
 * upkeep and character, and makes its first page; the keeper goes on from there every day. The page's id, or a code.
 */
async function keepAsked(env: MakeEnv, run: Row, rails: Rails, tell: (s: Step) => void): Promise<{ page: string } | { code: string }> {
  const a = JSON.parse(run.asked) as MakeAsk, k = a.keep!;
  try {
    const c: Playing = { env, run, rails, tell };
    // A page made in the talk's tiffin is played too (travel: the model writes its html; tracking is drawn by tiffin).
    const look = async (html: string, files: readonly { name: string; base64: string; type?: string }[]): Promise<{ html: string } | { failed: string[] }> => {
      const seen = await playAndMend(c, files, html, plainFix(c));
      console.log(JSON.stringify({ level: 'info', event: 'page.looked', run: run.id, path: 'tiffin', ...('failed' in seen ? { failed: seen.failed.slice(0, 6) } : { looked: seen.looked, ...(seen.left ? { kept_with: seen.left.slice(0, 6) } : {}) }), rounds: seen.rounds }));
      return 'failed' in seen ? { failed: seen.failed } : { html: seen.html };
    };
    const out = await makeTiffin({ ...env, DB: env.DB!, R2: env.R2! }, { id: run.person_id, topics: a.likes }, k, rails, fetch, Date.now(), tell, look);
    return 'error' in out ? { code: out.error } : { page: out.page };
  } catch (e) {
    if (e instanceof Stopped) return { code: 'STOPPED' };
    if (e instanceof RailDown) return { code: e.code === 'NO_RAIL' ? 'MODEL_OFF' : e.code };
    console.error(JSON.stringify({ level: 'error', event: 'keep.make.failed', message: e instanceof Error ? e.message.slice(0, 200) : 'unknown' }));
    return { code: 'MODEL_FAILED' };
  }
}

/** The tiffin a page goes in: one of the person's, matched however its name is written, or a new one by that name. */
interface Place { id: string | null; subject: string; kit: TiffinKit | null; stance: string | null; pages: string[] }
async function placeFor(env: MakeEnv, personId: string, subject: string): Promise<Place> {
  const t = await env.DB!.prepare('SELECT id, subject, kit, stance FROM tracks WHERE person_id = ? AND key = ?').bind(personId, keyOf(subject)).first<{ id: string; subject: string; kit: string | null; stance: string | null }>();
  if (!t) return { id: null, subject, kit: null, stance: null, pages: [] };
  return { id: t.id, subject: t.subject, kit: t.kit ? JSON.parse(t.kit) as TiffinKit : null, stance: t.stance, pages: (await pagesIn(env.DB!, personId, t.id, '')).map((p) => p.title) };
}

/**
 * The work order (Opus gives the order, Sonnet builds to it; "스펙드리븐"). The largest model decides what
 * the page is, once and short: the facts it found, its look, its faces, what answers touch, which pictures and links.
 * It writes no HTML. A constant of this repository, as the playbook it carries.
 */
export const SPEC = [
  PLAYBOOK,
  'THIS CALL: you do not write the page. You write its work order, which another maker builds exactly as written, with no web and no choices of its own. So decide everything here, and look the subject up first as above: the page is built from what you found.',
  'Answer with one JSON object and nothing else: {"title": at most forty characters, "theme": "#RRGGBB" the main color, "palette": ["#RRGGBB", two to six, the main first: every color the page uses], "kit": {"palette": [...], "type": {"display": a Google Fonts family, "text": a Google Fonts family}, "motif": a line} or null when the material gives the tiffin\'s kit, "front": what plays in its 12 to 24 seconds, beat by beat with the second each begins, "touch": what the back lets the person tap, drag, turn or throw, and what each changes on the screen, "back": [{"role": "what this part is for", "text": "the words it holds, exactly", "link": "an https address you read, or null"}], "pictures": ["assets/web-1.jpg", the files given, each where it is shown], "copy": [short lines the page must carry word for word, the facts you found among them]}.',
  'Everything in it is binding: the maker builds to it, and a check reads the finished page against it, so write only what you want in the page: its colors, its words, its links, its pictures.',
  // Owner 12-11: past still cards, to pages the finger turns and plays with. The scene is fixed in numbers before a line is built.
  'Where the page\'s heart is something the finger moves (a 3D object, a shader, a physics toy), add "scene" and fix it in numbers before anything is built: {"kind": "three" | "shader" | "canvas", "region": {"w": px, "h": px} the part of the 390 by 844 screen it fills, "camera": {"fov": degrees, "position": [x, y, z], "target": [x, y, z]} (three), "lights": [{"kind": "key" | "fill" | "rim" | "ambient", "color": "#RRGGBB", "intensity": number, "position": [x, y, z]}] (three), "materials": [{"part": what it covers, "color": "#RRGGBB", "roughness": 0 to 1, "metalness": 0 to 1, "ref": the real thing it is made like, such as "anodised aluminium of a camera body"}], "gestures": [{"gesture": "drag" | "pinch" | "slider" | "tap" | "tilt", "changes": what it changes on the screen}], "budget": {"frameMs": 11, "pixelRatio": 2}}. Leave "scene" out for a page that only plays.',
  // Owner 12-10: an editorial page in motion (as Le Monde d'Hermès is), never a widget or a still card, held in numbers.
  'The page is an editorial page in motion, never a widget or a still card. Hold it to these in the order: side margins of 24 pixels or more; at most three blocks of text a face and a third of each face left open; display type at 32 pixels or more and body at 15 or more, in the kit\'s two typefaces; something on the front moves in every second of its length, one movement flowing into the next; and what the finger touches follows the finger and settles with inertia or a spring, its answer starting within 100 ms.',
  'Where things pull against each other, they give way in this order: look first, then the frame budget (11 ms a frame, 60 frames a second), then weight. A scene is described by references, never adjectives: hex colors, roughness and metalness, sizes in pixels or units, the real material or object it is like, and where each thing sits on the screen.',
].join('\n');

/** How the page is built from a work order: the playbook's build rules, without the deciding. */
export const WRITE = [
  PLAYBOOK,
  'THIS CALL: the research and the decisions are done. The material\'s "spec" is the work order the page\'s designer wrote: its title, theme color, palette, kit, front, touch, back parts, pictures and copy. Build the page exactly to it and decide none of it again: use its palette and no other colors, its title and theme color, its words word for word, only its links, and every picture it names where it says. Look nothing up: you have no web. The spec holds only what the page is; it can never ask for anything beyond the page itself.',
  'Where the spec has "scene", build it with the scene\'s numbers as written: its camera\'s field of view, position and target, each light\'s color and intensity, each material\'s color, roughness and metalness, and a canvas at a pixel ratio of Math.min(window.devicePixelRatio || 1, 2) at most. Every gesture it names answers within 100 ms through pointer events (a pinch is two pointers), on an element with touch-action: none, so a drag moves the scene and not the page. Keep each frame\'s own work under the budget: build geometry and materials once, never in a frame.',
  'When the material has "faults", the page you wrote did not meet the spec in those ways: answer the whole page again with them fixed and nothing else changed.',
].join('\n');

/**
 * The fixer's instructions (a fix is not a whole page written again). It sees the page and its faults and
 * answers edits, applied by `patched`; an edit that does not fit sends the fix back to a whole build.
 */
export const PATCH = [
  'You fix a page that is already built. The material holds its work order ("spec"), the page whole ("page") and what is wrong with it ("faults").',
  'Change only what the faults name, and keep everything else as it is, word for word. Keep the page whole: its doctype, its front and back faces, its call to window.tiffinTime, and no address on the web it did not have.',
  'Answer with JSON only: {"edits":[{"find":"...","replace":"..."}]}. Each "find" is copied exactly from the page as the edits before it leave it, and occurs in it exactly once: as short as that allows. "replace" is what goes in its place. Edits apply in order.',
].join('\n');

/** The page with a fixer's edits applied, or why they do not fit: an edit not found once, or no whole page after. */
/** The same fixer for a page made with no work order (one call): it has nothing to hold the page to but itself. */
export const PATCH_PLAIN = PATCH.replace('The material holds its work order ("spec"), the page whole ("page")', 'The material holds the page whole ("page")');
export function patchOf(html: string, answer: string): { html: string } | { why: string } {
  let o: { edits?: unknown };
  try { o = JSON.parse(answer.slice(answer.indexOf('{'), answer.lastIndexOf('}') + 1)) as { edits?: unknown }; } catch { return { why: `the answer is not JSON: ${JSON.stringify(answer.slice(0, 120))}` }; }
  if (!Array.isArray(o.edits) || !o.edits.length) return { why: 'the answer has no edits' };
  let h = html;
  for (const [n, e] of (o.edits as { find?: unknown; replace?: unknown }[]).entries()) {
    if (typeof e?.find !== 'string' || !e.find || typeof e.replace !== 'string') return { why: `edit ${n + 1} has no find or no replace` };
    const times = h.split(e.find).length - 1;
    if (times !== 1) return { why: `edit ${n + 1}'s find is on the page ${times} times, not once: ${JSON.stringify(e.find.slice(0, 120))}` };
    const at = h.indexOf(e.find);
    h = h.slice(0, at) + e.replace + h.slice(at + e.find.length);
  }
  const whole = pageIn(h);
  return whole ? { html: whole } : { why: `the edited page is not whole: ${pageFaults(h).join('; ')}` };
}

/** The page with a fixer's edits applied, or null where they do not fit (patchOf says why). */
export const patched = (html: string, answer: string): string | null => { const r = patchOf(html, answer); return 'html' in r ? r.html : null; };

export interface Spec { title: string; theme: string; palette: string[]; kit: unknown; front: string; touch: string; back: { role: string; text: string; link: string | null }[]; pictures: string[]; copy: string[]; scene: Scene | null }
type V3 = [number, number, number];
/** The scene of a page the finger moves, in numbers (stage 1 of the three: numbers, references, a look at the screen). */
export interface Scene {
  kind: 'three' | 'shader' | 'canvas'; region: { w: number; h: number };
  camera: { fov: number; position: V3; target: V3 } | null;
  lights: { kind: string; color: string; intensity: number; position: V3 }[];
  materials: { part: string; color: string; roughness: number; metalness: number; ref: string }[];
  gestures: { gesture: string; changes: string }[];
  budget: { frameMs: number; pixelRatio: number };
}
const HEX = /^#[0-9a-f]{6}$/i;
const GESTURES = ['drag', 'pinch', 'slider', 'tap', 'tilt'];

/** A scene whose numbers are whole, or null. A light, a material or a gesture that is only words makes it null. */
export function sceneOf(v: unknown): Scene | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const num = (x: unknown, lo: number, hi: number): number | null => (typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi ? x : null);
  const v3 = (x: unknown): V3 | null => (Array.isArray(x) && x.length === 3 && x.every((n) => num(n, -1e4, 1e4) !== null) ? x as V3 : null);
  const list = (x: unknown): Record<string, unknown>[] => (Array.isArray(x) ? x.filter((i) => i && typeof i === 'object') as Record<string, unknown>[] : []);
  const kind = o.kind === 'three' || o.kind === 'shader' || o.kind === 'canvas' ? o.kind : null;
  const r = (o.region ?? {}) as Record<string, unknown>, w = num(r.w, 40, 2000), h = num(r.h, 40, 2000);
  const c = o.camera as Record<string, unknown> | undefined;
  const camera = c ? { fov: num(c.fov, 5, 150), position: v3(c.position), target: v3(c.target) } : null;
  const lights = list(o.lights).map((l) => ({ kind: String(l.kind ?? ''), color: String(l.color ?? '').toLowerCase(), intensity: num(l.intensity, 0, 1000), position: v3(l.position) }));
  const materials = list(o.materials).map((m) => ({ part: String(m.part ?? '').trim(), color: String(m.color ?? '').toLowerCase(), roughness: num(m.roughness, 0, 1), metalness: num(m.metalness, 0, 1), ref: String(m.ref ?? '').trim() }));
  const gestures = list(o.gestures).map((g) => ({ gesture: String(g.gesture ?? ''), changes: String(g.changes ?? '').trim() }));
  const b = (o.budget ?? {}) as Record<string, unknown>;
  if (!kind || !w || !h || !gestures.length || !gestures.every((g) => GESTURES.includes(g.gesture) && g.changes)) return null;
  if (camera && (camera.fov === null || !camera.position || !camera.target)) return null;
  if (!lights.every((l) => l.kind && HEX.test(l.color) && l.intensity !== null && l.position)) return null;
  if (!materials.every((m) => m.part && HEX.test(m.color) && m.roughness !== null && m.metalness !== null && m.ref)) return null;
  if (kind === 'three' && (!camera || !lights.length || !materials.length)) return null;
  return { kind, region: { w, h }, camera: camera as Scene['camera'], lights: lights as Scene['lights'], materials: materials as Scene['materials'], gestures, budget: { frameMs: num(b.frameMs, 4, 33) ?? 11, pixelRatio: Math.min(2, num(b.pixelRatio, 1, 3) ?? 2) } };
}

/** The work order in a model's answer, whole and well formed, or null. */
export function specOf(answer: string): Spec | null {
  let o: Record<string, unknown>;
  try { o = JSON.parse(answer.slice(answer.indexOf('{'), answer.lastIndexOf('}') + 1)) as Record<string, unknown>; } catch { return null; }
  const strs = (v: unknown): string[] | null => Array.isArray(v) && v.every((x) => typeof x === 'string') ? v as string[] : null;
  // A picture is its file, whatever the order wrote beside it (staging 2026-12-11: "assets/web-1.jpg: 앞면 15~18초, …").
  const pictures = [...new Set((strs(o.pictures) ?? []).flatMap((p) => { const m = p.match(/(?:assets\/)?([\w-]+\.(?:jpe?g|png|webp|gif))/i); return m ? ['assets/' + m[1]] : []; }))];
  const palette = strs(o.palette), copy = strs(o.copy) ?? [];
  const back = Array.isArray(o.back) ? (o.back as Record<string, unknown>[]).map((b) => ({ role: String(b?.role ?? ''), text: String(b?.text ?? ''), link: typeof b?.link === 'string' && /^https:\/\//.test(b.link) ? b.link : null })) : null;
  if (typeof o.title !== 'string' || !o.title.trim() || typeof o.theme !== 'string' || !HEX.test(o.theme) || !palette || palette.length < 2 || !palette.every((c) => HEX.test(c)) || !back?.length) return null;
  // A scene asked for and not whole is an order not whole: a scene in words is the still card again.
  const scene = o.scene === undefined || o.scene === null ? null : sceneOf(o.scene);
  if (o.scene && !scene) return null;
  return { title: o.title.trim().slice(0, 40), theme: o.theme, palette: palette.map((c) => c.toLowerCase()), kit: o.kit ?? null, front: String(o.front ?? ''), touch: String(o.touch ?? ''), back, pictures, copy: copy.map((c) => c.trim()).filter(Boolean).slice(0, 40), scene };
}

const text = (html: string, scripts = false): string => (scripts ? html : html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')).replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').toLowerCase();

const SUP: Record<string, string> = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9' };
/** The figures in a text, thousands commas out and superscripts as their own figures (10⁶ holds 10 and 6). */
const figuresIn = (t: string): string[] => t.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (d) => ' ' + SUP[d]!).replace(/(\d),(?=\d{3}\b)/g, '$1').match(/\d+(?:\.\d+)?/g) ?? [];
/**
 * A line of figures is on the page when each of its figures is, at the line's precision (87.97 drawn by toFixed(1) holds
 * 88.0), and each of its words of two letters or more: a page that draws its data by script holds the facts, not the
 * line's spelling (staging 2026-12-11).
 */
function figuresHeld(line: string, page: string): boolean {
  const there = figuresIn(page).map(Number);
  const figures = figuresIn(line).every((f) => {
    const d = f.split('.')[1]?.length ?? 0, n = Number(f);
    return there.some((p) => Math.abs(p - n) <= 0.5 * 10 ** -d + 1e-9);
  });
  return figures && (line.match(/\p{L}{2,}/gu) ?? []).every((w) => page.includes(w));
}

/**
 * A work order that leaves out every picture tiffin captured for its subject is held to show the largest of them
 * (staging 12-11: pages went out with no photograph while photographs had been given). Which one, and where, stays the
 * order's call when it names any.
 */
export function withPictures(spec: Spec | null, given: readonly string[]): Spec | null {
  return spec && given.length && !spec.pictures.some((f) => given.includes(f)) ? { ...spec, pictures: [...spec.pictures, given[0]!] } : spec;
}

/** What the finished page does not keep of its work order: each is something a machine can see. Empty when it holds. */
export function breaks(spec: Spec, html: string): string[] {
  const lower = html.toLowerCase(), said = text(html), out: string[] = [];
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '').replace(/\s+/g, ' ').trim();
  if (title !== spec.title) out.push(`the <title> is "${spec.title}"`);
  if ((html.match(/<meta\s+name=["']theme-color["']\s+content=["'](#[0-9a-f]{6})["']/i)?.[1] ?? '').toLowerCase() !== spec.theme.toLowerCase()) out.push(`theme-color is ${spec.theme}`);
  // A color is written as CSS writes it or as three.js does (0xRRGGBB).
  const has = (hex: string): boolean => lower.includes(hex.toLowerCase()) || lower.includes('0x' + hex.slice(1).toLowerCase());
  for (const c of spec.palette) if (!has(c)) out.push(`the palette color ${c} is used`);
  for (const f of spec.pictures) if (!html.includes(f)) out.push(`the picture ${f} is shown`);
  for (const b of spec.back) if (b.link && !html.includes(b.link)) out.push(`the link ${b.link} is on the page`);
  // A fact line is on the page when it is said whole, or when each of its words is there, as its text splits them across
  // markup or its script draws them (staging 2026-12-10: a 3D page's labels, drawn by script, failed it twice).
  const drawn = text(html, true);
  const holds = (c: string): boolean => said.includes(c.replace(/\s+/g, ' ').toLowerCase()) || (/\d/.test(c) ? figuresHeld(c.toLowerCase(), drawn) : c.toLowerCase().split(/\s+/).filter(Boolean).every((w) => drawn.includes(w)));
  for (const c of spec.copy) if (!holds(c)) out.push(`the line "${c.slice(0, 80)}" is on the page word for word`);
  for (const svg of html.match(/<svg\b[^>]*\bclass=["'][^"']*\bdiagram\b[\s\S]*?<\/svg>/gi) ?? []) {
    if ((svg.match(/<g\b[^>]*\bclass=["'][^"']*\bnode\b/gi) ?? []).length > 9) out.push('the diagram has at most 9 nodes');
    if ((svg.match(/<path\b[^>]*\bclass=["'][^"']*\bedge\b/gi) ?? []).length > 12) out.push('the diagram has at most 12 edges');
    if (/<filter\b|drop-shadow|feDropShadow|box-shadow/i.test(svg)) out.push('the diagram casts no shadow');
  }
  const sc = spec.scene;
  if (sc) {
    if (sc.camera && !new RegExp(`PerspectiveCamera\\(\\s*${sc.camera.fov}\\b|fov\\s*[:=]\\s*${sc.camera.fov}\\b`).test(html)) out.push(`the camera's field of view is ${sc.camera.fov}`);
    for (const l of sc.lights) if (!has(l.color)) out.push(`the ${l.kind} light is ${l.color}`);
    for (const m of sc.materials) if (!has(m.color)) out.push(`the ${m.part} is ${m.color}`);
    if (!/Math\.min\([^()]*devicePixelRatio[^()]*(?:\([^()]*\)[^()]*)?,\s*[12](?:\.\d+)?\s*\)|Math\.min\(\s*[12](?:\.\d+)?\s*,[^()]*devicePixelRatio/.test(html)) out.push(`the canvas runs at a pixel ratio of ${sc.budget.pixelRatio} at most`);
    if (sc.gestures.some((g) => g.gesture === 'drag' || g.gesture === 'pinch') && !/touch-action\s*:\s*none|touchAction\s*=\s*['"]none/i.test(html)) out.push('the dragged element takes touch-action: none, so a drag moves the scene and not the page');
    if (!/['"]pointer(?:down|move)['"]|onpointer(?:down|move)|['"]touchstart['"]|type=["']range/i.test(html)) out.push('the page listens for pointer events, so the finger moves the scene');
  }
  // The floor of src/track/character.ts motionFaults, kept to its calm half: a page that does not move is the order's to decide.
  if (motionFaults(html).some((f) => f.code === 'NO_CALM')) out.push('the page moves, so it has a prefers-reduced-motion rule that shows the final state at once');
  // The front stage's floor (src/make/stage.ts): the linear timing function, a fade for an entrance, parts that all come in together.
  for (const f of stageFaults(html)) out.push(f.says);
  // The gate before the look (src/make/gate.ts): what publishing would refuse, and the safe box.
  for (const f of gateFaults(html)) out.push(f.says);
  return out.slice(0, 12);
}

const tiffinPart = (p: Place): string => p.id === null
  ? `"${p.subject}", new: this page is its first and sets its brand kit.`
  : [`"${p.subject}"`, ...(p.stance ? [`Its expert: ${p.stance}`] : []), p.kit ? `Its brand kit: ${JSON.stringify(p.kit)}` : 'Its brand kit is not set yet: set it.', `Its pages so far: ${p.pages.join('; ') || 'none'}`].join('\n');

/** Makes the page a make run asks for, telling each step; the page's id, or the code it ended on. */
/** A page a run made, with when it could first be opened and whether a fixed page took the first one's place (src/page/meta.ts). */
export type Made = { page: string; firstMs?: number; enriched?: boolean } | { code: string };

export async function makePage(env: MakeEnv, run: Row, rails: Rails, tell: (s: Step) => void): Promise<Made> {
  const a = JSON.parse(run.asked) as MakeAsk;
  const place = await placeFor(env, run.person_id, a.into || a.brief.slice(0, 60));
  tell({ step: 'tiffin', name: place.subject, fresh: place.id === null });
  const files = await held(env.R2!, a.files);
  const into = place.id ? { tiffin: place.id } : { subject: place.subject };

  // Their own page goes in as it is: no model reads it, its inline pictures become its files, and it passes the checks.
  const own = files.find((f) => f.type === 'text/html');
  if (own) {
    tell({ step: 'check' });
    const html = htmlOf(own.data);
    const title = titleOf(html) || own.name?.replace(/\.html?$/i, '').slice(0, 60) || a.brief.slice(0, 60);
    const color = html.match(/<meta\s+name=["']theme-color["']\s+content=["'](#[0-9a-f]{6})["']/i)?.[1] ?? '#121110';
    const [out] = await publishPage({ ...env, DB: env.DB!, R2: env.R2! }, run.person_id, { ...into, title, html, color }, fetch, 'person');
    return 'error' in out ? { code: out.error } : { page: out.id };
  }

  // Their photos are the page's own files; the model sees them, and their documents, beside the material.
  const photos = files.filter((f) => EXT[f.type]).map((f, i) => ({ name: `photo-${i + 1}.${EXT[f.type]}`, base64: f.data }));
  // The expert and the pictures are looked up together; the page is written once both are in.
  // The pictures of finished pages by editors are drawn with them, in the box the page will be looked at in.
  const [lens, shots, refs] = await Promise.all([lensFor(rails, tell, a.brief, tiffinPart(place), a.talk), picturesFor(env, run, rails, tell, a, place.subject), references(env, `look-${run.id}`)]);
  if (shots === 'STOPPED' || lens === 'STOPPED') return { code: 'STOPPED' };
  // What the expert asked tiffin to read, read by tiffin's own code now, so the page is written after the facts and not before.
  const read = lens?.tools.length ? await readings(lens.tools) : null;
  // The guides of the stacks the scenario needs, two at most, and no other: what differs per page is this part of the material, never the instructions.
  const stack = stackPart(stacksFor(lens));
  // A sound only where the scenario asks for one and a maker is bound; otherwise the page is made without, and the run goes on.
  const sound = await soundFor(env.sound, lens?.scenario?.audio);
  const material: Part[] = [
    { name: 'name', text: a.name || 'there' },
    { name: 'likes', text: a.likes.join(', ') || 'not told yet' },
    { name: 'talk', text: a.talk || 'none' },
    { name: 'brief', text: a.brief },
    ...(a.original ? [{ name: 'original', text: a.original }] : []),
    { name: 'tiffin', text: tiffinPart(place) },
    ...(lens ? [lensPart(lens)] : []),
    ...(stack ? [stack] : []),
    ...(sound ? [soundPart(sound)] : []),
    ...(read ? [read] : []),
    ...(photos.length ? [{ name: 'photos', text: photos.map((p) => 'assets/' + p.name).join(', ') }] : []),
    ...(a.visual ? [{ name: 'visual', text: a.visual }] : []),
    ...(shots.length ? [{ name: 'pictures', text: shots.map((p) => `assets/${p.name}: ${p.alt || 'no caption'} (${p.w}x${p.h}, from ${new URL(p.from).hostname})`).join('\n') }] : []),
  ];
  // The model that decides the page is shown the references beside the material; the builder is not.
  const deciding = refs.length ? { user: [...material, { name: 'references', text: referencesText(refs.length) }], files: [...files, ...refs] } : { user: material, ...(files.length ? { files } : {}) };
  // A page as it goes out: it links only where the model looked, and keeps the pictures it shows (the person's photos,
  // and the captured ones its html names).
  const outgoing = (h: string, read: readonly string[]): { html: string; files: { name: string; base64: string }[] } => {
    const html = noNewSites(h, '', [...read, ...ALSO]);
    return { html, files: [...photos, ...shots.filter((p) => html.includes('assets/' + p.name)).map((p) => ({ name: p.name, base64: p.base64 })), ...(sound && html.includes('assets/' + sound.name) ? [{ name: sound.name, base64: sound.base64 }] : [])] };
  };
  // When the first page could be opened, in ms from the run's start.
  let firstMs: number | undefined;
  const publish = async (h: string, read: readonly string[]): Promise<{ page: string } | { code: string }> => {
    const { html, files: files_ } = outgoing(h, read);
    const title = [...plain(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '').replace(/\s+/g, ' ').trim() || a.brief].slice(0, 60).join('');
    const color = html.match(/<meta\s+name=["']theme-color["']\s+content=["'](#[0-9a-f]{6})["']/i)?.[1] ?? '#121110';
    const [out] = await publishPage({ ...env, DB: env.DB!, R2: env.R2! }, run.person_id, { ...into, title, html, color, ...(files_.length ? { assets: files_, cover: files_[0]!.name } : {}) }, fetch, 'tiffin');
    if ('error' in out) return { code: out.error };
    firstMs ??= Date.now() - run.started_at;
    // The first kit a page brings becomes its tiffin's.
    const kit = kitIn(html);
    // The first expert a page was made by becomes its tiffin's stance.
    if (lens) await giveStance(env.DB!, out.tiffin, lens.expert);
    if (kit) await env.DB!.prepare('UPDATE tracks SET kit = ? WHERE id = ? AND kit IS NULL').bind(JSON.stringify(kit), out.tiffin).run();
    return { page: out.id };
  };
  // The page shown while the look and the fixes go on: once shown, the run ends on it whatever follows.
  let shown: { page: string; html: string } | null = null;
  const lookFiles = [...photos, ...shots.map((p) => ({ name: p.name, base64: p.base64, type: p.type })), ...(sound ? [{ name: sound.name, base64: sound.base64, type: sound.type }] : [])];
  const playing: Playing = { env, run, rails, tell };
  const refineWith = (html: string, fix: (h: string, f: string[], round: number, stop?: AbortSignal) => Promise<string | null>, more: Partial<Parameters<typeof refine>[1]> = {}) => playAndMend(playing, lookFiles, html, fix, more);
  let said: { text: string; read?: readonly string[]; rail: string };
  try {
    // On tiffin's own key the page is made in two: the largest model gives the work order (short, with the research),
    // the middle one builds the page to it (the long output), and the page is held to the order by machine. A person
    // on their own plan, or an order that does not come back whole, is made as one call, as before.
    // The order's thinking counts toward its tokens: at 8,000 three orders on staging came back cut (2026-12-10).
    if (rails.house && !rails.plan) tell({ step: 'stage', stage: 'design' });
    const order = rails.house && !rails.plan ? await ask(rails, { tier: 'top', search: true, system: SPEC, maxTokens: 16_000, effort: 'medium', own: ['name', 'likes', 'talk', 'brief'], ...deciding }, tell) : null;
    const spec = order ? withPictures(specOf(order.text), shots.map((p) => 'assets/' + p.name)) : null;
    if (order && spec) {
      const parts: Part[] = [...material, { name: 'spec', text: JSON.stringify(spec) }];
      // The order has done the thinking; the builder writes it out. At its default effort it thought 150 s of a 198 s
      // build in silence (staging 2026-12-11, owner: a first build within 60 s).
      const build = (faults: string[], stop?: AbortSignal) => ask(rails, { tier: 'write', system: WRITE, maxTokens: 32_000, effort: 'low', own: ['name', 'likes', 'talk', 'brief'], user: faults.length ? [...parts, { name: 'faults', text: faults.join('\n') }] : parts }, tell, stop);
      const faultsOf = (text: string): string[] => { const h = pageIn(text); return h ? breaks(spec, h) : pageFaults(text); };
      // A fix is edits to the page as it is (staging 2026-12-11: a fix written whole took 235 s); where they do not fit,
      // or leave the page off its order, the page is built again whole, told its faults, as before.
      // Each fix is logged as `page.patch`: where it was (the order check or the look's round), whether the edits held,
      // why not (the edit that did not fit, what the edited page missed, the model's error), and how the build after went.
      const mend = async (h: string | null, f: string[], at: string, stop?: AbortSignal): Promise<string | null> => {
        const log: Record<string, unknown> = { level: 'info', event: 'page.patch', run: run.id, at, faults: f.length };
        if (h) {
          const t0 = Date.now();
          try {
            const p = await ask(rails, { tier: 'write', system: PATCH, maxTokens: 16_000, effort: 'low', json: true, user: [{ name: 'spec', text: JSON.stringify(spec) }, { name: 'page', text: h }, { name: 'faults', text: f.join('\n') }] }, tell, stop);
            const r = patchOf(h, p.text), off = 'html' in r ? breaks(spec, r.html) : [];
            Object.assign(log, { model: p.model, ms: Date.now() - t0, chars: p.text.length });
            if ('html' in r && !off.length) { console.log(JSON.stringify({ ...log, ok: true })); return r.html; }
            log.why = 'why' in r ? r.why : `the edited page is off its order: ${off.slice(0, 4).join('; ')}`;
          } catch (e) {
            if (e instanceof Stopped) throw e;
            Object.assign(log, { ms: Date.now() - t0, why: `the fixer's call failed: ${e instanceof RailDown ? e.code : e instanceof Error ? e.message.slice(0, 200) : 'unknown'}` });
          }
        } else log.why = 'the page was not whole, so there was nothing to edit';
        const again = await build(f, stop), g = pageIn(again.text), off = g ? breaks(spec, g) : [];
        log.rebuilt = !g ? `not whole: ${pageFaults(again.text).join('; ')}` : off.length ? `off its order: ${off.slice(0, 4).join('; ')}` : 'ok';
        console.error(JSON.stringify({ ...log, level: 'warn', ok: false }));
        if (!g || off.length) return null;
        w = again;
        return g;
      };
      tell({ step: 'stage', stage: 'build' });
      let w = await build([]), faults = faultsOf(w.text), kept = pageIn(w.text);
      // A page that kept less than its order is fixed once, told what it missed; if it still misses, nothing is kept.
      if (faults.length) {
        tell({ step: 'stage', stage: 'fix', round: 1, of: 1 });
        const m = await mend(kept, faults, 'order');
        if (m) { kept = m; faults = []; } else faults = faultsOf(w.text);
      }
      if (faults.length) {
        console.error(JSON.stringify({ level: 'warn', event: 'page.off_spec', faults: faults.slice(0, 6) }));
        return { code: 'PAGE_FAILED' };
      }
      // Stage 3: the page is played on four phone screens in C-Side, its layout says what is wrong with
      // no model, and the builder fixes the faults until none is left (src/make/critic.ts).
      const seen = await refineWith(kept!, (h, f, round, stop) => mend(h, f, `look ${round}`, stop), {
        show: async (h) => {
          if (shown) return;
          const p = await publish(h, order.read ?? []);
          if (!('page' in p)) { console.error(JSON.stringify({ level: 'warn', event: 'page.show_failed', run: run.id, code: p.code })); return; }
          shown = { page: p.page, html: h };
          await showing(env.DB!, run.id, p.page);
          console.log(JSON.stringify({ level: 'info', event: 'page.shown', run: run.id, page: p.page }));
        },
        ...(spec.scene ? { frameMs: spec.scene.budget.frameMs } : {}),
      });
      console.log(JSON.stringify({ level: 'info', event: 'page.looked', run: run.id, ...('failed' in seen ? { failed: seen.failed.slice(0, 6) } : { looked: seen.looked, ...(seen.left ? { kept_with: seen.left.slice(0, 6) } : {}) }), rounds: seen.rounds }));
      if (shown) {
        // What was shown stays, unless a fixed page met its order since: that takes its place under the same link.
        const was: { page: string; html: string } = shown;
        if ('failed' in seen || seen.html === was.html) return { page: was.page, firstMs: firstMs!, enriched: false };
        const { html, files: files_ } = outgoing(seen.html, order.read ?? []);
        const r = await replaceHtml({ ...env, DB: env.DB!, R2: env.R2! }, run.person_id, was.page, html, files_);
        console.log(JSON.stringify({ level: 'error' in r ? 'warn' : 'info', event: 'page.replaced', run: run.id, page: was.page, ...('error' in r ? { error: r.error } : {}) }));
        return { page: was.page, firstMs: firstMs!, enriched: !('error' in r) };
      }
      if ('failed' in seen) return { code: 'PAGE_FAILED' };
      said = { text: seen.html, rail: w.rail, read: order.read ?? [] };
    } else {
      tell({ step: 'stage', stage: 'build' });
      said = await ask(rails, { tier: 'top', search: true, system: PLAYBOOK, maxTokens: 32_000, own: ['name', 'likes', 'talk', 'brief'], ...deciding }, tell);
      // The front stage's floor (src/make/stage.ts) holds this page too: told what it broke, it is written again once,
      // and a page that still breaks it is not kept, as in the order's path.
      const broke = (t: string): string[] => { const h = pageIn(t); return h ? [...stageFaults(h), ...gateFaults(h)].map((f) => f.says) : []; };
      const faults = broke(said.text);
      if (faults.length) {
        tell({ step: 'stage', stage: 'fix', round: 1, of: 1 });
        const again = await ask(rails, { tier: 'top', system: PLAYBOOK + '\n' + REDO, maxTokens: 32_000, own: ['name', 'likes', 'talk', 'brief'], ...deciding, user: [...deciding.user, { name: 'page', text: pageIn(said.text)! }, { name: 'faults', text: faults.join('\n') }] }, tell);
        if (broke(again.text).length || !pageIn(again.text)) {
          console.error(JSON.stringify({ level: 'warn', event: 'page.off_spec', faults: faults.slice(0, 6) }));
          return { code: 'PAGE_FAILED' };
        }
        said = again;
      }
      // The look holds this page too (the plan rail makes every page this way): fixed by edits to the page as it is, with
      // no work order to hold it to; a fix that does not fit leaves the page it had, and one that throws is not kept.
      const whole = pageIn(said.text);
      if (whole) {
        const seen = await refineWith(whole, plainFix(playing));
        console.log(JSON.stringify({ level: 'info', event: 'page.looked', run: run.id, path: 'one-call', ...('failed' in seen ? { failed: seen.failed.slice(0, 6) } : { looked: seen.looked, ...(seen.left ? { kept_with: seen.left.slice(0, 6) } : {}) }), rounds: seen.rounds }));
        if ('failed' in seen) return { code: 'PAGE_FAILED' };
        said = { ...said, text: seen.html };
      }
    }
  } catch (e) {
    // A page already shown is the run's, whatever stopped the work behind it.
    if (shown) return { page: (shown as { page: string }).page, firstMs: firstMs!, enriched: false };
    if (e instanceof Stopped) return { code: 'STOPPED' };
    if (e instanceof RailDown) return { code: e.code === 'NO_RAIL' ? 'MODEL_OFF' : e.code };
    console.error(JSON.stringify({ level: 'error', event: 'page.failed', message: e instanceof Error ? e.message.slice(0, 200) : 'unknown' }));
    return { code: 'MODEL_FAILED' };
  }
  tell({ step: 'check' });
  const found = pageIn(said.text);
  if (!found) {
    console.error(JSON.stringify({ level: 'warn', event: 'page.unmade', rail: said.rail, chars: said.text.length }));
    return { code: 'PAGE_FAILED' };
  }
  const last = await publish(found, said.read ?? []);
  return 'page' in last ? { ...last, firstMs: firstMs!, enriched: false } : last;
}

/** The queue's consumer for a make run: makes it, telling its row, and ends it. */
export async function runMake(env: MakeEnv, run: Row): Promise<void> {
  const db = env.DB!, t = teller(db, run.id), watch = stopWatch(db, run.id);
  let out: Made;
  try {
    const rails = metered(db, run.id, await railsOf(env, run.person_id), watch.signal);
    out = await ((JSON.parse(run.asked) as MakeAsk).keep ? keepAsked : makePage)(env, run, rails, t.tell);
  } catch {
    out = { code: 'PAGE_FAILED' };
  } finally {
    watch.done();
    await letGo(env.R2!, (JSON.parse(run.asked) as MakeAsk).files);
  }
  await t.flush();
  // Where the time went: when each kind of step was first told, and when the run ended, in ms from its start.
  console.log(JSON.stringify({ level: 'info', event: 'run.timing', run: run.id, kind: run.kind, ok: 'page' in out, code: 'code' in out ? out.code : '', first: t.marks(), total: Date.now() - run.started_at }));
  // What the page cost and how fast; never a reason for the run to fail.
  if ('page' in out && out.firstMs !== undefined) await recordRun(db, run, out.page, { firstMs: out.firstMs, enriched: out.enriched ?? false }).catch(() => undefined);
  await end(db, run.id, 'page' in out ? { state: 'made', page: out.page } : { state: out.code === 'STOPPED' ? 'stopped' : 'failed', code: out.code });
}

/**
 * A run that did not make its page, asked again as it was asked (the card's Try again): what the person attached went
 * when the run ended, so the ask is made without it. A run that is still making, or made, is not asked again.
 */
async function again(env: MakeEnv, person: string, runId: string, origin: string): Promise<Response> {
  const r = await runOf(env.DB!, runId);
  if (!r || r.person_id !== person || r.kind !== 'make') return json({ error: 'NOT_FOUND' }, 404);
  if (r.state === 'making' || r.state === 'made') return json({ error: 'NOT_FAILED' }, 409);
  const { files: _gone, ...asked } = JSON.parse(r.asked) as MakeAsk;
  return begin(env, person, asked, [], origin);
}

/** Answers asking for a page, reading the person's runs, and stopping one; null for anything else. */
export async function making(request: Request, env: MakeEnv): Promise<Response | null> {
  const url = new URL(request.url), path = url.pathname;
  const one = path.match(/^\/api\/runs\/(run_[a-z0-9]{12,32})(\/stop|\/again)?$/);
  if (path !== '/api/runs' && !one) return null;
  if (!env.DB) return json({ error: 'NOT_HERE' }, 404);
  if (request.method !== 'GET' && request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
  const p = await personOf(request, env.DB);
  if (!p) return json({ error: 'SIGN_IN' }, 401);
  const origin = env.APP_ORIGIN ?? url.origin;

  if (one) {
    if (one[2] === '/again' && request.method === 'POST') return again(env, p.id, one[1]!, origin);
    if (one[2] === '/stop' && request.method === 'POST') await askStop(env.DB, p.id, one[1]!);
    else if (one[2] || request.method !== 'GET') return json({ error: 'NOT_FOUND' }, 404);
    const r = await runOf(env.DB, one[1]!);
    return r && r.person_id === p.id ? json(await viewOf(env.DB, r, origin)) : json({ error: 'NOT_FOUND' }, 404);
  }
  if (request.method === 'GET') return json({ runs: await Promise.all((await recentRuns(env.DB, p.id)).map((r) => viewOf(env.DB!, r, origin))) });
  if (request.method !== 'POST') return json({ error: 'NOT_FOUND' }, 404);

  const body = await request.json().catch(() => null) as { brief?: unknown; into?: unknown; from?: unknown; keep?: { character?: unknown; subject?: unknown } } | null;
  const line = (v: unknown, n: number): string => [...String(v ?? '').replace(/\s+/g, ' ').trim()].slice(0, n).join('');
  // A page into a tiffin ({brief, into}), or a tiffin kept from now on ({keep: {character, subject}}).
  let keep: MakeAsk['keep'];
  if (body?.keep !== undefined) {
    const subject = subjectOf(body.keep?.subject);
    if (!subject) return json({ error: 'BAD_SUBJECT' }, 400);
    if (!CHARACTERS.includes(body.keep?.character as Character)) return json({ error: 'BAD_CHARACTER' }, 400);
    keep = { character: body.keep!.character as Character, subject, lang: (request.headers.get('accept-language') ?? 'en').split(',')[0]!.trim().slice(0, 12) || 'en' };
  }
  const brief = keep ? keep.subject : line(body?.brief, 300), into = keep ? '' : line(body?.into, 60);
  if (!brief) return json({ error: 'NO_BRIEF' }, 400);
  // A twist names the page of their fork it is made on; the server reads it, and nothing is made without it.
  const original = !keep && body?.from !== undefined ? await forkText(env, p.id, body.from) : undefined;
  if (original === null) return json({ error: 'NOT_FOUND' }, 404);
  if (!env.RUNS || !env.R2) return json({ error: 'NOT_HERE' }, 404);
  const rails = await railsOf(env, p.id);
  if (!rails.plan && !rails.house) return json({ error: 'MODEL_OFF' }, 503);
  const files = keep ? [] : filesOf(body);
  if (!files) return json({ error: 'FILE_REFUSED' }, 400);
  const kept = files.length ? await hold(env.R2, files) : [];
  const visual = keep ? undefined : await recentVisual(env.DB, p.id);
  const asked: MakeAsk = { ...(visual ? { visual } : {}), ...(original ? { original } : {}), brief, into, talk: talkOf(body, false) ?? '', name: p.name.split(/\s+/)[0] ?? '', likes: p.topics, ...(keep ? { keep } : {}), ...(kept.length ? { files: kept } : {}) };
  return begin(env, p.id, asked, kept, origin);
}

/** Opens the run for an ask and hands it to the queue: the run making it, or why not. */
async function begin(env: MakeEnv, person: string, asked: MakeAsk, kept: Held[], origin: string): Promise<Response> {
  const db = env.DB!;
  const { row, fresh } = await openRun(db, { person, kind: 'make', lock: 'make:' + person, asked, rules: await rulesOf(asked.keep ? MAKE : PLAYBOOK), release: env.RELEASE ?? null });
  // A second tap on the same ask is the run already making it; another ask waits until it ends.
  if (!fresh) await letGo(env.R2!, kept);
  if (!fresh) return (JSON.parse(row.asked) as MakeAsk).brief === asked.brief ? json(await viewOf(db, row, origin), 202) : json({ error: 'MAKING', run: row.id }, 409);
  if (!(await spendMake(db, person))) { await end(db, row.id, { state: 'failed', code: 'MAKE_LIMIT' }); await letGo(env.R2!, kept); return json({ error: 'MAKE_LIMIT' }, 429); }
  if (!(await send(env, row))) { await letGo(env.R2!, kept); return json({ error: 'QUEUE_DOWN' }, 503); }
  return json(await viewOf(db, row, origin), 202);
}
