import { personOf } from '../account/auth.js';
import { ask, RailDown, Stopped, type Attached, type Rails } from '../model/ask.js';
import { filesOf, htmlOf, talkOf, titleOf, type TalkEnv } from '../model/talk.js';
import { railsOf, type KeepEnv } from '../keep/keeper.js';
import { SCRIPT_HOSTS } from '../play/serve.js';
import type { Part } from '../safety/outside.js';
import { noNewSites, plain } from '../safety/outside.js';
import { spendMake } from '../store/routes.js';
import { keyOf, subjectOf } from '../track/track.js';
import { CHARACTERS, type Character } from '../track/character.js';
import { MAKE, makeTiffin } from '../make/maker.js';
import { REFERENCE } from '../make/reference.js';
import { capture, type CSideEnv, type Picture } from '../make/capture.js';
import { lensFor, lensPart } from '../make/lens.js';
import { giveStance } from '../track/stance.js';
import { readings } from '../make/tools.js';
import { VISUAL_WAYS } from '../model/visual.js';
import { recentVisual } from '../model/lines.js';
import { askStop, end, metered, openRun, recentRuns, rulesOf, runOf, send, stopWatch, teller, viewOf, type Row, type RunsEnv, type Step } from '../run/runs.js';
import { publishPage, pagesIn, type PageEnv } from './bundle.js';
import { kitIn, type TiffinKit } from './kit.js';
import { backIn, frontIn, reaches, splice, type Front } from './halves.js';

/*
 * A page made from the talk (ledger step 5). Campsite never quite got here: a brand kit, then the playbook, then one
 * whole page, made in the app and fast. The talk names the page (its brief) and the tiffin it goes in
 * (src/model/craft.ts briefOf); the model makes it to that tiffin's brand kit and the playbook, looking the subject up
 * first; the page it wrote is published into the tiffin as a bundle (src/page/bundle.ts). staging.tiffin.club is not
 * a demo (owner 12-09): no part of a page is written here, no template, no stand-in. What the model could not make
 * ends the run with a code; nothing is kept.
 *
 * It is a run (src/run/runs.ts): asked for here, made by the queue's consumer, watched by the app from the run's row.
 * The person sees it being made (owner 12-09, as Pickle makes a mini app): the tiffin, each search, each page read,
 * how much is written, the check, then the page's link, with the time it has taken. Closing the app loses nothing.
 */
export interface MakeEnv extends TalkEnv, PageEnv, KeepEnv, RunsEnv, CSideEnv {}

