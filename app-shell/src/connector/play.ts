import { pictureAnswer, pictureOf, playable, rowOf } from '../page/bundle.js';
import { lineOf, spunOf, type Line } from '../page/line.js';
import { idsOf } from '../page/copy.js';
import { filesAt, pictureKey, type LinkEnv } from '../page/link.js';
import { playNow } from '../page/playing.js';
import { away } from '../play/away.js';
import { playHeaders } from '../play/serve.js';
import { same } from '../safety/same.js';

/** The play floor (src/play/serve.ts), written into the page itself: a frame inside an AI app's message has no headers of its own. */
export function withFloorCsp(html: string, origin: string, id: string): string {
  // Its files by every path it may name them (/play/<id>/assets/x.js, loop.mp4, img/pic.jpg), as the app serves it.
  const csp = playHeaders(origin, { own: `${origin}/play/${id}/` }).get('content-security-policy')!
    .split('; ').filter((d) => !/^(sandbox|frame-ancestors)\b/.test(d)).join('; ');
  const put = `<meta http-equiv="Content-Security-Policy" content="${csp.replace(/"/g, '&quot;')}">`;
  const head = html.match(/<head\b[^>]*>/i);
  if (head && head.index !== undefined) { const i = head.index + head[0].length; return html.slice(0, i) + put + html.slice(i); }
  return '<head>' + put + '</head>' + html;
}

/**
 * GET /mcp/play/<id>: a work in the Lounge as it plays inside an AI app's message (src/connector/picker.ts), for anyone, as the
 * Lounge is. It asks for no sign-in and reads none: a page in someone's Mine, by its link or not, is not here, nor one stopped,
 * in the Trash or held. Null for a page that is none of these.
 */
export async function loungeWork(env: { DB: D1Database; R2: R2Bucket } & LinkEnv, id: string, origin: string, place: string): Promise<{ page: string; html: string; data: unknown; line?: Line; counts: { likes: number; comments: number; spun: number } } | null> {
  const row = await playNow(env.DB, new Request(origin), id);
  if (!row || row.gone || row.held || row.place !== place || row.lounge_at === null) return null;
  const at = origin + await filesAt(env, row), ids = await idsOf(env.DB, id);
  const of = (sql: string): Promise<{ n: number } | null> => env.DB.prepare(sql).bind(...ids).first<{ n: number }>();
  const [played, line, likes, said, came] = await Promise.all([playable(env, id, null, at, null, row), chatLine(env, id, null, origin, place),
    of("SELECT COUNT(*) AS n FROM marks WHERE page_id IN (?, ?) AND kind = 'like'"), of('SELECT COUNT(*) AS n FROM comments WHERE page_id IN (?, ?)'), spunOf({ ...env, PLACE: place }, id, null)]);
  return played && { page: id, html: withFloorCsp(away(played.html, at), origin, id), data: played.data, ...(line ? { line } : {}), counts: { likes: likes?.n ?? 0, comments: said?.n ?? 0, spun: came.spun } };
}

/**
 * The line a work stands in (src/page/line.ts), for a view in an AI app's message: the same line the app shows the asker, its
 * pictures by addresses that need no cookie. Null where there is no more to it than the work itself, made from nothing.
 */
export async function chatLine(env: { DB: D1Database; R2: R2Bucket } & LinkEnv, id: string, asker: string | null, origin: string, place: string): Promise<Line | null> {
  const line = await lineOf({ ...env, PLACE: place }, id, asker);
  if (line.nodes.length < 2 && !line.from) return null;
  const own = [...new Set(line.nodes.filter((n) => n.version !== null && (n.picture || n.current)).map((n) => n.page_id))];
  const gens = new Map(own.length ? (await env.DB.prepare(`SELECT id, link_gen FROM pages WHERE id IN (${own.map(() => '?').join(',')})`).bind(...own).all<{ id: string; link_gen: number }>()).results.map((r) => [r.id, r] as const) : []);
  return { ...line, nodes: await Promise.all(line.nodes.map(async ({ picture, words, proposed, ...rest }) => {
    // What someone else said to a work, and what their AI said of it, are for the person in the app, not for an AI app to read;
    // nor is what a work proposed, which here would read as said by the person.
    const n = rest.version === null ? { ...rest, changed: null } : words && !proposed ? { ...rest, words } : rest;
    // A work just put up has its picture a moment later: the address is given at once, as the card has it, and is good from then on.
    if (!picture && !(n.version !== null && n.current)) return n;
    if (n.version === null) return { ...n, picture: origin + picture };
    const key = await pictureKey(env, gens.get(n.page_id)!, n.version);
    return key ? { ...n, picture: `${origin}/mcp/picture/${n.page_id}/${n.version}/${key}${picture ? new URL(picture, origin).search : ''}` } : n;
  })) };
}

/** GET /mcp/picture/<id>/<version>/<key>: one version's picture, for the view its maker has open. Null for any other key, a link stopped since included. */
export async function versionPicture(env: { DB: D1Database; R2: R2Bucket } & LinkEnv, id: string, version: number, key: string, place: string): Promise<Response | null> {
  const row = await rowOf(env.DB, id, place), want = row && await pictureKey(env, row, version);
  const o = want && same(key, want) ? await pictureOf(env, row, version) : null;
  if (!o) return null;
  const r = pictureAnswer(o);
  r.headers.set('cross-origin-resource-policy', 'cross-origin'); r.headers.set('access-control-allow-origin', '*');
  return r;
}
