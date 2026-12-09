import type { Read } from '../track/sources.js';
import { openable, type CSideEnv } from './capture.js';

/*
 * What the maker sees before it writes a tiffin's first page (owner 12-09: C-Side must make page making much better,
 * not only be there). The sources give headlines and numbers; C-Side opens what they point to (each fresh feed item's
 * article, the pages agreed as sources) as a browser draws them, and its words go to the maker for depth: the numbers,
 * names and reasons a headline leaves out. Their photographs come through capture (src/make/capture.ts).
 * Making only: keeping never browses (src/track/sources.ts). Without C-Side nothing is seen.
 */
export interface Seen { url: string; from: string; title: string; text: string }
export const SITES_AT_MOST = 4, SEEN_CHARS = 6000;

/*
 * The words of a page's main part without the chrome every page repeats (Campsite next/worker/agents/pages.ts READ_JS
 * @ 0cf5056, without its links). tiffin's own code: nothing a model wrote runs in the box.
 */
export const READ_JS = `(() => {
  const flat = (t) => String(t || '').replace(/[ \\t\\f\\v ]+/g, ' ').replace(/\\s*\\n\\s*/g, '\\n').trim();
  const CHROME = 'script,style,noscript,template,svg,iframe,nav,header,footer,aside,dialog,[role=dialog],[role=navigation],[role=banner],[role=contentinfo],[aria-modal=true],[hidden],[aria-hidden=true],[id*=cookie i],[class*=cookie i],[id*=consent i],[class*=consent i],[id*=onetrust i],[class*=onetrust i],[id*=didomi i],[class*=gdpr i],[id*=gdpr i],[class*=newsletter i],[class*=subscribe i]';
  const textIn = (root) => { const c = root.cloneNode(true); for (const e of c.querySelectorAll(CHROME)) e.remove(); for (const b of c.querySelectorAll('p,div,li,tr,h1,h2,h3,h4,h5,h6,section,article,br,time')) b.append('\\n'); return flat(c.textContent); };
  const body = document.body; if (!body) return { title: document.title || '', text: '' };
  const main = document.querySelector('main,[role=main],article');
  let text = main ? textIn(main) : '';
  if (text.length < 400) text = textIn(body);
  if (text.length < 200) text = flat(body.innerText);
  return { title: document.title || '', text: text.slice(0, 40000) };
})()`;

/** Where to look: the newest articles the sources point to (feed item links), then the pages agreed as sources. */
export function sitesToSee(read: readonly Read[]): { url: string; from: string }[] {
  const out: { url: string; from: string }[] = [];
  const add = (url: string): void => { const u = openable(url)?.href; if (u && out.length < SITES_AT_MOST && !out.some((o) => o.url === u)) out.push({ url: u, from: u }); };
  for (const r of read) if (r.source.kind === 'feed' && r.text) for (const m of r.text.matchAll(/<(https:\/\/[^\s>]+)>/g)) add(m[1]!);
  for (const r of read) if (r.source.kind === 'page') add(r.source.url);
  return out;
}

/** The words each site shows once drawn, in the make's box. Never throws: a box that is down gives nothing. */
export async function seeWords(env: CSideEnv, box: string, sites: readonly { url: string; from: string }[]): Promise<Seen[]> {
  if (!env.CSIDE || !sites.length) return [];
  try {
    const r = await env.CSIDE.fetch('https://cside/load', { method: 'POST', signal: AbortSignal.timeout(60_000),
      headers: { 'content-type': 'application/json', 'x-box': box.replace(/[^\w-]/g, '').slice(0, 80) },
      body: JSON.stringify({ loads: sites.map((s) => ({ url: s.url, net: 'public', settleMs: 5000, settle: 'words', openMs: 8000, viewport: { width: 1280, height: 900 }, steps: [{ eval: READ_JS }] })) }) });
    if (!r.ok) return [];
    const outs = ((await r.json()) as { outs?: { ok?: boolean; url?: unknown; outputs?: unknown[] }[] }).outs ?? [];
    return outs.flatMap((o, i) => {
      const site = sites[i], got = (o?.outputs?.[0] ?? {}) as { title?: unknown; text?: unknown };
      const text = o?.ok && typeof got.text === 'string' ? got.text.slice(0, SEEN_CHARS).trim() : '';
      return site && text.length >= 200 ? [{ url: typeof o.url === 'string' ? o.url : site.url, from: site.from, title: typeof got.title === 'string' ? got.title.slice(0, 200) : '', text }] : [];
    });
  } catch { return []; }
}