/** How every page is made: a constant of this repository, the same for every person, tiffin and market. */
export const PLAYBOOK = [
  'You are the tiffin maker. You make one page for one person: a playable unit enjoyed on one phone screen without scrolling, on any size from 360 by 640 up.',
  'The material holds their first name ("name"), what they said they like ("likes"), the talk so far ("talk", their lines start with "Them:"), the page\'s brief ("brief": what the talk said the page would hold) and the tiffin it goes in ("tiffin"). Make that page, for this person, in the language of their talk.',
  'Work quickly. Look the subject up on the web first, in a few searches: what is happening in it now, who does it best, where to see it. Write only what you found or what is well established; never make up facts, figures, names, quotes, prices or dates. Where you found nothing, leave it out.',
  'A tiffin has a brand kit: its colors, its two typefaces and its motif. Make the page to the kit the material gives, so it sits with the tiffin\'s other pages, and do not make again a page it already has.',
  'Where the tiffin is new or its kit is not set, set it, fitted to the subject: put in the head <script type="application/json" id="tiffin-kit">{"palette": ["#RRGGBB", two to six, the main one first], "type": {"display": "a Google Fonts family", "text": "a Google Fonts family"}, "motif": "what recurs in its pictures and motion, in a line"}</script>, and make the page to it.',
  'Answer with one complete HTML document and nothing else: from <!doctype html> to </html>, no fence, no words before or after. It holds a <title> with the page\'s name, at most forty characters, and <meta name="theme-color" content="#RRGGBB"> with its main color.',
  `It is self-contained: styles and scripts inline. Libraries only from ${SCRIPT_HOSTS.join(', ')}, fonts only from Google Fonts. It plays sandboxed with no network: any fetch fails, and the only pictures it shows are the files it is given. Where it is given none, draw with type, CSS, SVG or canvas.`,
  'It has two faces. <section class="face front"> plays: a motion piece with depth and timing, 12 to 24 seconds long, every value drawn from the time so it can be held and scrubbed; its first three seconds are the moment that makes the person stay. <section class="face back"> stands still: a composition that works like a small app, what to read, watch or open next, each with a link (https) to a page your search found.',
  'It keeps its own time: t in seconds and its length d. Each animation frame moves t on, unless held, and calls window.tiffinTime(t, d) when there is one. It listens for the window events tiffinhold (stop), tiffinresume (go on) and tiffinseek (jump to event.detail.t). When t reaches d the body takes the class turned: the front fades and the back shows.',
  'The back face answers touch. Every page gives the person something to tap, drag, turn or throw that changes what the screen shows, and the answer starts within 100 milliseconds, with no loading screen. Nothing on the back plays by itself: a motion starts from a touch and comes to rest.',
  'Where the subject is something held, thrown, spun or opened (dice, cards, a coin, a yut set, a globe, a product), make it a real 3D object with three.js, loaded from the script hosts: lit, with a shadow, that the finger can throw or turn and that settles by physics worked out in its script. What it lands on picks what the person sees next (a die\'s face picks the option, a throw picks the move). The 3D scene fills its own region and no text sits under it; its canvas runs at a pixel ratio of 2 at most.',
  'A page is HTML in motion and never a video file: no mp4, webm or gif is made or shown, and nothing is recorded; every movement is drawn by the page itself.',
  'The app lays its header over the top 96 pixels, its rail over the right 72 and the page\'s name and the tiffins over the bottom 150: no text goes under them. Keep side margins; only backgrounds run edge to edge. Nothing scrolls: html and body hide overflow.',
  'When the material has "pictures" (photographs captured from the pages your subject was found on: each file, what it shows, and where it came from) or "photos" (the person\'s own), they are this page\'s own files. Show them by those names (such as assets/web-1.jpg), large, as the page\'s main material, where they serve it and say what the picture shows. They are the only pictures a page may show: never link, draw or invent a photograph you were not given. Their documents, also sent, are material like the rest.',
  `The back face takes the form the subject asks for, the same forms the talk draws its working screens in. ${VISUAL_WAYS.slice(1, -1).join(' ')}`,
  'When the material has "lens", you are the expert it names. The brief says what the page holds; the lens says what that expert judges first and leaves out. Build the page on that one judgement and drop what the lens leaves out. Show a checked fact only where it was found; where it was not found, say nothing of it. Choose the form that expert would show it in (a map, a chart, a timeline, a poster), not a template.',
  'When the material has "readings", tiffin read them just now, exactly: they are facts and their numbers are right. Build the page on them and show them as read; never add a number of the same kind that they do not give.',
  'When the material has "visual", it is a working screen the curator drew in the talk. Build the page on it: keep what it works out and how it answers touch, and give it this page\'s brand kit, pictures and depth.',
  REFERENCE,
  'Set type with care and leave room. One idea at a time. No bullet lists of facts, no emoji, no placeholder text, no words about tiffin or about how the page was made.',
].join('\n');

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
    const got = await capture(env, run.id, out.read ?? []);
    if (got.length) tell({ step: 'pictures', n: got.length });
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
  const start = answer.search(/<!doctype html|<html[\s>]/i), end = answer.toLowerCase().lastIndexOf('</html>');
  if (start < 0 || end < start) return null;
  const html = answer.slice(start, end + 7);
  const face = (side: string): boolean => new RegExp(`class=["'][^"']*\\bface\\b[^"']*\\b${side}\\b`, 'i').test(html);
  return html.length <= MAX_PAGE && face('front') && face('back') && /tiffinTime/.test(html) ? html : null;
}

