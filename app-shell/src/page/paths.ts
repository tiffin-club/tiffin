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
