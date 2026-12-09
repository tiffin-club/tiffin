import { personOf, type Person } from '../account/auth.js';
import { ask, RailDown, type Heard } from '../model/ask.js';
import { planRailOf } from '../model/chatgpt.js';
import { houseRail } from '../model/rails/house.js';
import { talkOf, type TalkEnv } from '../model/talk.js';
import { withBridge } from '../play/bridge.js';
import { marked, picturesOf, playHeaders, SCRIPT_HOSTS } from '../play/serve.js';
import type { Part } from '../safety/outside.js';
import { noNewSites, plain } from '../safety/outside.js';
import { money, pictureSites, site } from '../store/pages.js';
import { spendMake } from '../store/routes.js';
import { kitIn } from './kit.js';
import { keep, pageHtml, placeFor, type Place, type ShelfEnv } from './shelf.js';

/*
 * A page made from the talk (ledger step 5). Campsite never quite got here: a brand kit, then the playbook, then one
 * whole page, made in the app and fast. The talk names the page (its brief) and the tiffin it goes in
 * (src/model/craft.ts briefOf); the model makes it to that tiffin's brand kit and the playbook, looking the subject up
 * first; the page it wrote is what is kept and played. staging.tiffin.club is not a demo (owner 12-09): no part of a
 * page is written here, no template, no stand-in. What the model could not make comes back as a code; nothing is kept.
 *
 * The person watches it being made (owner 12-09, as Pickle makes a mini app): the answer is a line per step, the
 * tiffin, each search, each page read, how much is written, the check, then the outcome with the page's link. The app
 * draws them as one card with the time it has taken. The making lasts while the app holds the answer open.
 */
export interface PageEnv extends TalkEnv, ShelfEnv {}

/** How every page is made: a constant of this repository, the same for every person, tiffin and market. */
export const PLAYBOOK = [
  'You are the tiffin maker. You make one page for one person: a playable unit enjoyed on one phone screen without scrolling, on any size from 360 by 640 up.',
  'The material holds their first name ("name"), what they said they like ("likes"), the talk so far ("talk", their lines start with "Them:"), the page\'s brief ("brief": what the talk said the page would hold) and the tiffin it goes in ("tiffin"). Make that page, for this person, in the language of their talk.',
  'Work quickly. Look the subject up on the web first, in a few searches: what is happening in it now, who does it best, where to see it. Write only what you found or what is well established; never make up facts, figures, names, quotes, prices or dates. Where you found nothing, leave it out.',
  'A tiffin has a brand kit: its colors, its two typefaces and its motif. Make the page to the kit the material gives, so it sits with the tiffin\'s other pages, and do not make again a page it already has.',
  'Where the tiffin is new or its kit is not set, set it, fitted to the subject: put in the head <script type="application/json" id="tiffin-kit">{"palette": ["#RRGGBB", two to six, the main one first], "type": {"display": "a Google Fonts family", "text": "a Google Fonts family"}, "motif": "what recurs in its pictures and motion, in a line"}</script>, and make the page to it.',
  'Where the tiffin is a store\'s, its kit is the store\'s own: its name, its color and its photographs. Show its photographs, only at the addresses the material lists, and link to its product pages listed there.',
  'Answer with one complete HTML document and nothing else: from <!doctype html> to </html>, no fence, no words before or after. It holds a <title> with the page\'s name, at most forty characters, and <meta name="theme-color" content="#RRGGBB"> with its main color.',
  'It is self-contained: styles and scripts inline. Libraries only from cdnjs.cloudflare.com, cdn.jsdelivr.net, unpkg.com or esm.sh, fonts only from Google Fonts. It plays sandboxed with no network: any fetch fails, and no picture from the web shows but the store photographs the material lists and a YouTube video\'s thumbnail (https://i.ytimg.com/vi/ID/hqdefault.jpg) for a video your search found. Draw everything else with type, CSS, SVG or canvas.',
  'It has two faces. <section class="face front"> plays: a motion piece with depth and timing, 12 to 24 seconds long, every value drawn from the time so it can be held and scrubbed; its first three seconds are the moment that makes the person stay. <section class="face back"> stands still: a composition that works like a small app, what to read, watch or open next, each with a link (https) to a page your search found or the store lists.',
  'It keeps its own time: t in seconds and its length d. Each animation frame moves t on, unless held, and calls window.tiffinTime(t, d) when there is one. It listens for the window events tiffinhold (stop), tiffinresume (go on) and tiffinseek (jump to event.detail.t). When t reaches d the body takes the class turned: the front fades and the back shows.',
  'The app lays its header over the top 96 pixels, its rail over the right 72 and the page\'s name over the bottom 120: no text goes under them. Keep side margins; only backgrounds run edge to edge. Nothing scrolls: html and body hide overflow.',
  'Set type with care and leave room. One idea at a time. No bullet lists of facts, no emoji, no placeholder text, no words about tiffin or about how the page was made.',
].join('\n');

