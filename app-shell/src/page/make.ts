import { personOf } from '../account/auth.js';
import { ask, RailDown } from '../model/ask.js';
import { planRailOf } from '../model/chatgpt.js';
import { houseRail } from '../model/rails/house.js';
import type { TalkEnv } from '../model/talk.js';
import { talkOf } from '../model/talk.js';
import { withBridge } from '../play/bridge.js';
import { marked, playHeaders, SCRIPT_HOSTS } from '../play/serve.js';
import { noNewSites, plain } from '../safety/outside.js';
import { spendMake } from '../store/routes.js';
import type { PageInfo } from '../store/routes.js';

/*
 * A page made from the talk (ledger step 5, its first slice). The talk names what the page holds, its brief
 * (src/model/craft.ts briefOf); the model looks the field up and writes the page whole, and that is what is kept and
 * played. staging.tiffin.club is not a demo (owner 2026-12-09): no part of a page is written here, no template, no
 * stand-in. What the model could not make is said as a code, and nothing is kept.
 *
 * The making runs while the app holds the answer open, which it keeps alive with a line every few seconds; the person
 * looks around meanwhile and hears when it is in. A making that outlives a closed app is the next slice.
 */
export interface PageEnv extends TalkEnv { R2?: R2Bucket }

/** How a page is made: a constant of this repository, the same for every person and market. */
export const MAKER = [
  'You are the tiffin maker. You make one page for one person: a playable unit enjoyed on one phone screen without scrolling, on any size from 360 by 640 up.',
  'The material holds their first name ("name"), what they said they like ("likes"), the talk so far ("talk", their lines start with "Them:"), and the page\'s brief ("brief"): what the talk said the page would hold. Make that page, for this person, in the language of their talk.',
  'Look the subject up on the web first: what is happening in it now, who does it best, where to see it. Write only what you found or what is well established; never make up facts, figures, names, quotes, prices or dates. Where you found nothing, leave it out.',
  'Answer with one complete HTML document and nothing else: from <!doctype html> to </html>, no fence, no words before or after.',
  'It holds a <title> with the page\'s name, at most forty characters, and <meta name="theme-color" content="#RRGGBB"> with its main color.',
  'It is self-contained: styles and scripts inline. Libraries only from cdnjs.cloudflare.com, cdn.jsdelivr.net, unpkg.com or esm.sh, fonts only from Google Fonts. It plays sandboxed with no network: any fetch fails, and no picture from the web shows except a YouTube video\'s thumbnail (https://i.ytimg.com/vi/ID/hqdefault.jpg) for a video your search found. Draw everything else with type, CSS, SVG or canvas.',
  'It has two faces. <section class="face front"> plays: a motion piece with depth and timing, 12 to 24 seconds long, every value drawn from the time so it can be held and scrubbed; its first three seconds are the moment that makes the person stay. <section class="face back"> stands still: a composition that works like a small app, what to read, watch or open next, each with a link (https) to a page your search found.',
  'It keeps its own time: t in seconds and its length d. Each animation frame moves t on, unless held, and calls window.tiffinTime(t, d) when there is one. It listens for the window events tiffinhold (stop), tiffinresume (go on) and tiffinseek (jump to event.detail.t). When t reaches d the body takes the class turned: the front fades and the back shows.',
  'The app lays its header over the top 96 pixels, its rail over the right 72 and the page\'s name over the bottom 120: no text goes under them. Keep side margins; only backgrounds run edge to edge. Nothing scrolls: html and body hide overflow.',
  'Set type with care and leave room. One idea at a time. No bullet lists of facts, no emoji, no placeholder text, no words about tiffin or about how the page was made.',
].join('\n');

/** The sites a page may name besides those its search read: libraries, fonts, thumbnails, and SVG's own namespace. */
const ALSO = [...SCRIPT_HOSTS, 'fonts.googleapis.com', 'fonts.gstatic.com', 'i.ytimg.com', 'www.w3.org'].map((h) => 'https://' + h);
const MAX_PAGE = 600_000;
const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

/** The page in a model's answer: the document whole, two faces and its own time, or null. */
export function pageIn(answer: string): string | null {
  const start = answer.search(/<!doctype html|<html[\s>]/i), end = answer.toLowerCase().lastIndexOf('</html>');
  if (start < 0 || end < start) return null;
  const html = answer.slice(start, end + 7);
  const face = (side: string): boolean => new RegExp(`class=["'][^"']*\\bface\\b[^"']*\\b${side}\\b`, 'i').test(html);
  return html.length <= MAX_PAGE && face('front') && face('back') && /tiffinTime/.test(html) ? html : null;
}

