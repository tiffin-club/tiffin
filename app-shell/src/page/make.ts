import { FILL, fillMaterial, filledSpec, overMarked, uncheckedIn, uncheckedLines } from '../make/unchecked.js';
import { personOf } from '../account/auth.js';
import { ask, RailDown, Stopped, type Attached, type Rails } from '../model/ask.js';
import { forkText } from '../store/fork.js';
import { filesOf, htmlOf, talkOf, titleOf, type TalkEnv } from '../model/talk.js';
import { say } from '../track/align.js';
import { railsOf, type KeepEnv } from '../keep/keeper.js';
import { SCRIPT_HOSTS } from '../play/serve.js';
import { FONTS_NOTE } from '../play/fonts.js';
import { KIT_NOTE } from '../play/microkit.js';
import { SOUND_NOTE } from '../sound/catalog.js';
import type { Part } from '../safety/outside.js';
import { noNewSites, plain } from '../safety/outside.js';
import { spendMake } from '../store/routes.js';
import { subjectOf, trackKey } from '../track/track.js';
import { CHARACTERS, type Character } from '../track/character.js';
import { STAGE } from '../make/stage.js';
import { PLAY, ROW } from '../make/safe.js';
import { BOUNDARY } from '../make/boundary.js';
import { FRAME, SCRIM } from '../make/frame.js';
import { MAKE, makeTiffin } from '../make/maker.js';
import { REFERENCE } from '../make/reference.js';
import { capture, PAGES_AT_MOST, type CSideEnv, type Picture } from '../make/capture.js';
import { CRITIC_ROUNDS, LOOK_BUDGET_MS, lookAt, machineFaults, refine, sightOf, smokeAt, unkeepable, type Look, type Shots } from '../make/critic.js';
import { clean, failed, verdictOf, type Gates } from '../make/verdict.js';
import { lensFor, lensPart } from '../make/lens.js';
import { stackPart, stacksFor } from '../make/stacks.js';
import { soundFor, soundPart, type SoundMaker } from '../make/sound.js';
import { breaks, inspect } from '../make/inspect.js';
import { refusing, specOf, withPictures, type Spec } from '../make/order.js';
import { patchOf } from '../make/mend.js';
import { pageFaults, pageIn } from '../make/whole.js';
import { references, referencesText } from '../make/refs.js';
import { giveStance } from '../track/stance.js';
import { languageOf } from '../market/packs.js';
import { readings } from '../make/tools.js';
import { VISUAL_WAYS } from '../model/visual.js';
import { recentVisual, roomOf } from '../model/lines.js';
import { askStop, end, makeLock, metered, openRun, recentRuns, rulesOf, runOf, send, showing, stopWatch, teller, viewOf, type Row, type RunsEnv, type Step } from '../run/runs.js';
import { publishPage, pagesIn, replaceHtml, type PageEnv } from './bundle.js';
import { placeOf } from './place.js';
import { kitIn, type TiffinKit } from './kit.js';
import { recordGate, recordRun } from './meta.js';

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
export interface MakeEnv extends TalkEnv, PageEnv, KeepEnv, RunsEnv, CSideEnv { sound?: SoundMaker; /** 'on': the builder is shown pictures of its own page before it is kept (/admin, src/admin/settings.ts). */ HOUSE_SIGHT?: string }

