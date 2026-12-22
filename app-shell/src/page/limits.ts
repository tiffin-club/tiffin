/*
 * How large a page may be, one number for every door (#558: the app, the talk and publishing each had their own, so a
 * page could be taken in and then refused). Spec 12-16: a page of HTML up to 10 MB, a page with its files up to 30 MB.
 * Bytes of the page as a file; the app, the talk (as base64) and publishing all hold to these.
 */
export const PAGE_HTML_MAX = 10_000_000;
export const PAGE_ALL_MAX = 30_000_000;
/** One of a page's files sent with it (bundle.ts), and one file sent in chunks (src/connector/uploads.ts). */
export const PAGE_ASSET_MAX = 16 * 1024 * 1024;
/**
 * How many files a page may carry (owner 12-21: a built app's code-split chunks, sprites, textures and fonts run past 250;
 * 46 works from claude.ai stopped at 40). A thousand: each is one R2 write when the page is kept (N + 3 writes in all,
 * far under a Worker's 10,000 subrequests), and the day's spend counts pages, not files. What bounds a page is its bytes,
 * PAGE_ALL_MAX, unchanged (decision D10).
 */
export const PAGE_FILES_MAX = 1000;

/**
 * How long a page's versions are kept (P0-2, owner 2026-12-21, decision D2): its last ten, and none older than 30 days,
 * whichever ends first; its current version always. The clock's tick takes out the rest, and the bytes no version names.
 */
export const VERSIONS_KEPT = 10;
export const VERSIONS_DAYS = 30;
/** Pages whose old versions one tick takes out, so a tick stays small. */
export const VERSIONS_PURGE_PAGES = 50;

/**
 * What an agent is told when a page is over PAGE_ALL_MAX (owner 12-21: "30MB 플러스 압축 안내", kept at 30 MB rather
 * than raised, since the Lounge loads a page and both its neighbours on a phone): make it smaller the ways that leave the
 * work looking and playing as it was, and never by cutting it.
 */
export const COMPRESS = 'To fit 30 MB, make the files smaller without changing how the work looks or plays: run each .wasm through wasm-opt (-O3, or -Oz) and strip its debug sections (--strip-debug); turn .ttf and .otf into .woff2, or link the Google Fonts family instead (tiffin keeps it); save pictures as .webp or .avif at the same pixel size (quality 85 or more; PNG kept only for pixel art and sharp UI); encode video as H.264 .mp4 at the same frame size with a lower bitrate (a constant quality of about 26); compress 3D models (gltf-transform optimize: Draco or Meshopt and KTX2 textures); minify scripts and styles; load a library (three.js, React, D3 and the like) from cdn.jsdelivr.net, unpkg.com, cdnjs.cloudflare.com or esm.sh instead of sending its copy; carry data as compact binary (.bin) rather than base64 text; and leave out source maps, unused files and duplicates. Never drop a scene, a chapter, a dataset or a feature to fit: if it is still over after these, tell the person which files are largest and stop';

/** A page in the Trash (P0-3) is erased this many days after it was deleted, and the clock erases at most this many a tick. */
export const TRASH_DAYS = 30;
export const TRASH_PURGE_PAGES = 50;