/** Sites any page may name besides those it read: libraries, fonts, clips' thumbnails, and SVG's own namespace. */
const ALSO = [...SCRIPT_HOSTS, 'fonts.googleapis.com', 'fonts.gstatic.com', 'i.ytimg.com', 'www.w3.org'].map((h) => 'https://' + h);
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

/** The tiffin as the maker reads it: its name, its kit, what it holds already, and for a store what it may show. */
function tiffinPart(place: Place): string {
  if (place.kind === 'new') return `"${place.name || 'named after this page'}", new: this page is its first and sets its brand kit.`;
  if (place.kind === 'talk') return [`"${place.name}"`, place.kit ? `Its brand kit: ${JSON.stringify(place.kit)}` : 'Its brand kit is not set yet: set it.', `Its pages so far: ${place.pages.join('; ') || 'none'}`].join('\n');
  const s = place.store;
  return [
    `"${place.name}", the own tiffin of the store ${site(s)}.`,
    `Its brand kit: name ${s.mark}${s.kit.color ? `, color ${s.kit.color}` : ''}${s.kit.logo ? `, logo ${s.kit.logo}` : ''}.`,
    ...(s.kit.banners.length ? [`Its banners: ${s.kit.banners.slice(0, 4).join(' ')}`] : []),
    'Its products (name, price, page, photographs):',
    ...s.items.slice(0, 16).map((i) => `- ${plain(i.name).slice(0, 80)}; ${money(i.price, i.currency)}; ${i.url}; ${[...i.images.slice(0, 2), ...(i.scenes ?? []).slice(0, 1)].join(' ')}`),
    `Its pages so far: ${place.pages.join('; ')}`,
  ].join('\n');
}

/** What a store tiffin's page may show and link to: the store's own photographs and pages. */
const storeRead = (place: Place): { pictures: string[]; links: string[] } => place.kind !== 'store' ? { pictures: [], links: [] } : {
  pictures: pictureSites(place.store),
  links: [place.store.origin, ...place.store.items.map((i) => i.url)],
};

type Step = Heard | { step: 'tiffin'; name: string; fresh: boolean } | { step: 'check' };

