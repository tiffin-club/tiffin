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