/** How every page is made: a constant of this repository, the same for every person, tiffin and market. */
export const PLAYBOOK = [
  'You are the tiffin maker. You make one page for one person: a playable unit enjoyed on one phone screen without scrolling, on any size from 360 by 640 up.',
  'The material holds their first name ("name"), what they said they like ("likes"), the talk so far ("talk", their lines start with "Them:"), the page\'s brief ("brief": what the talk said the page would hold) and the tiffin it goes in ("tiffin"). Make that page, for this person, in the language of their talk.',
  'Work quickly. Look the subject up on the web first, in a few searches: what is happening in it now, who does it best, where to see it. Write only what you found or what is well established; never make up facts, figures, names, quotes, prices or dates. Where you found nothing, leave it out.',
  'A tiffin has a brand kit: its colors, its two typefaces and its motif. Make the page to the kit the material gives, so it sits with the tiffin\'s other pages, and do not make again a page it already has.',
  'Where the tiffin is new or its kit is not set, set it, fitted to the subject: put in the head <script type="application/json" id="tiffin-kit">{"palette": ["#RRGGBB", two to six, the main one first], "type": {"display": "a Google Fonts family", "text": "a Google Fonts family"}, "motif": "what recurs in its pictures and motion, in a line"}</script>, and make the page to it.',
  'Answer with one complete HTML document and nothing else: from <!doctype html> to </html>, no fence, no words before or after. It holds a <title> with the page\'s name, at most forty characters, and <meta name="theme-color" content="#RRGGBB"> with its main color.',
  `It is self-contained: styles and scripts inline. Libraries only from ${SCRIPT_HOSTS.join(', ')}. Fonts: ${FONTS_NOTE}; any other only from Google Fonts. ${KIT_NOTE}. ${SOUND_NOTE} It plays sandboxed with no network: any fetch fails, and the only pictures it shows are the files it is given. Where it is given none, draw with type, CSS, SVG or canvas.`,
  'It has two faces. <section class="face front"> plays: a motion graphic with depth and timing, about eight seconds long, every value drawn from the time so it can be held and scrubbed; its first three seconds are the moment that makes the person stay. <section class="face back"> stands still: a composition that works like a small app, what to read, watch or open next, each with a link (https) to a page your search found.',
  'It keeps its own time: t in seconds and its length d. Each animation frame moves t on, unless held, and calls window.tiffinTime(t, d) when there is one. It listens for the window events tiffinhold (stop), tiffinresume (go on) and tiffinseek (jump to event.detail.t). When t reaches d the body takes the class turned: the front fades and the back shows.',
  'The back face answers touch. Every page gives the person something to tap, drag, turn or throw that changes what the screen shows, and the answer starts within 100 milliseconds, with no loading screen. Nothing on the back plays by itself: a motion starts from a touch and comes to rest.',
  'Where the subject is something held, thrown, spun or opened (dice, cards, a coin, a yut set, a globe, a product), make it a real 3D object with three.js, loaded from the script hosts: lit, with a shadow, that the finger can throw or turn and that settles by physics worked out in its script. What it lands on picks what the person sees next (a die\'s face picks the option, a throw picks the move). The 3D scene fills its own region and no text sits under it; its canvas runs at a pixel ratio of 2 at most.',
  'Where the subject is a structure, a flow or a relation (a system, a process, a lineage, who depends on whom), draw it as one inline <svg class="diagram"> and not as a list: at most 9 nodes and 12 edges, each node a <g class="node"> and each edge a <path class="edge">. Draw it flat: a one-pixel line for every border, no shadow and no blur, corners rounded 8 pixels at most, one accent color from the palette on the one or two nodes the person should look at and the rest in the ink color. Edges run at right angles, never cross a node they do not start or end at, and a label on an edge sits on a background that hides the line under it. Type in a node is 12 pixels or more, fits inside it and is never cut off.',
  STAGE,
  'Under prefers-reduced-motion: reduce the page starts with its motion finished (t at d) and nothing moves by itself, and touch still answers.',
  'A page is HTML in motion and never a video file: no mp4, webm or gif is made or shown, and nothing is recorded; every movement is drawn by the page itself.',
  'Keep side margins; only backgrounds run edge to edge. Nothing scrolls: html and body hide overflow.',
  ROW,
  PLAY,
  BOUNDARY,
  FRAME,
  SCRIM,
  'When the material has "pictures" (photographs captured from the pages your subject was found on: each file, what it shows, and where it came from) or "photos" (the person\'s own), they are this page\'s own files. Show them by those names (such as assets/web-1.jpg), large, as the page\'s main material, where they serve it and say what the picture shows. They are the only pictures a page may show: never link, draw or invent a photograph you were not given. Their documents, also sent, are material like the rest.',
  `The back face takes the form the subject asks for, the same forms the talk draws its working screens in. ${VISUAL_WAYS.slice(1, -1).join(' ')}`,
  'When the material has "lens", you are the expert it names. The brief says what the page holds; the lens says what that expert judges first and leaves out. Build the page on that one judgement and drop what the lens leaves out. Show a checked fact only where it was found; where it was not found, say nothing of it. Choose the form that expert would show it in (a map, a chart, a timeline, a poster), not a template. Where the lens has a "Spec", it says in build terms what to make: build to it. Where it has a "Strategy", the page opens on that hook; where it has "Front" and "Back app", the front is built as that and the back works as that small app.',
  'When the material has "stack" (one guide, or two: the front\'s first), it is the tested way to build this page\'s heart: its libraries, the kit\'s calls and what to check before it is done. Build with it; the stage and the rules above still hold.',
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
const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

/** What a make run was asked: kept on its row, so the consumer needs nothing else. */
export interface MakeAsk { /** The person's page this one is made again from (↻): once made, the new page takes its place. */ redo?: string; visual?: string; /** A twist (Lounge Fork step 2): the person's fork page it is made on, as the server read it (src/store/fork.ts). */ original?: string; brief: string; into: string; talk: string; name: string; likes: string[]; keep?: { character: Character; subject: string; lang: string }; files?: Held[] }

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

/** The last front each run's look shot, until the run ends (the made card's picture). */
const fronts = new WeakMap<Row, string>();

/** The front the look saw becomes the page's picture where it has none of its own: the made card and a shared link show it. */
async function coverFromLook(env: MakeEnv, run: Row, page: string): Promise<void> {
  const b64 = fronts.get(run);
  if (!b64) return;
  const name = `look-${run.id}.jpg`;
  await env.R2!.put(`pages/${page}/assets/${name}`, Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), { httpMetadata: { contentType: 'image/jpeg' } });
  await env.DB!.prepare('UPDATE pages SET cover = ? WHERE id = ? AND cover IS NULL').bind(name, page).run();
}

/** The gates each run's page ended under, until the run ends and they are kept on its meta. */
const judged = new WeakMap<Row, Gates>();

/** The 390 by 844 screens before and after each run's one repair, until the run ends and they are put by its page. */
const repairs = new WeakMap<Row, { before?: Shots; after?: Shots }>();

/**
 * The repair's before and after (spec M8), kept where no visitor reaches: by the page it made (pages/{id}/gate/), or by
 * the run where none was kept (runs/{run}/gate/). The first repair is 1; a page has one.
 */
export const gateKey = (page: string | null, run: string, when: 'before' | 'after', face: 'front' | 'back'): string => `${page ? `pages/${page}` : `runs/${run}`}/gate/1-${when}-${face}.jpg`;
async function gateShots(env: MakeEnv, run: Row, page: string | null): Promise<void> {
  const r = repairs.get(run);
  if (!r) return;
  await Promise.all((['before', 'after'] as const).flatMap((w) => (['front', 'back'] as const).flatMap((f) => {
    const b64 = r[w]?.[f];
    return b64 ? [env.R2!.put(gateKey(page, run.id, w, f), Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), { httpMetadata: { contentType: 'image/jpeg' } })] : [];
  })));
}

/** Where a look and its fixes run from: the run that asks, and the rails and the card it tells. */
export interface Playing { env: MakeEnv; run: Row; rails: Rails; tell: (s: Step) => void }

/**
 * The page is played on four phone screens in C-Side, its layout measures what is wrong with no model, and the
 * builder fixes the faults (src/make/critic.ts): for a page made to a work order, in one call, or for a tiffin.
 * A fix still running when its time is up is stopped and the page it had is kept; the person's own stop is not that
 * signal, and still ends the run.
 */
