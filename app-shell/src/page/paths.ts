/*
 * A page's own file, by its path under the page. A built web app names its files with folders (img/pic.jpg,
 * assets/js/app.js, _astro/index.css), and plays as it did where it was made only when each file is where it was
 * named (probe 12-21: sub/data.json and img/pic.jpg answered 404 while tiffin kept a page's files flat).
 * A path is kept under pages/<id>/assets/ and played at /play/<id>/<path>, so it never reaches the page's html or data.
 */

/** A folder: no dot first (no `.`, `..` or hidden folder), at most 60 characters. */
const FOLDER = /^[a-z0-9_][a-z0-9_.-]{0,59}$/i;
/** The file itself: at most 60 characters, ending in its extension; a built chunk's dots (vendor.abc.js) are allowed. */
const FILE = /^[a-z0-9_][a-z0-9_.-]{0,55}\.[a-z0-9]{2,5}$/i;
/** Seven folders deep at most, and the whole path at most 200 characters. */
export const PATH_PARTS = 8;
export const PATH_MAX = 200;

/**
 * The path a page's file is kept and played at, or null when it may not be one. A leading assets/ is where every file
 * of a page already plays (/play/<id>/assets/<path>), so a build's assets/index.js is kept as index.js and is found at
 * both of its addresses. Never two dots in a row, no empty part, no backslash, no %: nothing that climbs out.
 */
export function fileOf(name: unknown): string | null {
  if (typeof name !== 'string' || name.length > PATH_MAX || name.includes('..')) return null;
  const parts = name.split('/');
  if (parts.length > PATH_PARTS || !FILE.test(parts[parts.length - 1]!) || !parts.slice(0, -1).every((p) => FOLDER.test(p))) return null;
  return parts.length > 1 && parts[0] === 'assets' ? parts.slice(1).join('/') : name;
}

/**
 * A build's root paths made the page's own: a bundler's default (Vite: base '/') writes /assets/x.js into its html and
 * url(/assets/font.woff2) into its styles, which on a played page would mean the app's files, not the page's. In the
 * html they become assets/x.js (the page plays under <base href="/play/<id>/">). Paths inside a script or a stylesheet are
 * the build's own: publish_page asks for a relative build (Vite: base './').
 */
// tiffin's own copy of a Google font (googlefonts.ts GOOGLE_DIR) stays the app's: a page read back and sent again names it.
export const rooted = (html: string): string => html.replace(/(\s(?:src|href)\s*=\s*["'])\.?\/assets\/(?!fonts\/g\/)/gi, '$1assets/');

/**
 * What a page may carry as its own files, by extension. Since the upload pivot (2026-12-19) a built web app comes whole:
 * its script chunks, its styles and its SVG too. None of them runs where it is served (the asset route answers every
 * file sandboxed, default-src 'none'); a page loads them only inside its own sandbox, whose CSP names its own files
 * (src/play/serve.ts), and the app's own page loads scripts only from its own bundle (src/shell.ts).
 */
const KINDS: Readonly<Record<string, string>> = {
  js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', svg: 'image/svg+xml',
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif',
  mp4: 'video/mp4', webm: 'video/webm', mp3: 'audio/mpeg', m4a: 'audio/mp4', ogg: 'audio/ogg',
  woff2: 'font/woff2', woff: 'font/woff', json: 'application/json',
  // 3D and what drives it: models, their buffers, compressed textures, environment light and decoders (draco, basis).
  // None runs when opened by itself (the asset route serves every file sandboxed, default-src 'none').
  glb: 'model/gltf-binary', gltf: 'model/gltf+json', bin: 'application/octet-stream', ktx2: 'image/ktx2', hdr: 'image/vnd.radiance', wasm: 'application/wasm',
  // A scene captured as Gaussian splats (owner 12-22): data a splat renderer reads, never run.
  ply: 'application/octet-stream', spz: 'application/octet-stream', splat: 'application/octet-stream',
  // Read, never run (owner 12-21: Explore works carry their data as .txt, their notices as .md, fonts as .ttf): text,
  // tables, documents and typefaces a page fetches or links. Served like the rest, sandboxed with default-src 'none'.
  ttf: 'font/ttf', otf: 'font/otf', txt: 'text/plain; charset=utf-8', md: 'text/markdown; charset=utf-8', csv: 'text/csv; charset=utf-8',
  xml: 'application/xml', pdf: 'application/pdf',
};

/** The type an asset's path is served with, by its last part's extension, or null when a page may not carry it. */
export function kindOf(name: unknown): string | null {
  const f = fileOf(name);
  return f ? KINDS[f.slice(f.lastIndexOf('.') + 1).toLowerCase()] ?? null : null;
}
