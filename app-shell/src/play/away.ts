import { AWAY_CLIENT } from './away.gen.js';

/*
 * A page as it plays in an AI app's own message (src/connector/card.ts). The app's frame takes the page as text, refuses its
 * <base> (Claude keeps the base on its own origin whatever the view declares: claude.com/docs/connectors/building/mcp-apps/
 * design-guidelines), and stands on another origin, so every file the page names beside itself would be asked of the AI app.
 * Here each is named in full: what the html says, and, by the script first in its head (away.client.js), what the page says as
 * it runs. What the page may load is unchanged.
 */
const IMPORT_MAP = /(<script\b[^>]*\btype\s*=\s*["']?importmap["']?[^>]*>)([\s\S]*?)(<\/script\s*>)/i;
type Named = Record<string, string>;
const WHOLE = /^(?:[a-z][a-z0-9+.-]*:|\/\/|#|\{|\$)/i;

/** `html`, already dressed to play at `at` (https://…/play/<id>/…, src/page/bundle.ts playable), with every address in it said in full. */
export function away(html: string, at: string): string {
  const full = (u: string): string => { const s = u.trim(); if (!s || WHOLE.test(s)) return u; try { return new URL(s, at).href; } catch { return u; } };
  const said = (v: string): string => full(v.replace(/&amp;/g, '&')).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  const inCss = (s: string): string => s.replace(/url\(\s*(&quot;|["']?)([^"'&)]+)\1\s*\)/gi, (_, q: string, u: string) => `url(${q}${full(u)}${q})`)
    .replace(/(@import\s+)(["'])([^"']+)\2/gi, (_, k: string, q: string, u: string) => `${k}${q}${full(u)}${q}`);
  const inTag = (tag: string): string => (/^<(?:a|area|base)\b/i.test(tag) ? tag : tag
    .replace(/(\s(?:src|href|xlink:href|poster)\s*=\s*)(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi, (_, k: string, a?: string, b?: string, c?: string) => `${k}"${said(a ?? b ?? c ?? '')}"`)
    .replace(/(\s(?:srcset|imagesrcset)\s*=\s*)(?:"([^"]*)"|'([^']*)')/gi, (_, k: string, a?: string, b?: string) => `${k}"${(a ?? b ?? '').split(/,\s+/).map((p) => p.replace(/^(\s*)(\S+)/, (_x, sp: string, u: string) => sp + said(u))).join(', ')}"`)
    .replace(/(\sstyle\s*=\s*)("[^"]*"|'[^']*')/gi, (_, k: string, v: string) => k + inCss(v)));
  // The page's scripts are its own words and are left as they are; its styles and its tags are read.
  let out = html.replace(`<base href="${at}">`, '').replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script\s*>)|(<style\b[^>]*>)([\s\S]*?)(<\/style\s*>)|<!--[\s\S]*?-->|<[a-z][^\s/>]*(?:\s(?:"[^"]*"|'[^']*'|[^>"'])*)?>/gi,
    (all, so?: string, s?: string, sc?: string, co?: string, c?: string, cc?: string) => (so !== undefined ? inTag(so) + s + sc : co !== undefined ? co + inCss(c!) + cc : all.startsWith('<!--') ? all : inTag(all)));
  // What a module names: './x.js' is read from where the page stands, so that place is sent home, and so is its root.
  const own = { './': new URL('.', at).href, '/': new URL('/', at).href }, had = IMPORT_MAP.exec(out);
  const tag = (map: object): string => `<script type="importmap">${JSON.stringify(map).replace(/</g, '\\u003c')}</script>`;
  if (had) {
    const read = (m: Named = {}): Named => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, typeof v === 'string' ? full(v) : v]));
    // One the browser cannot read is left for it to refuse.
    try {
      const map = JSON.parse(had[2]!) as { imports?: Named; scopes?: Record<string, Named> }, scopes = map.scopes && Object.fromEntries(Object.entries(map.scopes).map(([k, v]) => [full(k), read(v)]));
      out = out.slice(0, had.index) + tag({ ...map, imports: { ...own, ...read(map.imports) }, ...(scopes ? { scopes } : {}) }) + out.slice(had.index + had[0].length);
    } catch { /* as it is */ }
  } else if (/<script\b[^>]*\btype\s*=\s*["']?module|\bimport\s*\(/i.test(out)) {
    const first = out.search(/<script\b/i);
    out = out.slice(0, first) + tag({ imports: own }) + out.slice(first);
  }
  const put = `<script data-at="${at.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}">${AWAY_CLIENT}</script>`;
  const head = out.match(/<head\b[^>]*>/i) ?? out.match(/<html\b[^>]*>/i) ?? out.match(/<!doctype[^>]*>/i);
  const i = head?.index === undefined ? 0 : head.index + head[0].length;
  return out.slice(0, i) + put + out.slice(i);
}