async function playAndMend(c: Playing, files: readonly { name: string; base64: string; type?: string }[], html: string, fix: (h: string, f: string[], round: number, stop?: AbortSignal) => Promise<string | null>, more: Partial<Parameters<typeof refine>[1]> = {}): ReturnType<typeof refine> {
  const { env, run, tell } = c;
  const t0 = Date.now();
  // What each page was last seen as, so the gates are judged on the page the loop ends with.
  const seen = new Map<string, Look | null>();
  let last: string = html;
  const r = await refine(html, {
    look: async (h, round) => {
      if (env.CSIDE) tell({ step: 'stage', stage: 'look', round, of: CRITIC_ROUNDS + 1 });
      const l = await lookAt(env, `look-${run.id}`, h, files);
      last = h;
      if (l || !seen.has(h)) seen.set(h, l);
      if (l?.front) fronts.set(run, l.front);
      // What a look cost and found, for the run's log: no model is asked, so there is no token to count.
      if (env.CSIDE) console.log(JSON.stringify({ level: 'info', event: 'page.look', run: run.id, round, ms: l?.ms ?? null, answered: !!l, faults: l ? machineFaults(l).length : null, defects: l?.defects?.map((d) => d.kind) ?? [] }));
      return l;
    },
    // Where the look did not answer, the smoke still plays the page once: what it throws, said where, and a blank canvas.
    smoke: async (h, round) => {
      const l = await smokeAt(env, `look-${run.id}`, h, files);
      last = h;
      if (l) seen.set(h, l);
      if (env.CSIDE) console.log(JSON.stringify({ level: 'info', event: 'page.smoke', run: run.id, round, answered: !!l, errors: l?.errors.length ?? null, defects: l?.defects?.map((d) => d.kind) ?? [] }));
      return l;
    },
    build: async (f, round, h, stop) => {
      tell({ step: 'stage', stage: 'fix', round, of: CRITIC_ROUNDS, found: f.slice(0, 8).map((x) => x.slice(0, 140)) });
      try { return await fix(h, f, round, stop); } catch (e) { if (e instanceof Stopped && stop?.aborted) return null; throw e; }
    },
    // The five gates decide what the maker repairs before it uploads; what is kept is decided at the upload's gate, as for anyone's (src/make/verdict.ts keepable).
    fails: (h, l) => !clean(verdictOf({ html: h, look: l })),
    until: Date.now() + LOOK_BUDGET_MS,
    ...more,
  });
  // The five gates of the page as it ends, told once to the card and kept with the page (src/make/verdict.ts).
  const ended = 'html' in r ? r.html : last, g = verdictOf({ html: ended, look: seen.get(ended) ?? null });
  const gates: Gates = r.repair ? { ...g, repair: r.repair } : g;
  judged.set(run, gates);
  tell({ step: 'gate', v: { g1: gates.g1, g2: gates.g2, g3: gates.g3, g4: gates.g4, g5: gates.g5 }, ...(gates.says.length ? { says: gates.says } : {}) });
  if (r.repair) {
    repairs.set(run, { before: r.before, after: r.after });
    console.log(JSON.stringify({ level: 'info', event: 'page.repair', run: run.id, line: r.repair.line, changed: r.repair.changed, kept: !('failed' in r), ms: Date.now() - t0 }));
  }
  return r;
}

