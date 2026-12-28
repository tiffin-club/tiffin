import { quoted } from '../safety/outside.js';
import { LOUNGE_SEARCHED, loungePages, loungeSince } from './bundle.js';
import { placeOf } from './place.js';
import { exemplarsFor, type Exemplar } from '../connector/exemplars.js';
import { pilesOf } from './line.js';
import { CATEGORIES, type Category } from './tags.js';

/*
 * The Lounge, searched for an agent (find_in_lounge, src/connector/mcp.ts): only the pages the Lounge lists here and now,
 * by plain code over what each says of itself (its title, tiffin, line, category, tags and audience). What the person
 * reported is not brought back to them. Every word that leaves here was written by someone else, so it leaves quoted.
 */
export interface Found { page: string; title: string; line?: string; maker?: string; category?: Category; tags?: string[]; url: string; cover?: string; color: string; /** Its maker lets others remix it (remix.ts): it can be copied. */ template?: true; /** Others of its line in the Lounge (line.ts): how many, and the latest of them, each a picture or its colour. */ line_of?: { n: number; pile: string[] } }

/** How many works one answer brings. */
export const FOUND_MOST = 12;

/** The words asked for, each without a plural's s, so "lamps" meets "lamp". */
const wordsIn = (about: string): string[] => [...new Set(about.normalize('NFKC').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1 || /[^\x00-\x7f]/.test(w)).map((w) => (/^[a-z]{4,}s$/.test(w) && !w.endsWith('ss') ? w.slice(0, -1) : w)))];

export async function findInLounge(env: { DB: D1Database; PLACE?: string; LOUNGE_SINCE?: string }, person: string, origin: string, about: string, category?: Category): Promise<{ works: Found[]; /** The works to measure a new page against, in rank (connector/exemplars.ts). */ study: { found: Found; exemplar: Exemplar }[] }> {
  const [pages, starters, reported] = await Promise.all([
    loungePages(env.DB, placeOf(env), loungeSince(env), LOUNGE_SEARCHED),
    // A template is a work its maker lets others remix (remix.ts): its original, or the Lounge copy of one.
    env.DB.prepare('SELECT p.id AS page_id FROM pages p LEFT JOIN pages o ON o.id = p.copy_of WHERE COALESCE(o.remix_ok, p.remix_ok) = 1').all<{ page_id: string }>(),
    env.DB.prepare("SELECT page_id FROM marks WHERE person_id = ? AND kind = 'report'").bind(person).all<{ page_id: string }>(),
  ]);
  const template = new Set(starters.results.map((r) => r.page_id)), out = new Set(reported.results.map((r) => r.page_id)), words = wordsIn(about);
  const score = (p: (typeof pages)[number]): number => {
    // An English word is met where a word begins ("ring" is not in "string"); Korean and the like are written without that gap.
    const has = (texts: (string | undefined)[], w: string): boolean => texts.some((t) => t && (/^[\x00-\x7f]+$/.test(w) ? new RegExp(`(?<![a-z0-9])${w}`, 'i').test(t) : t.toLowerCase().includes(w)));
    // A category asked for by name is what the work is, so it counts most; a word inside a longer tag says least of a work
    // (12-24: "world" brought six "open world" games before the one news work, which came eighth).
    const tag = (w: string): number => { const t = p.feat?.tags ?? []; return t.some((x) => x.toLowerCase() === w || x.toLowerCase() === w + 's') ? 3 : has(t, w) ? 1 : 0; };
    const cat = (w: string): number => (p.feat?.cat && Object.keys(CATEGORIES).some((c) => c === p.feat!.cat && wordsIn(c)[0] === w) ? 6 : 0);
    return words.reduce((n, w) => n + (has([p.title], w) ? 5 : 0) + tag(w) + (has([p.tiffin], w) ? 2 : 0) + cat(w) + (has(p.feat?.aud ?? [], w) ? 2 : 0) + (has([p.subtitle], w) ? 1 : 0), 0);
  };
  const shown = (p: (typeof pages)[number]): Found => ({
    page: p.id, title: quoted(p.title, 80), ...(p.subtitle ? { line: quoted(p.subtitle, 120) } : {}), ...(p.maker ? { maker: quoted(p.maker.name, 60) } : {}),
    ...(p.feat?.cat ? { category: p.feat.cat } : {}), ...(p.feat?.tags ? { tags: p.feat.tags.map((t) => quoted(t, 32)) } : {}),
    url: `${origin}/?p=${p.id}`, ...(p.cover ? { cover: origin + encodeURI(p.cover) } : {}), color: p.color, ...(template.has(p.id) ? { template: true as const } : {}),
  });
  const open = pages.filter((p) => !out.has(p.id)), byId = new Map(open.map((p) => [p.id, p]));
  // The sort is stable, so works that match alike stay newest first.
  const works = open.filter((p) => !category || p.feat?.cat === category)
    .map((p) => ({ p, n: score(p) })).filter((x) => !words.length || x.n > 0).sort((a, b) => b.n - a.n).slice(0, FOUND_MOST).map(({ p }) => shown(p));
  const piles = await pilesOf(env.DB, placeOf(env), works.map((w) => w.page));
  for (const w of works) { const p = piles.get(w.page); if (p) w.line_of = { n: p.n, pile: p.of.map((o) => (o.cover ? origin + encodeURI(o.cover) : o.color)) }; }
  return { works, study: exemplarsFor(about, new Set(byId.keys()), category).map((exemplar) => ({ exemplar, found: shown(byId.get(exemplar.page)!) })) };
}