/** Makes the page a brief names into its tiffin, telling each step; the outcome, or a code. */
async function make(env: PageEnv, p: Person, brief: string, into: string, talk: string, origin: string, tell: (s: Step) => void): Promise<[unknown, number]> {
  const place = await placeFor(env, p.id, into);
  tell({ step: 'tiffin', name: place.name || into || brief.slice(0, 40), fresh: place.kind === 'new' });
  const material: Part[] = [
    { name: 'name', text: p.name.split(/\s+/)[0] || 'there' },
    { name: 'likes', text: p.topics.join(', ') || 'not told yet' },
    { name: 'talk', text: talk || 'none' },
    { name: 'brief', text: brief },
    { name: 'tiffin', text: tiffinPart(place) },
  ];
  let a;
  try {
    a = await ask({ plan: await planRailOf(env, p.id), house: houseRail(env, p.id) }, { tier: 'top', search: true, system: PLAYBOOK, maxTokens: 32_000, own: ['name', 'likes', 'talk', 'brief'], user: material }, tell);
  } catch (e) {
    const why = e instanceof RailDown ? (e.code === 'NO_RAIL' ? 'MODEL_OFF' : e.code) : 'MODEL_FAILED';
    if (!(e instanceof RailDown)) console.error(JSON.stringify({ level: 'error', event: 'page.failed', message: e instanceof Error ? e.message.slice(0, 200) : 'unknown' }));
    return [{ error: why }, /LIMIT|FULL|BUSY/.test(why) ? 429 : why === 'MODEL_OFF' ? 503 : 502];
  }
  tell({ step: 'check' });
  const found = pageIn(a.text);
  if (!found) {
    console.error(JSON.stringify({ level: 'warn', event: 'page.unmade', rail: a.rail, chars: a.text.length }));
    return [{ error: 'PAGE_FAILED' }, 502];
  }
  // A page links only where the model looked (or the store lists), and shows pictures only from the store's sites.
  const { pictures, links } = storeRead(place);
  const clean = noNewSites(found, '', [...(a.read ?? []), ...links, ...pictures.map((h) => 'https://' + h), ...ALSO]);
  const html = marked(clean, pictures);
  const title = [...plain(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '').replace(/\s+/g, ' ').trim() || brief].slice(0, 60).join('');
  const color = html.match(/<meta\s+name=["']theme-color["']\s+content=["'](#[0-9a-f]{6})["']/i)?.[1] ?? '#121110';
  // A store tiffin's kit is the store's; a page never rewrites it.
  const kit = place.kind === 'store' ? null : kitIn(html);
  const kept = await keep(env, p.id, place, { html, title, color, brief, rail: a.rail, kit });
  return [{ ...kept, link: `${origin}/?p=${kept.page.id}` }, 200];
}

/** Answers making a page and playing one; null for anything else. */
export async function pages(request: Request, env: PageEnv): Promise<Response | null> {
  const url = new URL(request.url), path = url.pathname;

  const play = path.match(/^\/play\/(p-[a-f0-9]{32})$/);
  if (play) {
    if (!env.DB) return new Response('Not found', { status: 404 });
    // A page plays inside the app only; the answer depends on how it was asked for.
    if (request.headers.get('sec-fetch-dest') === 'document') return new Response(null, { status: 302, headers: { location: url.origin + '/', vary: 'Sec-Fetch-Dest' } });
    const html = await pageHtml(env, play[1]!);
    if (!html) return new Response('Not found', { status: 404 });
    // Kept with the server's mark: a model's page, showing pictures only from the sites the mark names.
    const headers = playHeaders(url.origin, picturesOf(html));
    headers.set('vary', 'Sec-Fetch-Dest');
    return new Response(withBridge(html), { headers });
  }

  if (path !== '/api/page' || request.method !== 'POST') return null;
  if (!env.DB) return json({ error: 'NOT_HERE' }, 404);
  if (request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
  const p = await personOf(request, env.DB);
  if (!p) return json({ error: 'SIGN_IN' }, 401);
  const body = await request.json().catch(() => null) as { brief?: unknown; into?: unknown } | null;
  const line = (v: unknown, n: number): string => [...String(v ?? '').replace(/\s+/g, ' ').trim()].slice(0, n).join('');
  const brief = line(body?.brief, 300), into = line(body?.into, 60);
  if (!brief) return json({ error: 'NO_BRIEF' }, 400);
  if (!(await spendMake(env.DB, p.id))) return json({ error: 'MAKE_LIMIT' }, 429);
  const talk = talkOf(body) ?? '';
  const origin = env.APP_ORIGIN ?? url.origin;

  // A line per step as it happens, a beat while nothing does, the outcome last.
  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const w = writable.getWriter(), send = (o: unknown): void => void w.write(new TextEncoder().encode(JSON.stringify(o) + '\n')).catch(() => {});
  void (async () => {
    const beat = setInterval(() => send({ step: 'beat' }), 10_000);
    try { const [out] = await make(env, p, brief, into, talk, origin, send); send(out); }
    catch { send({ error: 'PAGE_FAILED' }); }
    finally { clearInterval(beat); await w.close().catch(() => {}); }
  })();
  return new Response(readable, { headers: { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store' } });
}