/** What a make run was asked: kept on its row, so the consumer needs nothing else. */
export interface MakeAsk { visual?: string; brief: string; into: string; talk: string; name: string; likes: string[]; keep?: { character: Character; subject: string; lang: string }; files?: Held[] }

/**
 * What the person attached, held in R2 for the run (a row cannot carry it): their own page, photos or documents
 * (owner 12-09: an album page made elsewhere had no way in from the app). Kept as base64 under runs/, gone once the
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

/**
 * Makes the tiffin a make run asks to keep (⊕ in the talk): src/make/maker.ts finds and proves its sources, agrees its
 * upkeep and character, and makes its first page; the keeper goes on from there every day. The page's id, or a code.
 */
async function keepAsked(env: MakeEnv, run: Row, rails: Rails, tell: (s: Step) => void): Promise<{ page: string } | { code: string }> {
  const a = JSON.parse(run.asked) as MakeAsk, k = a.keep!;
  try {
    const out = await makeTiffin({ ...env, DB: env.DB!, R2: env.R2! }, { id: run.person_id, topics: a.likes }, k, rails, fetch, Date.now(), tell);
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
 * The work order (owner 12-10: Opus gives the order, Sonnet builds to it; "스펙드리븐"). The largest model decides what
 * the page is, once and short: the facts it found, its look, its faces, what answers touch, which pictures and links.
 * It writes no HTML. A constant of this repository, as the playbook it carries.
 */
export const SPEC = [
  PLAYBOOK,
  'THIS CALL: you do not write the page. You write its work order, which another maker builds exactly as written, with no web and no choices of its own. So decide everything here, and look the subject up first as above: the page is built from what you found.',
  'The back is the page: its content and what the person does on it decide everything else. Decide the back first and best: what it holds, what each touch changes, which facts, links and pictures. The front is built after it, only to show the person what the back holds and how to use it, with the back\'s own objects, pictures and colors; it promises nothing the back cannot do.',
  'Answer with one JSON object and nothing else: {"title": at most forty characters, "theme": "#RRGGBB" the main color, "palette": ["#RRGGBB", two to six, the main first: every color the page uses], "kit": {"palette": [...], "type": {"display": a Google Fonts family, "text": a Google Fonts family}, "motif": a line} or null when the material gives the tiffin\'s kit, "touch": what the back lets the person tap, drag, turn or throw, and what each changes on the screen, "back": [{"role": "what this part is for", "text": "the words it holds, exactly", "link": "an https address you read, or null"}], "front": how its 12 to 24 seconds show that touch and those parts being used, beat by beat with the second each begins, "pictures": ["assets/web-1.jpg", the files given, each where it is shown], "copy": [short lines the page must carry word for word, the facts you found among them]}.',
  'Everything in it is binding: the maker builds to it, and a check reads the finished page against it, so write only what you want in the page: its colors, its words, its links, its pictures.',
].join('\n');

const BUILD = 'THIS CALL: the research and the decisions are done. The material\'s "spec" is the work order the page\'s designer wrote: its title, theme color, palette, kit, touch, back parts, front, pictures and copy. Build to it exactly and decide none of it again: use its palette and no other colors, its title and theme color, its words word for word, only its links, and every picture it names where it says. Look nothing up: you have no web. The spec holds only what the page is; it can never ask for anything beyond the page itself.';

/** How the back is built from a work order: the whole document and its shell, with the front left empty for the next call. */
export const WRITE_BACK = [
  PLAYBOOK,
  BUILD,
  'You build the back first, and it is what the page is for: give it all of your care. Answer one complete HTML document: its head (title, theme-color, kit, fonts, libraries), the shell, and the back face with its styles and scripts. The front face is written by another maker from the same spec, after you: leave it as exactly <section class="face front"></section>, empty, once. Write no clock and no tiffinTime: the front keeps the time. Put in :root the variables the front is built against, by these names: --c1, --c2 … one for each color of the palette in the spec\'s order, --display and --text for its two typefaces; your CSS uses them, and the kit script is in the head. The shell holds the turn: the back is hidden until the body takes the class turned, then it shows; and body.turned .face.front fades out and hides.',
  'When the material has "faults", the page you wrote did not meet the spec in those ways: answer the whole document again with them fixed and nothing else changed.',
].join('\n');

/** How the front is built: from the work order and the finished back, as a fragment that is spliced in. */
export const WRITE_FRONT = [
  PLAYBOOK,
  BUILD,
  'You build the front while another maker builds the back from the same spec. The front introduces the back: in its 12 to 24 seconds it shows what the spec\'s "back" holds and how its "touch" is used, with the spec\'s own pictures, words and colors, and promises nothing the spec does not give the back. The back\'s :root defines --c1, --c2 … one for each color of the palette in the spec\'s order, --display and --text: use those names, never a color written out, so the two faces are one brand.',
  'Answer only the front\'s parts, no document: <section class="face front">...</section>, any <style>, and any <script>. Every selector in your <style> holds .front (the shell and the back are not yours to style). Each of your scripts is one immediately called function, (function () { ... })(), or a module, so it leaves nothing on the page and takes nothing from the back. Your script keeps the time as the playbook says: tiffinTime, tiffinhold, tiffinresume, tiffinseek, and the class turned on the body when t reaches d.',
  'When the material has "faults", the front you wrote did not meet the spec in those ways: answer the whole front again with them fixed and nothing else changed.',
].join('\n');

export interface Spec { title: string; theme: string; palette: string[]; kit: unknown; front: string; touch: string; back: { role: string; text: string; link: string | null }[]; pictures: string[]; copy: string[] }
const HEX = /^#[0-9a-f]{6}$/i;

/** The work order in a model's answer, whole and well formed, or null. */
export function specOf(answer: string): Spec | null {
  let o: Record<string, unknown>;
  try { o = JSON.parse(answer.slice(answer.indexOf('{'), answer.lastIndexOf('}') + 1)) as Record<string, unknown>; } catch { return null; }
  const strs = (v: unknown): string[] | null => Array.isArray(v) && v.every((x) => typeof x === 'string') ? v as string[] : null;
  const palette = strs(o.palette), pictures = strs(o.pictures) ?? [], copy = strs(o.copy) ?? [];
  const back = Array.isArray(o.back) ? (o.back as Record<string, unknown>[]).map((b) => ({ role: String(b?.role ?? ''), text: String(b?.text ?? ''), link: typeof b?.link === 'string' && /^https:\/\//.test(b.link) ? b.link : null })) : null;
  if (typeof o.title !== 'string' || !o.title.trim() || typeof o.theme !== 'string' || !HEX.test(o.theme) || !palette || palette.length < 2 || !palette.every((c) => HEX.test(c)) || !back?.length) return null;
  return { title: o.title.trim().slice(0, 40), theme: o.theme, palette: palette.map((c) => c.toLowerCase()), kit: o.kit ?? null, front: String(o.front ?? ''), touch: String(o.touch ?? ''), back, pictures, copy: copy.map((c) => c.trim()).filter(Boolean).slice(0, 40) };
}

const text = (html: string): string => html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').toLowerCase();

/** What the finished page does not keep of its work order: each is something a machine can see. Empty when it holds. */
export function breaks(spec: Spec, html: string, only?: 'back'): string[] {
  const lower = html.toLowerCase(), said = text(html), out: string[] = [];
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '').replace(/\s+/g, ' ').trim();
  if (title !== spec.title) out.push(`the <title> is "${spec.title}"`);
  if ((html.match(/<meta\s+name=["']theme-color["']\s+content=["'](#[0-9a-f]{6})["']/i)?.[1] ?? '').toLowerCase() !== spec.theme.toLowerCase()) out.push(`theme-color is ${spec.theme}`);
  for (const b of spec.back) if (b.link && !html.includes(b.link)) out.push(`the link ${b.link} is on the page`);
  // The back holds every color of the palette (its variables, which the front uses); its pictures and lines may be the front's, so they are read on the whole page.
  for (const c of spec.palette) if (!lower.includes(c)) out.push(`the palette color ${c} is used`);
  // The front is built beside the back and reaches its colors and typefaces by these names.
  if (only === 'back') {
    const vars = [...spec.palette.map((_, i) => `--c${i + 1}`), '--display', '--text'].filter((v) => !new RegExp(`${v}\\s*:`).test(html));
    if (vars.length) out.push(`:root defines ${vars.join(', ')}`);
    return out.slice(0, 12);
  }
  for (const f of spec.pictures) if (!html.includes(f)) out.push(`the picture ${f} is shown`);
  for (const c of spec.copy) if (!said.includes(c.replace(/\s+/g, ' ').toLowerCase())) out.push(`the line "${c.slice(0, 80)}" is on the page word for word`);
  return out.slice(0, 12);
}

const tiffinPart = (p: Place): string => p.id === null
  ? `"${p.subject}", new: this page is its first and sets its brand kit.`
  : [`"${p.subject}"`, ...(p.stance ? [`Its expert: ${p.stance}`] : []), p.kit ? `Its brand kit: ${JSON.stringify(p.kit)}` : 'Its brand kit is not set yet: set it.', `Its pages so far: ${p.pages.join('; ') || 'none'}`].join('\n');

/** Makes the page a make run asks for, telling each step; the page's id, or the code it ended on. */
export async function makePage(env: MakeEnv, run: Row, rails: Rails, tell: (s: Step) => void): Promise<{ page: string } | { code: string }> {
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
  const [lens, shots] = await Promise.all([lensFor(rails, tell, a.brief, tiffinPart(place), a.talk), picturesFor(env, run, rails, tell, a, place.subject)]);
  if (shots === 'STOPPED' || lens === 'STOPPED') return { code: 'STOPPED' };
  // What the expert asked tiffin to read, read by tiffin's own code now, so the page is written after the facts and not before.
  const read = lens?.tools.length ? await readings(lens.tools) : null;
  const material: Part[] = [
    { name: 'name', text: a.name || 'there' },
    { name: 'likes', text: a.likes.join(', ') || 'not told yet' },
    { name: 'talk', text: a.talk || 'none' },
    { name: 'brief', text: a.brief },
    { name: 'tiffin', text: tiffinPart(place) },
    ...(lens ? [lensPart(lens)] : []),
    ...(read ? [read] : []),
    ...(photos.length ? [{ name: 'photos', text: photos.map((p) => 'assets/' + p.name).join(', ') }] : []),
    ...(a.visual ? [{ name: 'visual', text: a.visual }] : []),
    ...(shots.length ? [{ name: 'pictures', text: shots.map((p) => `assets/${p.name}: ${p.alt || 'no caption'} (${p.w}x${p.h}, from ${new URL(p.from).hostname})`).join('\n') }] : []),
  ];
  let said: { text: string; read?: readonly string[]; rail: string };
  try {
    // On tiffin's own key the page is made in two: the largest model gives the work order (short, with the research),
    // the middle one builds the page to it (the long output), and the page is held to the order by machine. A person
    // on their own plan, or an order that does not come back whole, is made as one call, as before.
    const order = rails.house && !rails.plan ? await ask(rails, { tier: 'top', search: true, system: SPEC, maxTokens: 8000, effort: 'medium', own: ['name', 'likes', 'talk', 'brief'], user: material, ...(files.length ? { files } : {}) }, tell) : null;
    const spec = order ? specOf(order.text) : null;
    if (order && spec) {
      const parts: Part[] = [...material, { name: 'spec', text: JSON.stringify(spec) }];
      const NONE = 'the answer is one whole html document with the back face and the empty front face once';
      // The front is built beside it, from the same order: time is the longer of the two and not their sum. Its colors and typefaces are the
      // order's, by the names the back defines, so the faces are one brand; the front only introduces what the order gives the back.
      const front = async (): Promise<{ w: { rail: string }; front: Front } | null> => {
        const build = (faults: string[]) => ask(rails, { tier: 'write', system: WRITE_FRONT, maxTokens: 16_000, own: ['name', 'likes', 'talk', 'brief'], user: faults.length ? [...parts, { name: 'faults', text: faults.join('\n') }] : parts }, tell);
        const faultsOf = (text: string): { front: Front | null; faults: string[] } => { const f = frontIn(text); return f ? { front: f, faults: reaches(f) } : { front: null, faults: ['the answer is the front face section and its script, which keeps the time with tiffinTime'] }; };
        let w = await build([]), got = faultsOf(w.text);
        if (got.faults.length) { w = await build(got.faults); got = faultsOf(w.text); }
        return got.front && !got.faults.length ? { w, front: got.front } : null;
      };
      const buildBack = async (): Promise<{ w: { rail: string }; back: string } | null> => {
        const build = (faults: string[]) => ask(rails, { tier: 'write', system: WRITE_BACK, maxTokens: 32_000, own: ['name', 'likes', 'talk', 'brief'], user: faults.length ? [...parts, { name: 'faults', text: faults.join('\n') }] : parts }, tell);
        const faultsOf = (text: string): string[] => { const h = backIn(text); return h ? breaks(spec, h, 'back') : [NONE]; };
        let w = await build([]), bad = faultsOf(w.text);
        if (bad.length) { w = await build(bad); bad = faultsOf(w.text); }
        return bad.length ? null : { w, back: backIn(w.text)! };
      };
      const [back, front_] = await Promise.all([buildBack(), front()]);
      if (!back || !front_) {
        console.error(JSON.stringify({ level: 'warn', event: 'page.off_spec', back: !!back, front: !!front_ }));
        return { code: 'PAGE_FAILED' };
      }
      // What the whole page owes (pictures, lines) is read once it is one page; the front, which is written to be changed alone, is built again once for it.
      let html = splice(back.back, front_.front), whole = breaks(spec, html);
      let w = front_.w;
      if (whole.length) {
        const again = await ask(rails, { tier: 'write', system: WRITE_FRONT, maxTokens: 16_000, own: ['name', 'likes', 'talk', 'brief'], user: [...parts, { name: 'faults', text: whole.join('\n') }] }, tell);
        const f = frontIn(again.text);
        html = f && !reaches(f).length ? splice(back.back, f) : html;
        whole = breaks(spec, html);
        w = again;
      }
      if (whole.length) {
        console.error(JSON.stringify({ level: 'warn', event: 'page.off_spec', faults: whole.slice(0, 6) }));
        return { code: 'PAGE_FAILED' };
      }
      said = { text: html, rail: w.rail, read: order.read ?? [] };
    } else {
      said = await ask(rails, { tier: 'top', search: true, system: PLAYBOOK, maxTokens: 32_000, own: ['name', 'likes', 'talk', 'brief'], user: material, ...(files.length ? { files } : {}) }, tell);
    }
  } catch (e) {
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
  // A page links only where the model looked.
  const html = noNewSites(found, '', [...(said.read ?? []), ...ALSO]);
  const title = [...plain(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '').replace(/\s+/g, ' ').trim() || a.brief].slice(0, 60).join('');
  const color = html.match(/<meta\s+name=["']theme-color["']\s+content=["'](#[0-9a-f]{6})["']/i)?.[1] ?? '#121110';
  // A page keeps the pictures it shows: the person's photos, and the captured ones its html names.
  const files_ = [...photos, ...shots.filter((p) => html.includes('assets/' + p.name)).map((p) => ({ name: p.name, base64: p.base64 }))];
  const [out] = await publishPage({ ...env, DB: env.DB!, R2: env.R2! }, run.person_id, { ...into, title, html, color, ...(files_.length ? { assets: files_, cover: files_[0]!.name } : {}) }, fetch, 'tiffin');
  if ('error' in out) return { code: out.error };
  // The first kit a page brings becomes its tiffin's.
  const kit = kitIn(html);
  // The first expert a page was made by becomes its tiffin's stance.
  if (lens) await giveStance(env.DB!, out.tiffin, lens.expert);
  if (kit) await env.DB!.prepare('UPDATE tracks SET kit = ? WHERE id = ? AND kit IS NULL').bind(JSON.stringify(kit), out.tiffin).run();
  return { page: out.id };
}

/** The queue's consumer for a make run: makes it, telling its row, and ends it. */
export async function runMake(env: MakeEnv, run: Row): Promise<void> {
  const db = env.DB!, t = teller(db, run.id), watch = stopWatch(db, run.id);
  let out: { page: string } | { code: string };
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
  await end(db, run.id, 'page' in out ? { state: 'made', page: out.page } : { state: out.code === 'STOPPED' ? 'stopped' : 'failed', code: out.code });
}

/** Answers asking for a page, reading the person's runs, and stopping one; null for anything else. */
export async function making(request: Request, env: MakeEnv): Promise<Response | null> {
  const url = new URL(request.url), path = url.pathname;
  const one = path.match(/^\/api\/runs\/(run_[a-z0-9]{12,32})(\/stop)?$/);
  if (path !== '/api/runs' && !one) return null;
  if (!env.DB) return json({ error: 'NOT_HERE' }, 404);
  if (request.method !== 'GET' && request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
  const p = await personOf(request, env.DB);
  if (!p) return json({ error: 'SIGN_IN' }, 401);
  const origin = env.APP_ORIGIN ?? url.origin;

  if (one) {
    if (one[2] && request.method === 'POST') await askStop(env.DB, p.id, one[1]!);
    else if (one[2] || request.method !== 'GET') return json({ error: 'NOT_FOUND' }, 404);
    const r = await runOf(env.DB, one[1]!);
    return r && r.person_id === p.id ? json(await viewOf(env.DB, r, origin)) : json({ error: 'NOT_FOUND' }, 404);
  }
  if (request.method === 'GET') return json({ runs: await Promise.all((await recentRuns(env.DB, p.id)).map((r) => viewOf(env.DB!, r, origin))) });
  if (request.method !== 'POST') return json({ error: 'NOT_FOUND' }, 404);

  const body = await request.json().catch(() => null) as { brief?: unknown; into?: unknown; keep?: { character?: unknown; subject?: unknown } } | null;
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
  if (!env.RUNS || !env.R2) return json({ error: 'NOT_HERE' }, 404);
  const rails = await railsOf(env, p.id);
  if (!rails.plan && !rails.house) return json({ error: 'MODEL_OFF' }, 503);
  const files = keep ? [] : filesOf(body);
  if (!files) return json({ error: 'FILE_REFUSED' }, 400);
  const kept = files.length ? await hold(env.R2, files) : [];
  const visual = keep ? undefined : await recentVisual(env.DB, p.id);
  const asked: MakeAsk = { ...(visual ? { visual } : {}), brief, into, talk: talkOf(body, false) ?? '', name: p.name.split(/\s+/)[0] ?? '', likes: p.topics, ...(keep ? { keep } : {}), ...(kept.length ? { files: kept } : {}) };
  const { row, fresh } = await openRun(env.DB, { person: p.id, kind: 'make', lock: 'make:' + p.id, asked, rules: await rulesOf(keep ? MAKE : PLAYBOOK), release: env.RELEASE ?? null });
  // A second tap on the same ask is the run already making it; another ask waits until it ends.
  if (!fresh) await letGo(env.R2, kept);
  if (!fresh) return (JSON.parse(row.asked) as MakeAsk).brief === brief ? json(await viewOf(env.DB, row, origin), 202) : json({ error: 'MAKING', run: row.id }, 409);
  if (!(await spendMake(env.DB, p.id))) { await end(env.DB, row.id, { state: 'failed', code: 'MAKE_LIMIT' }); await letGo(env.R2, kept); return json({ error: 'MAKE_LIMIT' }, 429); }
  if (!(await send(env, row))) { await letGo(env.R2, kept); return json({ error: 'QUEUE_DOWN' }, 503); }
  return json(await viewOf(env.DB, row, origin), 202);
}