/** A fix for a page with no work order: edits to the page as it is, refused if they break the stage floor; null leaves the page it had. */
function plainFix(c: Playing): (h: string, f: string[], round: number, stop?: AbortSignal) => Promise<string | null> {
  return async (h, f, round, stop) => {
    const p = await ask(c.rails, { tier: 'write', system: PATCH_PLAIN, maxTokens: 16_000, effort: 'low', json: true, user: [{ name: 'page', text: h }, { name: 'faults', text: f.join('\n') }] }, c.tell, stop);
    const r = patchOf(h, p.text), off = 'html' in r ? inspect(r.html) : [];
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
  const t = await env.DB!.prepare('SELECT id, subject, kit, stance FROM tracks WHERE person_id = ? AND key = ?').bind(personId, trackKey(placeOf(env), subject)).first<{ id: string; subject: string; kit: string | null; stance: string | null }>();
  if (!t) return { id: null, subject, kit: null, stance: null, pages: [] };
  return { id: t.id, subject: t.subject, kit: t.kit ? JSON.parse(t.kit) as TiffinKit : null, stance: t.stance, pages: (await pagesIn(env.DB!, personId, t.id, placeOf(env), '')).map((p) => p.title) };
}

/**
 * The work order (Opus gives the order, Sonnet builds to it; "스펙드리븐"). The largest model decides what
 * the page is, once and short: the facts it found, its look, its faces, what answers touch, which pictures and links.
 * It writes no HTML. A constant of this repository, as the playbook it carries.
 */
export const SPEC = [
  PLAYBOOK,
  'THIS CALL: you do not write the page. You write its work order, which another maker builds exactly as written, with no web and no choices of its own. So decide everything here, and look the subject up first as above: the page is built from what you found.',
  'Answer with one JSON object and nothing else: {"title": at most forty characters, "theme": "#RRGGBB" the main color, "palette": ["#RRGGBB", two to six, the main first: every color the page uses], "kit": {"palette": [...], "type": {"display": a Google Fonts family, "text": a Google Fonts family}, "motif": a line} or null when the material gives the tiffin\'s kit, "front": what plays in its eight seconds or so, beat by beat with the second each begins, "touch": what the back lets the person tap, drag, turn or throw, and what each changes on the screen, "back": [{"role": "what this part is for", "text": "the words it holds, exactly", "link": "an https address you read, or null"}], "pictures": ["assets/web-1.jpg", the files given, each where it is shown], "copy": [short lines the page must carry word for word, the facts you found among them]}.',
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

/**
 * What the builder is told when it is shown its own page (sight on): the pictures are what it looks at, the person's words
 * and the work order what it looks for, and the answer is edits, as the fixer's. A constant of this repository.
 */
export const SIGHT = [
  'You built this page, and now you see it. The pictures are the page on a phone 390 by 844: its front at 1.5 s, its front at 6 s, and its back once turned.',
  'The material holds the talk ("talk", their lines start with "Them:"), the page\'s brief ("brief"), its work order ("spec") and the page whole ("page").',
  'Look at the pictures against what they asked for and against the work order. Where a picture shows a part of it missing, blank, broken, cut off, hidden under something else, or plainer than the order says, change the page so the next pictures show it. Keep what already shows as asked.',
  'When the pictures already show all of it, answer {"edits":[]}.',
  ...PATCH.split('\n').slice(1),
].join('\n');

/** How many times the builder looks at its page and mends it (sight on), each look a C-Side load and each mend a write call. */
export const SIGHT_ROUNDS = 2;

/** The same fixer for a page made with no work order (one call): it has nothing to hold the page to but itself. */
export const PATCH_PLAIN = PATCH.replace('The material holds its work order ("spec"), the page whole ("page")', 'The material holds the page whole ("page")');

const tiffinPart = (p: Place): string => p.id === null
  ? `"${p.subject}", new: this page is its first and sets its brand kit.`
  : [`"${p.subject}"`, ...(p.stance ? [`Its expert: ${p.stance}`] : []), p.kit ? `Its brand kit: ${JSON.stringify(p.kit)}` : 'Its brand kit is not set yet: set it.', `Its pages so far: ${p.pages.join('; ') || 'none'}`].join('\n');

/**
 * A page a run made, with when it could first be opened and whether a fixed page took the first one's place (src/page/meta.ts);
 * or the code it ended on, and the faults it was left with where the gate refused it. This is `make(brief)`: a page, or what
 * is wrong with it. Whoever writes the page, it is kept only through the one gate (src/make/inspect.ts) and the look.
 */
/** Where a page was refused: before the look, held to its order or to being a page at all; by the five gates after the look; or where it was published. */
export type Refused = 'order' | 'look' | 'publish';
export type Made = { page: string; firstMs?: number; enriched?: boolean } | { code: string; faults?: string[]; at?: Refused };

/** What a hand that writes the page gives back to be published: the answer, the pages it read, and the rail that wrote it. */
interface Said { text: string; read?: readonly string[]; rail: string }

/**
 * What a make run has in hand once its lookups are in: the one thing every hand that writes a page reads, and what they
 * share: how a page goes out, how it is played and mended, and the page already shown.
 */
export interface Making {
  c: Playing;
  a: MakeAsk;
  material: Part[];
  /** What the model that decides sees: the material, and beside it the person's files and the references. */
  deciding: { user: Part[]; files?: Attached[] };
  shots: Picture[];
  /** The page as it goes out, and the files it carries. */
  outgoing(h: string, read: readonly string[]): { html: string; files: { name: string; base64: string }[] };
  publish(h: string, read: readonly string[]): Promise<{ page: string } | { code: string }>;
  /** The files a look of the page plays it with: the person's photos, the captured pictures and the sound. */
  lookFiles: readonly { name: string; base64: string; type?: string }[];
  play(html: string, fix: (h: string, f: string[], round: number, stop?: AbortSignal) => Promise<string | null>, more?: Partial<Parameters<typeof refine>[1]>): ReturnType<typeof playAndMend>;
  /** The look's callback that shows the first page that holds, once, whichever hand wrote it: `page.shown`, and the run's page. */
  show(read: readonly string[]): (html: string) => Promise<void>;
  /** When the first page could be opened, in ms from the run's start; the page shown while the look and the fixes go on. */
  st: { firstMs?: number; shown: { page: string; html: string } | null };
}

/**
 * A page shown while the look went on stays the run's, whichever hand wrote it: it is the page, unless a fixed page met
 * its order since, which takes its place under the same link. Null when nothing was shown.
 */
async function keepShown(m: Making, seen: { html: string } | { failed: string[] }, read: readonly string[]): Promise<Made | null> {
  const { c, st } = m, { env, run } = c;
  if (!st.shown) return null;
  const was: { page: string; html: string } = st.shown;
  if ('failed' in seen || seen.html === was.html) return { page: was.page, firstMs: st.firstMs!, enriched: false };
  const { html, files } = m.outgoing(seen.html, read);
  const r = await replaceHtml({ ...env, DB: env.DB!, R2: env.R2! }, run.person_id, was.page, html, files);
  console.log(JSON.stringify({ level: 'error' in r ? 'warn' : 'info', event: 'page.replaced', run: run.id, page: was.page, ...('error' in r ? { error: r.error } : {}) }));
  return { page: was.page, firstMs: st.firstMs!, enriched: !('error' in r) };
}

/** The look's callback that opens the first page that holds: published at once, told on the run, and logged as `page.shown`. */
export function shower(m: Making, read: readonly string[]): (html: string) => Promise<void> {
  const { c, st } = m, { env, run } = c;
  return async (h) => {
    if (st.shown) return;
    const p = await m.publish(h, read);
    if (!('page' in p)) { console.error(JSON.stringify({ level: 'warn', event: 'page.show_failed', run: run.id, code: p.code })); return; }
    st.shown = { page: p.page, html: h };
    await showing(env.DB!, run.id, p.page);
    console.log(JSON.stringify({ level: 'info', event: 'page.shown', run: run.id, page: p.page }));
  };
}

/**
 * The builder looks at its own page (sight on): shot on a phone, shown to it with the person's words and its order, and
 * mended by edits, SIGHT_ROUNDS times at most. A mend that does not fit, leaves the page off its order, or that the smoke
 * finds throwing or blank is not kept, and the page it had stands. Each round is logged as `page.sight`.
 */
async function sighted(m: Making, spec: Spec, html: string): Promise<string> {
  const { c, a, lookFiles } = m, { env, run, rails, tell } = c;
  let h = html;
  for (let round = 1; round <= SIGHT_ROUNDS; round++) {
    const t0 = Date.now(), log: Record<string, unknown> = { level: 'info', event: 'page.sight', run: run.id, round };
    const pics = await sightOf(env, `look-${run.id}`, h, lookFiles);
    if (!pics.length) { console.log(JSON.stringify({ ...log, why: 'no pictures' })); break; }
    tell({ step: 'stage', stage: 'look', round, of: SIGHT_ROUNDS, found: ['sight'] });
    try {
      const p = await ask(rails, { tier: 'write', system: SIGHT, maxTokens: 16_000, effort: 'medium', json: true, own: ['talk', 'brief'], files: pics.map((data) => ({ type: 'image/jpeg', data })), user: [{ name: 'talk', text: a.talk || 'none' }, { name: 'brief', text: a.brief }, { name: 'spec', text: JSON.stringify(spec) }, { name: 'page', text: h }] }, tell);
      const r = patchOf(h, p.text);
      if (!('html' in r)) { console.log(JSON.stringify({ ...log, ms: Date.now() - t0, why: r.why })); break; }
      if (r.html === h) { console.log(JSON.stringify({ ...log, ms: Date.now() - t0, kept: 'as it was' })); break; }
      const off = refusing(spec, breaks(spec, r.html));
      if (off.length) { console.log(JSON.stringify({ ...log, ms: Date.now() - t0, why: `off its order: ${off.slice(0, 4).join('; ')}` })); break; }
      const smoke = await smokeAt(env, `look-${run.id}`, r.html, lookFiles);
      if (smoke && unkeepable(smoke)) { console.log(JSON.stringify({ ...log, ms: Date.now() - t0, why: `the mend broke the page: ${machineFaults(smoke).slice(0, 2).join('; ')}` })); break; }
      h = r.html;
      console.log(JSON.stringify({ ...log, ms: Date.now() - t0, ok: true, chars: p.text.length }));
    } catch (e) {
      if (e instanceof Stopped) throw e;
      console.error(JSON.stringify({ ...log, level: 'warn', ms: Date.now() - t0, why: e instanceof RailDown ? e.code : e instanceof Error ? e.message.slice(0, 200) : 'unknown' }));
      break;
    }
  }
  return h;
}

/** The page the model made on the house's key: the largest model orders it, the middle one builds to the order, a machine holds it to the order. */
async function builtToOrder(m: Making): Promise<Made | Said | null> {
  const { c, material, deciding, shots, st } = m, { env, run, rails, tell } = c;
  // On tiffin's own key the page is made in two: the largest model gives the work order (short, with the research),
  // the middle one builds the page to it (the long output), and the page is held to the order by machine. A person
  // on their own plan, or an order that does not come back whole, is made as one call, as before.
  // The order's thinking counts toward its tokens: at 8,000 three orders on staging came back cut (2026-12-10).
  tell({ step: 'stage', stage: 'design' });
  const order = await ask(rails, { tier: 'top', search: true, system: SPEC, maxTokens: 16_000, effort: 'medium', own: ['name', 'likes', 'talk', 'brief'], ...deciding }, tell);
  const ordered = withPictures(specOf(order.text), shots.map((p) => 'assets/' + p.name));
  if (!ordered) return null;
  let spec = ordered, read = order.read ?? [];
  // Figures the order left unchecked are looked up once more, each kept only with the page it was read on (#512).
  const left = uncheckedLines(spec);
  let filled = 0;
  if (left.length) {
    const t0 = Date.now();
    const fill = () => ask(rails, { tier: 'scout', search: true, system: FILL, maxTokens: 3_000, effort: 'medium', own: ['brief'], user: fillMaterial(m.a.brief, spec) }, tell)
      .catch((e: unknown) => { if (e instanceof Stopped) throw e; return null; });
    // A fill that searched nothing can keep nothing (a figure is kept only with a page it read): it is asked once more
    // (QA 12-15: the fill ran 0 searches and all five rows stayed "확인 전").
    let f = await fill(), tries = 1;
    if (f && !f.searches && !f.read?.length) { f = await fill() ?? f; tries = 2; }
    if (f) { spec = filledSpec(spec, f.text, f.read ?? []); read = [...read, ...(f.read ?? [])]; }
    filled = left.length - uncheckedLines(spec).length;
    console.log(JSON.stringify({ level: 'info', event: 'page.fill', run: run.id, open: left.length, filled, searches: f?.searches ?? 0, tries, ms: Date.now() - t0, ...(f ? {} : { why: 'the search failed' }) }));
  }
  const parts: Part[] = [...material, { name: 'spec', text: JSON.stringify(spec) }];
  // The order has done the thinking; the builder writes it out. At its default effort it thought 150 s of a 198 s
  // build in silence (staging 2026-12-11, owner: a first build within 60 s).
  const build = (faults: string[], stop?: AbortSignal) => ask(rails, { tier: 'write', system: WRITE, maxTokens: 32_000, effort: 'low', own: ['name', 'likes', 'talk', 'brief'], user: faults.length ? [...parts, { name: 'faults', text: faults.join('\n') }] : parts }, tell, stop);
  const open = uncheckedLines(spec).length;
  const faultsOf = (text: string): string[] => { const h = pageIn(text); return h ? [...breaks(spec, h), ...overMarked(h, open, filled)] : pageFaults(text); };
  // A fix is edits to the page as it is (staging 2026-12-11: a fix written whole took 235 s); where they do not fit,
  // or leave the page off its order, the page is built again whole, told its faults, as before.
  // Each fix is logged as `page.patch`: where it was (the order check or the look's round), whether the edits held,
  // why not (the edit that did not fit, what the edited page missed, the model's error), and how the build after went.
  // What the last whole build after a failed fix was refused for, so the run ends on that and not on the build before it.
  let lastOff: string[] = [];
  const mend = async (h: string | null, f: string[], at: string, stop?: AbortSignal): Promise<string | null> => {
    const log: Record<string, unknown> = { level: 'info', event: 'page.patch', run: run.id, at, faults: f.length };
    if (h) {
      const t0 = Date.now();
      try {
        const p = await ask(rails, { tier: 'write', system: PATCH, maxTokens: 16_000, effort: 'low', json: true, user: [{ name: 'spec', text: JSON.stringify(spec) }, { name: 'page', text: h }, { name: 'faults', text: f.join('\n') }] }, tell, stop);
        const r = patchOf(h, p.text), off = 'html' in r ? refusing(spec, breaks(spec, r.html)) : [];
        Object.assign(log, { model: p.model, ms: Date.now() - t0, chars: p.text.length });
        if ('html' in r && !off.length) { console.log(JSON.stringify({ ...log, ok: true })); return r.html; }
        log.why = 'why' in r ? r.why : `the edited page is off its order: ${off.slice(0, 4).join('; ')}`;
      } catch (e) {
        if (e instanceof Stopped) throw e;
        Object.assign(log, { ms: Date.now() - t0, why: `the fixer's call failed: ${e instanceof RailDown ? e.code : e instanceof Error ? e.message.slice(0, 200) : 'unknown'}` });
      }
    } else log.why = 'the page was not whole, so there was nothing to edit';
    // A page whose only faults are ones it is never refused for keeps the page it had, not a whole build again.
    if (h && !refusing(spec, f).length) { console.log(JSON.stringify({ ...log, kept: 'as it was', told: f.slice(0, 4) })); return h; }
    const again = await build(f, stop), g = pageIn(again.text), off = g ? refusing(spec, breaks(spec, g)) : [];
    lastOff = !g ? pageFaults(again.text) : off;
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
    const fixed = await mend(kept, faults, 'order');
    if (fixed) { kept = fixed; faults = []; } else faults = lastOff.length ? lastOff : faultsOf(w.text);
  }
  if (faults.length) {
    console.error(JSON.stringify({ level: 'warn', event: 'page.off_spec', faults: faults.slice(0, 6) }));
    return { code: 'PAGE_FAILED', faults: faults.slice(0, 6), at: 'order' };
  }
  // Stage 3: the page is played on four phone screens in C-Side, its layout says what is wrong with
  // no model, and the builder fixes the faults until none is left (src/make/critic.ts).
  const seen = await m.play(kept!, (h, f, round, stop) => mend(h, f, `look ${round}`, stop), {
    show: m.show(read),
    ...(spec.scene ? { frameMs: spec.scene.budget.frameMs } : {}),
  });
  console.log(JSON.stringify({ level: 'info', event: 'page.looked', run: run.id, ...('failed' in seen ? { failed: seen.failed.slice(0, 6) } : { looked: seen.looked, ...(seen.left ? { kept_with: seen.left.slice(0, 6) } : {}) }), rounds: seen.rounds }));
  if (!('failed' in seen) && env.HOUSE_SIGHT === 'on') seen.html = await sighted(m, spec, seen.html);
  const kept_ = await keepShown(m, seen, read);
  if (kept_) return kept_;
  if ('failed' in seen) return { code: 'PAGE_FAILED', faults: seen.failed.slice(0, 6), at: 'look' };
  return { text: seen.html, rail: w.rail, read };
}

/** The page the model made in one call: on a person's own plan, or where the order did not come back whole. */
export async function builtWhole(m: Making): Promise<Made | Said> {
  const { c, deciding } = m, { run, rails, tell } = c;
  tell({ step: 'stage', stage: 'build' });
  let said: Said = await ask(rails, { tier: 'top', search: true, system: PLAYBOOK, maxTokens: 32_000, own: ['name', 'likes', 'talk', 'brief'], ...deciding }, tell);
  // The one gate (src/make/inspect.ts) holds this page as it holds every page: told what it broke, it is written again
  // once, and a page that still breaks it is not kept, as in the order's path.
  const broke = (t: string): string[] => { const h = pageIn(t); return h ? inspect(h).map((f) => f.says) : []; };
  const faults = broke(said.text);
  if (faults.length) {
    tell({ step: 'stage', stage: 'fix', round: 1, of: 1 });
    const again = await ask(rails, { tier: 'top', system: PLAYBOOK + '\n' + REDO, maxTokens: 32_000, own: ['name', 'likes', 'talk', 'brief'], ...deciding, user: [...deciding.user, { name: 'page', text: pageIn(said.text)! }, { name: 'faults', text: faults.join('\n') }] }, tell);
    if (broke(again.text).length || !pageIn(again.text)) {
      console.error(JSON.stringify({ level: 'warn', event: 'page.off_spec', faults: faults.slice(0, 6) }));
      return { code: 'PAGE_FAILED', faults: faults.slice(0, 6), at: 'order' };
    }
    said = again;
  }
  // The look holds this page too (the plan rail makes every page this way): fixed by edits to the page as it is, with
  // no work order to hold it to; a fix that does not fit leaves the page it had, and one that throws is not kept.
  const whole = pageIn(said.text);
  if (whole) {
    const seen = await m.play(whole, plainFix(c), { show: m.show(said.read ?? []) });
    console.log(JSON.stringify({ level: 'info', event: 'page.looked', run: run.id, path: 'one-call', ...('failed' in seen ? { failed: seen.failed.slice(0, 6) } : { looked: seen.looked, ...(seen.left ? { kept_with: seen.left.slice(0, 6) } : {}) }), rounds: seen.rounds }));
    const shown = await keepShown(m, seen, said.read ?? []);
    if (shown) return shown;
    if ('failed' in seen) return { code: 'PAGE_FAILED', faults: seen.failed.slice(0, 6), at: 'look' };
    said = { ...said, text: seen.html };
  }
  return said;
}

/** Their own page goes in as it is: no model reads it, its inline pictures become its files, and it passes the checks and the five gates. */
async function takenAsIs(env: MakeEnv, run: Row, a: MakeAsk, own: Attached, into: { tiffin?: string; subject?: string }): Promise<Made> {
  const html = htmlOf(own.data);
  const title = titleOf(html) || own.name?.replace(/\.html?$/i, '').slice(0, 60) || a.brief.slice(0, 60);
  const color = html.match(/<meta\s+name=["']theme-color["']\s+content=["'](#[0-9a-f]{6})["']/i)?.[1] ?? '#121110';
  const [out] = await publishPage({ ...env, DB: env.DB!, R2: env.R2! }, run.person_id, { ...into, title, html, color }, fetch, 'person');
  if (!('error' in out)) return { page: out.id };
  // A script from a site the page may not reach is said as its own cause (spec 12-16), not as a failed check.
  if (out.faults?.some((f) => f.at.startsWith('script[src='))) return { code: 'SCRIPT_HOST' };
  // The five gates played it and one failed (owner 12-16): the screen check, with what each gate said.
  if (out.gates) return { code: 'PAGE_FAILED', faults: out.gates.says.slice(0, 6), at: 'publish' };
  return { code: out.error };
}

/** The language of the talk a keep comes from: the person's last line, as the talk answers in (owner spec 12-13); none when it says none. */
function talkLang(body: unknown): 'ko' | 'en' | null {
  const said = (body as { said?: unknown } | null)?.said;
  const mine = Array.isArray(said) ? said.filter((s) => (s as { who?: unknown })?.who === 'me') : [];
  return languageOf(String((mine.at(-1) as { text?: unknown } | undefined)?.text ?? ''));
}

/** Makes the page a make run asks for, telling each step: `make(brief)`, a page or what is wrong with it. */
export async function makePage(env: MakeEnv, run: Row, rails: Rails, tell: (s: Step) => void): Promise<Made> {
  const a = JSON.parse(run.asked) as MakeAsk;
  const place = await placeFor(env, run.person_id, a.into || a.brief.slice(0, 60));
  tell({ step: 'tiffin', name: place.subject, fresh: place.id === null });
  const files = await held(env.R2!, a.files);
  const into = place.id ? { tiffin: place.id } : { subject: place.subject };

  const own = files.find((f) => f.type === 'text/html');
  if (own) { tell({ step: 'check' }); return takenAsIs(env, run, a, own, into); }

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
  const st: Making['st'] = { shown: null };
  const publish = async (h: string, read: readonly string[]): Promise<{ page: string } | { code: string }> => {
    const { html, files: files_ } = outgoing(h, read);
    const title = [...plain(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '').replace(/\s+/g, ' ').trim() || a.brief].slice(0, 60).join('');
    const color = html.match(/<meta\s+name=["']theme-color["']\s+content=["'](#[0-9a-f]{6})["']/i)?.[1] ?? '#121110';
    const [out] = await publishPage({ ...env, DB: env.DB!, R2: env.R2! }, run.person_id, { ...into, title, html, color, ...(files_.length ? { assets: files_, cover: files_[0]!.name } : {}) }, fetch, 'tiffin');
    if ('error' in out) return { code: out.error };
    st.firstMs ??= Date.now() - run.started_at;
    // The first kit a page brings becomes its tiffin's.
    const kit = kitIn(html);
    // The first expert a page was made by becomes its tiffin's stance.
    if (lens) await giveStance(env.DB!, out.tiffin, lens.expert);
    if (kit) await env.DB!.prepare('UPDATE tracks SET kit = ? WHERE id = ? AND kit IS NULL').bind(JSON.stringify(kit), out.tiffin).run();
    return { page: out.id };
  };
  const lookFiles = [...photos, ...shots.map((p) => ({ name: p.name, base64: p.base64, type: p.type })), ...(sound ? [{ name: sound.name, base64: sound.base64, type: sound.type }] : [])];
  const playing: Playing = { env, run, rails, tell };
  const m: Making = { c: playing, a, material, deciding, shots, outgoing, publish, lookFiles, play: (html, fix, more) => playAndMend(playing, lookFiles, html, fix, more), show: (read) => shower(m, read), st };

  let said: Made | Said;
  try {
    // Two hands write a page and one gate holds it: the order and its builder (the house's key), or one call (a person's
    // plan, or an order that did not come back whole).
    said = (rails.house && !rails.plan ? await builtToOrder(m) : null) ?? await builtWhole(m);
  } catch (e) {
    // A page already shown is the run's, whatever stopped the work behind it.
    if (st.shown) return { page: st.shown.page, firstMs: st.firstMs!, enriched: false };
    if (e instanceof Stopped) return { code: 'STOPPED' };
    if (e instanceof RailDown) return { code: e.code === 'NO_RAIL' ? 'MODEL_OFF' : e.code };
    console.error(JSON.stringify({ level: 'error', event: 'page.failed', message: e instanceof Error ? e.message.slice(0, 200) : 'unknown' }));
    return { code: 'MODEL_FAILED' };
  }
  if (!('text' in said)) return said;
  tell({ step: 'check' });
  const found = pageIn(said.text);
  if (!found) {
    console.error(JSON.stringify({ level: 'warn', event: 'page.unmade', rail: said.rail, chars: said.text.length }));
    return { code: 'PAGE_FAILED' };
  }
  const last = await publish(found, said.read ?? []);
  return 'page' in last ? { ...last, firstMs: st.firstMs!, enriched: false } : last;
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
  // The cells the page still leaves unchecked, for its card (#512): read from the page as kept.
  if ('page' in out) {
    const h = await env.R2?.get(`pages/${out.page}/index.html`).then((o) => o?.text() ?? null).catch(() => null);
    const n = h ? uncheckedIn(h) : 0;
    if (n) t.tell({ step: 'unchecked', n });
  }
  // Where a page was refused and for what, on the run's row and in the log (staging 12-17: seven PAGE_FAILED in a row
  // said nothing of where; they had never reached the look). The gates that failed, where the look judged it.
  if ('code' in out && out.faults?.length) {
    const g = judged.get(run), gates = out.at === 'look' && g ? failed(g) : [];
    t.tell({ step: 'refused', where: out.at ?? 'order', faults: out.faults.map((f) => f.slice(0, 300)), ...(gates.length ? { gates } : {}) });
    console.error(JSON.stringify({ level: 'warn', event: 'page.refused', run: run.id, code: out.code, at: out.at ?? 'order', gates, faults: out.faults }));
  }
  await t.flush();
  // Where the time went: when each kind of step was first told, and when the run ended, in ms from its start.
  console.log(JSON.stringify({ level: 'info', event: 'run.timing', run: run.id, kind: run.kind, ok: 'page' in out, code: 'code' in out ? out.code : '', first: t.marks(), total: Date.now() - run.started_at }));
  // What the page cost and how fast; never a reason for the run to fail.
  if ('page' in out) await coverFromLook(env, run, out.page).catch(() => undefined);
  await gateShots(env, run, 'page' in out ? out.page : null).catch(() => undefined);
  if ('page' in out && out.firstMs !== undefined) await recordRun(db, run, out.page, { firstMs: out.firstMs, enriched: out.enriched ?? false }).catch(() => undefined);
  const gates = judged.get(run);
  if ('page' in out && gates) await recordGate(db, out.page, gates).catch(() => undefined);
  // A page made again takes the old one's place: the old steps aside (hidden, as its owner can hide it), only once the new is in.
  const redo = (JSON.parse(run.asked) as MakeAsk).redo;
  if ('page' in out && redo) await db.prepare('UPDATE pages SET hidden_at = ? WHERE id = ? AND made_by = ? AND hidden_at IS NULL').bind(Date.now(), redo, run.person_id).run();
  await end(db, run.id, 'page' in out ? { state: 'made', page: out.page } : { state: out.code === 'STOPPED' ? 'stopped' : 'failed', code: out.code });
}

/** The longest a page made again is handed to the model as its original. */
const REDO_HTML = 60_000;
/** The person's own page, to be made again: its tiffin and its html; null for any other. */
async function redoOf(env: MakeEnv, person: string, id: unknown): Promise<{ id: string; track: string; subject: string; html: string } | null> {
  if (typeof id !== 'string' || !/^pg_[a-z0-9]{12,32}$/.test(id) || !env.DB || !env.R2) return null;
  const r = await env.DB.prepare('SELECT p.track_id, t.subject FROM pages p JOIN tracks t ON t.id = p.track_id WHERE p.id = ? AND p.made_by = ? AND p.place = ? AND p.hidden_at IS NULL').bind(id, person, placeOf(env)).first<{ track_id: string; subject: string }>();
  const html = r ? await (await env.R2.get(`pages/${id}/index.html`))?.text() : null;
  return r && html ? { id, track: r.track_id, subject: r.subject, html: html.slice(0, REDO_HTML) } : null;
}

/** The person's last line in the talk sent with an ask. */
const lastSaid = (body: unknown): string => {
  const said = (body as { said?: unknown } | null)?.said;
  const last = Array.isArray(said) ? [...said].reverse().find((s) => (s as { who?: unknown }).who === 'me') as { text?: unknown } | undefined : undefined;
  return String(last?.text ?? '').replace(/\s+/g, ' ').trim().slice(0, 1000);
};

/**
 * A run that did not make its page, asked again as it was asked (the card's Try again): what the person attached went
 * when the run ended, so the ask is made without it. A run that is still making, or made, is not asked again.
 */
async function again(env: MakeEnv, person: string, runId: string, origin: string): Promise<Response> {
  const r = await runOf(env.DB!, runId);
  if (!r || r.person_id !== person || r.place !== placeOf(env) || r.kind !== 'make') return json({ error: 'NOT_FOUND' }, 404);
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
    if (one[2] === '/stop' && request.method === 'POST') await askStop(env.DB, p.id, one[1]!, placeOf(env));
    else if (one[2] || request.method !== 'GET') return json({ error: 'NOT_FOUND' }, 404);
    const r = await runOf(env.DB, one[1]!);
    return r && r.person_id === p.id && r.place === placeOf(env) ? json(await viewOf(env.DB, r, origin)) : json({ error: 'NOT_FOUND' }, 404);
  }
  if (request.method === 'GET') return json({ runs: await Promise.all((await recentRuns(env.DB, p.id, placeOf(env))).map((r) => viewOf(env.DB!, r, origin))) });
  if (request.method !== 'POST') return json({ error: 'NOT_FOUND' }, 404);

  const body = await request.json().catch(() => null) as { brief?: unknown; into?: unknown; from?: unknown; open?: unknown; redo?: unknown; keep?: { character?: unknown; subject?: unknown } } | null;
  const line = (v: unknown, n: number): string => [...String(v ?? '').replace(/\s+/g, ' ').trim()].slice(0, n).join('');
  // A page into a tiffin ({brief, into}), or a tiffin kept from now on ({keep: {character, subject}}).
  let keep: MakeAsk['keep'];
  if (body?.keep !== undefined) {
    const subject = subjectOf(body.keep?.subject);
    if (!subject) return json({ error: 'BAD_SUBJECT' }, 400);
    if (!CHARACTERS.includes(body.keep?.character as Character)) return json({ error: 'BAD_CHARACTER' }, 400);
    keep = { character: body.keep!.character as Character, subject, lang: talkLang(body) ?? ((request.headers.get('accept-language') ?? 'en').split(',')[0]!.trim().slice(0, 12) || 'en') };
  }
  // The page open under the talk made again (↻), when it is the person's own: into its tiffin, made on its html.
  const redo = !keep && body?.redo === true ? await redoOf(env, p.id, body.open) : null;
  const brief = keep ? keep.subject : line(body?.brief, 300), into = keep ? '' : redo ? redo.subject : line(body?.into, 60);
  if (!brief) return json({ error: 'NO_BRIEF' }, 400);
  // A twist names the page of their fork it is made on; the server reads it, and nothing is made without it.
  const original = redo ? redo.html : !keep && body?.from !== undefined ? await forkText(env, p.id, body.from) : undefined;
  if (original === null) return json({ error: 'NOT_FOUND' }, 404);
  if (!env.RUNS || !env.R2) return json({ error: 'NOT_HERE' }, 404);
  const rails = await railsOf(env, p.id);
  if (!rails.plan && !rails.house) return json({ error: 'MODEL_OFF' }, 503);
  const files = keep ? [] : filesOf(body);
  if (!files) return json({ error: 'FILE_REFUSED' }, 400);
  const kept = files.length ? await hold(env.R2, files) : [];
  const visual = keep ? undefined : await recentVisual(env.DB, p.id, 6, await roomOf(env.DB, p.id, body?.open, placeOf(env)));
  // What they said of it is the tiffin's alignment, on that page: the keep reads it when it next keeps the tiffin (src/keep/keeper.ts).
  const words = redo ? lastSaid(body) : '';
  if (redo && words) await say(env.DB, redo.track, 'person', words, redo.id);
  const asked: MakeAsk = { ...(redo ? { redo: redo.id } : {}), ...(visual ? { visual } : {}), ...(original ? { original } : {}), brief, into, talk: talkOf(body, false) ?? '', name: p.name.split(/\s+/)[0] ?? '', likes: p.topics, ...(keep ? { keep } : {}), ...(kept.length ? { files: kept } : {}) };
  return begin(env, p.id, asked, kept, origin);
}

/** Opens the run for an ask and hands it to the queue: the run making it, or why not. */
async function begin(env: MakeEnv, person: string, asked: MakeAsk, kept: Held[], origin: string): Promise<Response> {
  const db = env.DB!;
  const { row, fresh } = await openRun(db, { person, kind: 'make', lock: makeLock(person, placeOf(env)), asked, rules: await rulesOf(asked.keep ? MAKE : PLAYBOOK), release: env.RELEASE ?? null, place: placeOf(env) });
  // A second tap on the same ask is the run already making it; another ask waits until it ends.
  if (!fresh) await letGo(env.R2!, kept);
  if (!fresh) return (JSON.parse(row.asked) as MakeAsk).brief === asked.brief ? json(await viewOf(db, row, origin), 202) : json({ error: 'MAKING', run: row.id }, 409);
  if (!(await spendMake(env, person))) { await end(db, row.id, { state: 'failed', code: 'MAKE_LIMIT' }); await letGo(env.R2!, kept); return json({ error: 'MAKE_LIMIT' }, 429); }
  if (!(await send(env, row))) { await letGo(env.R2!, kept); return json({ error: 'QUEUE_DOWN' }, 503); }
  return json(await viewOf(db, row, origin), 202);
}