const titleOf = (html: string, brief: string): string => [...plain(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '').replace(/\s+/g, ' ').trim() || brief].slice(0, 60).join('');
const colorOf = (html: string): string => html.match(/<meta\s+name=["']theme-color["']\s+content=["'](#[0-9a-f]{6})["']/i)?.[1] ?? '#121110';
const keyOf = (id: string): string => `pages/${id}.html`;
const newId = (): string => 'p-' + [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');

/** Makes the page the brief names and keeps it for the person; a code when it cannot. */
async function make(env: PageEnv, person: { id: string; name: string; topics: string[] }, brief: string, talk: string): Promise<[unknown, number]> {
  const plan = await planRailOf(env, person.id), house = houseRail(env, person.id);
  let a;
  try {
    a = await ask({ plan, house }, {
      tier: 'top', search: true, system: MAKER, maxTokens: 20_000, own: ['name', 'likes', 'talk', 'brief'],
      user: [{ name: 'name', text: person.name.split(/\s+/)[0] || 'there' }, { name: 'likes', text: person.topics.join(', ') || 'not told yet' }, { name: 'talk', text: talk }, { name: 'brief', text: brief }],
    });
  } catch (e) {
    const why = e instanceof RailDown ? (e.code === 'NO_RAIL' ? 'MODEL_OFF' : e.code) : 'MODEL_FAILED';
    if (!(e instanceof RailDown)) console.error(JSON.stringify({ level: 'error', event: 'page.failed', message: e instanceof Error ? e.message.slice(0, 200) : 'unknown' }));
    return [{ error: why }, /LIMIT|FULL|BUSY/.test(why) ? 429 : why === 'MODEL_OFF' ? 503 : 502];
  }
  const found = pageIn(a.text);
  if (!found) {
    console.error(JSON.stringify({ level: 'warn', event: 'page.unmade', rail: a.rail, chars: a.text.length }));
    return [{ error: 'PAGE_FAILED' }, 502];
  }
  // An address on a site its search never read is taken out: a page links only where the model looked.
  const html = noNewSites(found, '', [...(a.read ?? []), ...ALSO]);
  const id = newId(), title = titleOf(html, brief), color = colorOf(html);
  if (env.R2) await env.R2.put(keyOf(id), html, { httpMetadata: { contentType: 'text/html; charset=utf-8' } });
  await env.DB!.prepare('INSERT INTO pages (id, person_id, title, color, brief, at, html, rail, made_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(id, person.id, title, color, brief, env.R2 ? keyOf(id) : null, env.R2 ? null : html, a.rail, Date.now()).run();
  return [{ page: { id, title, color } }, 200];
}

/** The pages a person made from their talk, newest first, as the feed lists pages. */
export async function madePages(db: D1Database, person: { id: string; name: string }): Promise<PageInfo[]> {
  const rows = (await db.prepare('SELECT id, title, color FROM pages WHERE person_id = ? ORDER BY made_at DESC LIMIT 24').bind(person.id).all<{ id: string; title: string; color: string }>()).results;
  const tiffin = person.name.split(/\s+/)[0] || 'Mine';
  return rows.map((r) => ({ id: r.id, title: r.title, color: r.color, tiffin, likes: 0 }));
}

/** Answers making a page and playing one; null for anything else. */
export async function pages(request: Request, env: PageEnv): Promise<Response | null> {
  const url = new URL(request.url), path = url.pathname;

  const play = path.match(/^\/play\/(p-[a-f0-9]{32})$/);
  if (play) {
    if (!env.DB) return new Response('Not found', { status: 404 });
    // A page plays inside the app only; the answer depends on how it was asked for.
    if (request.headers.get('sec-fetch-dest') === 'document') return new Response(null, { status: 302, headers: { location: url.origin + '/', vary: 'Sec-Fetch-Dest' } });
    const row = await env.DB.prepare('SELECT at, html FROM pages WHERE id = ?').bind(play[1]!).first<{ at: string | null; html: string | null }>();
    const html = row?.at ? await (await env.R2?.get(row.at))?.text() : row?.html;
    if (!html) return new Response('Not found', { status: 404 });
    // Marked as a model's page, so it plays with no picture from the web but a clip's thumbnail.
    const headers = playHeaders(url.origin, true);
    headers.set('vary', 'Sec-Fetch-Dest');
    return new Response(withBridge(marked(html)), { headers });
  }

  if (path !== '/api/page' || request.method !== 'POST') return null;
  if (!env.DB) return json({ error: 'NOT_HERE' }, 404);
  if (request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
  const p = await personOf(request, env.DB);
  if (!p) return json({ error: 'SIGN_IN' }, 401);
  const body = await request.json().catch(() => null) as { brief?: unknown } | null;
  const brief = String(body?.brief ?? '').replace(/\s+/g, ' ').trim().slice(0, 300);
  if (!brief) return json({ error: 'NO_BRIEF' }, 400);
  if (!(await spendMake(env.DB, p.id))) return json({ error: 'MAKE_LIMIT' }, 429);
  // The talk that led here, when the app sent it; a brief alone is enough to make from.
  const talk = talkOf(body) ?? '';

  // Minutes of making: a line every few seconds keeps the answer open, the last line is the outcome.
  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const w = writable.getWriter(), line = (o: unknown): Promise<void> => w.write(new TextEncoder().encode(JSON.stringify(o) + '\n'));
  void (async () => {
    const beat = setInterval(() => void line({ making: true }).catch(() => {}), 10_000);
    try { const [out] = await make(env, p, brief, talk); await line(out); }
    catch { await line({ error: 'PAGE_FAILED' }).catch(() => {}); }
    finally { clearInterval(beat); await w.close().catch(() => {}); }
  })();
  return new Response(readable, { headers: { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store' } });
}
