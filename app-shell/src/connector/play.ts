import { playable } from '../page/bundle.js';
import { filesAt, type LinkEnv } from '../page/link.js';
import { playNow } from '../page/playing.js';
import { away } from '../play/away.js';
import { playHeaders } from '../play/serve.js';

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
export async function loungeWork(env: { DB: D1Database; R2: R2Bucket } & LinkEnv, id: string, origin: string, place: string): Promise<{ page: string; html: string; data: unknown } | null> {
  const row = await playNow(env.DB, new Request(origin), id);
  if (!row || row.gone || row.held || row.place !== place || row.lounge_at === null) return null;
  const at = origin + await filesAt(env, row), played = await playable(env, id, null, at, null, row);
  return played && { page: id, html: withFloorCsp(away(played.html, at), origin, id), data: played.data };
}
