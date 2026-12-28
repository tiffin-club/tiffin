/*
 * A page's own files, imported as it plays (owner 2026-12-22: a 3D page was black on the iPhone and whole in Chromium).
 * A page is served at /play/<id> with its files under its <base>. Safari's engine reads import('./x.js') in a script
 * written in the html from the page's own address and not from its <base>, so it asks for /play/x.js, which is nothing,
 * and the page stops there. (WebKitGTK 2.52: import() fails, in a module and in a classic script; a static import, an
 * absolute address and a file's own imports are right. Chromium reads the base for all of them.)
 * The import map sends that address to the page's files. The page's html stays as its maker sent it.
 */
const MAP = /<script\b[^>]*\btype\s*=\s*["']?importmap["']?[^>]*>([\s\S]*?)<\/script\s*>/i;

/** The page with its import() calls read from its files, `at` (/play/<id>/ or /play/<id>/~<key>/), in every engine. */
export function withOwnImports(html: string, at: string): string {
  const page = /^\/play\/[^/]+\//.exec(at)?.[0];
  if (!page || !/\bimport\s*\(/.test(html)) return html;
  // The longest address wins: what is already right stays, and only what missed the base is sent to it.
  const own = { '/play/': at, [page]: at, [at]: at };
  const tag = (map: object) => `<script type="importmap">${JSON.stringify(map).replace(/</g, '\\u003c')}</script>`;
  const had = MAP.exec(html);
  if (had) {
    // A document has one map: the page's (or the one three.js is named in) carries these too.
    let map: { imports?: Record<string, string> };
    try { map = JSON.parse(had[1]!) as typeof map; } catch { return html; }
    return html.slice(0, had.index) + tag({ ...map, imports: { ...own, ...map.imports } }) + html.slice(had.index + had[0].length);
  }
  const first = html.search(/<script\b/i);
  return first < 0 ? html : html.slice(0, first) + tag({ imports: own }) + html.slice(first);
}
