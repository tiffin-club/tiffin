import { parseHTML } from 'linkedom';
import { openable, type CSideEnv } from './capture.js';
import { publicGet, readUpTo } from '../safety/get.js';
import type { Fetch, Read } from '../track/sources.js';

/*
 * What the maker sees before it writes a tiffin's page. The sources give headlines and numbers. What they point to (each
 * event's article, the pages agreed as sources) is read for depth, and its words go to the maker: the numbers, names and
 * reasons a headline leaves out. Most sites send their words in the page itself, so each is read plainly first. C-Side
 * opens, as a browser draws it, only what a plain read cannot reach (readArticles). Their photographs come
 * through capture (src/make/capture.ts). Making only: keeping never browses (src/track/sources.ts).
 */
export interface Seen { url: string; from: string; title: string; text: string }
export const SITES_AT_MOST = 4, SEEN_CHARS = 6000;

/*
 * The words of a page's main part without the chrome every page repeats (Campsite next/worker/agents/pages.ts READ_JS
 * @ 0cf5056, without its links). One reader for every page, run here: on the page as sent (a plain read) or as C-Side
 * drew it (DRAWN_JS). Nothing runs in the box but the line that hands the drawn page back.
 */
const CHROME = 'script,style,noscript,template,svg,iframe,nav,header,footer,aside,dialog,[role=dialog],[role=navigation],[role=banner],[role=contentinfo],[aria-modal=true],[hidden],[aria-hidden=true],[id*=cookie i],[class*=cookie i],[id*=consent i],[class*=consent i],[id*=onetrust i],[class*=onetrust i],[id*=didomi i],[class*=gdpr i],[id*=gdpr i],[class*=newsletter i],[class*=subscribe i]';
interface Tree { cloneNode(deep: boolean): Tree; querySelectorAll(s: string): Iterable<{ remove(): void; append(t: string): void }>; textContent: string | null }
const flat = (t: unknown): string => String(t || '').replace(/[ \t\f\v\u00a0]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
export function readWords(html: string): { title: string; text: string } {
  try { return readTree(html); } catch { return { title: '', text: '' }; }
}
function readTree(html: string): { title: string; text: string } {
  const { document } = parseHTML(html);
  if (!document.documentElement) return { title: '', text: '' };
  const textIn = (root: Tree): string => {
    const c = root.cloneNode(true);
    for (const e of [...c.querySelectorAll(CHROME)]) e.remove();
    for (const b of [...c.querySelectorAll('p,div,li,tr,h1,h2,h3,h4,h5,h6,section,article,br,time')]) b.append('\n');
    return flat(c.textContent);
  };
  const title = flat(document.title), body = document.body;
  if (!body) return { title, text: '' };
  const main = document.querySelector('main,[role=main],article');
  let text = main ? textIn(main as unknown as Tree) : '';
  if (text.length < 400) text = textIn(body as unknown as Tree);
  return { title, text: text.slice(0, 40_000) };
}

/** The page as C-Side drew it, handed back whole (at most 2 MB) for readWords. */
export const DRAWN_JS = '(() => (document.documentElement ? document.documentElement.outerHTML : "").slice(0, 2000000))()';
const PLAIN_MS = 3000, PLAIN_BYTES = 3_000_000, READ_AT_LEAST = 400;

/** Where to look: the newest articles the sources point to (feed item links), then the pages agreed as sources. */
export function sitesToSee(read: readonly Read[]): { url: string; from: string }[] {
  const out: { url: string; from: string }[] = [];
  const add = (url: string): void => { const u = openable(url)?.href; if (u && out.length < SITES_AT_MOST && !out.some((o) => o.url === u)) out.push({ url: u, from: u }); };
  for (const r of read) if (r.source.kind === 'feed' && r.text) for (const m of r.text.matchAll(/<(https:\/\/[^\s>]+)>/g)) add(m[1]!);
  for (const r of read) if (r.source.kind === 'page') add(r.source.url);
  return out;
}

/** The words each site shows once drawn in the make's box, site by site (null: not read). Never throws: a box that is down gives nothing. */
async function drawnWords(env: CSideEnv, box: string, sites: readonly { url: string; from: string }[]): Promise<(Seen | null)[]> {
  const none = sites.map(() => null);
  if (!env.CSIDE || !sites.length) return none;
  try {
    const r = await env.CSIDE.fetch('https://cside/load', { method: 'POST', signal: AbortSignal.timeout(60_000),
      headers: { 'content-type': 'application/json', 'x-box': box.replace(/[^\w-]/g, '').slice(0, 80) },
      body: JSON.stringify({ loads: sites.map((s) => ({ url: s.url, net: 'public', settleMs: 5000, settle: 'words', openMs: 8000, viewport: { width: 1280, height: 900 }, steps: [{ eval: DRAWN_JS }] })) }) });
    if (!r.ok) return none;
    const outs = ((await r.json()) as { outs?: { ok?: boolean; url?: unknown; outputs?: unknown[] }[] }).outs ?? [];
    return sites.map((site, i) => {
      const o = outs[i], html = o?.ok ? o.outputs?.[0] : undefined;
      if (typeof html !== 'string') return null;
      const w = readWords(html), text = w.text.slice(0, SEEN_CHARS).trim();
      // A browser that could not reach the page (an http:// publisher behind a Google News link) draws its own error page.
      const landed = openable(o!.url ?? site.url);
      return landed && text.length >= 200 ? { url: landed.href, from: site.from, title: w.title.slice(0, 200), text } : null;
    });
  } catch { return none; }
}

/** The words each site shows once drawn, in the make's box. */
export async function seeWords(env: CSideEnv, box: string, sites: readonly { url: string; from: string }[]): Promise<Seen[]> {
  return (await drawnWords(env, box, sites)).filter((x): x is Seen => !!x);
}

/** Links that reach their article only by a script (a Google News item redirects in the page): a plain read never gets there. */
const DRAWN_ONLY = /(^|\.)news\.google\.com$/i;
/** A site that answers a plain read like this may show its words to a browser: a page drawn by scripts, or a wall for robots. */
const WALL = new Set([401, 403, 429, 503]);

/**
 * A page's words as the site sends them, without a browser. 'browser' where it answered but showed no words of its own
 * (drawn by scripts, or a wall); null where it did not answer in time or is not an open https html page, for a browser
 * would not read it either.
 */
async function readPlainly(get: Fetch, site: { url: string; from: string }): Promise<Seen | 'browser' | null> {
  try {
    const found = await publicGet(get, site.url, { headers: { accept: 'text/html,application/xhtml+xml', 'user-agent': 'Mozilla/5.0 (compatible; tiffin/1.0; +https://tiffin.club)' } }, PLAIN_MS);
    if (!found) return null;
    const r = found.res;
    if (WALL.has(r.status)) return 'browser';
    const at = openable(found.url);
    if (!r.ok || !at || !/html/i.test(r.headers.get('content-type') ?? '')) return null;
    const w = readWords(new TextDecoder().decode((await readUpTo(r, PLAIN_BYTES)).bytes)), text = w.text.slice(0, SEEN_CHARS).trim();
    return text.length >= READ_AT_LEAST ? { url: at.href, from: site.from, title: w.title.slice(0, 200), text } : 'browser';
  } catch { return null; }
}

/**
 * The words of the sites a make opens, in their order. Each is read plainly first, all at once (measured 12-09: 16 live
 * articles in 0.05–1.5 s, the same words C-Side read in 2.3–7 s). C-Side opens only what a plain read cannot reach: a
 * Google News link at once, and a page that answered without words of its own. A site that answered neither in time is
 * not tried twice. Never throws: a site read neither way is left out.
 */
export async function readArticles(env: CSideEnv, box: string, sites: readonly { url: string; from: string }[], get: Fetch): Promise<Seen[]> {
  const drawnOnly = (s: { url: string }): boolean => DRAWN_ONLY.test(openable(s.url)?.hostname ?? '');
  const first = sites.filter(drawnOnly), firstDrawn = drawnWords(env, box, first);
  const plain = await Promise.all(sites.map((s) => drawnOnly(s) || !openable(s.url) ? Promise.resolve(null) : readPlainly(get, s)));
  const later = sites.filter((_, i) => plain[i] === 'browser');
  const [a, b] = await Promise.all([firstDrawn, drawnWords(env, box, later)]);
  return sites.flatMap((s, i) => { const p = plain[i]; return p && p !== 'browser' ? [p] : (first.includes(s) ? a[first.indexOf(s)] : b[later.indexOf(s)]) ?? []; });
}
