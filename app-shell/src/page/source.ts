import { MADE_BLOCK } from './meta.js';
import { childHeld } from './report.js';
import { filesAt, type LinkEnv } from './link.js';
import { fileOf } from './paths.js';
import { kindOf, liftInline, rooted, type Row } from './bundle.js';

/*
 * A page read back by its owner's agent, to change it (owner 2026-12-21: an agent could change a page another model made,
 * and had no way to read it). What it reads is what it may send again with update_page: the html as its maker sent it,
 * with its data: pictures as the files tiffin took them out into, so nothing is lost on the way round. In pieces, as one
 * tool answer carries only so much; whole, at source_url, for a code sandbox.
 */

/** The characters one answer carries: about what one tool call of claude.ai can. */
export const PIECE = 40_000;
/** The name `file` takes for the page's data: no file of a page can have it, as a file has an extension. */
export const DATA = 'data';
/**
 * The name `file` takes for the page's shared link, which no list carries (owner 12-22: a chat that saw every page's key
 * in a list gave up checking for a page it had already sent). No file of a page can have it either.
 */
export const LINK = 'link';

type Env = LinkEnv & { DB: D1Database; R2: R2Bucket };
export interface Source {
  title: string; url: string;
  /** Every file it has (a page may have a thousand), each at `filesUrl` and its path. */
  filesUrl: string; files: { path: string; bytes: number }[]; dataChars: number;
  what: string; text: string; from: number; to: number; of: number;
}

/** The page's html as update_page takes it back. */
export async function sourceHtml(r2: R2Bucket, id: string): Promise<string | null> {
  const o = (await r2.get(`pages/${id}/sent.html`)) ?? (await r2.get(`pages/${id}/index.html`));
  // Who made it is said anew by whoever changes it: the block is not handed on (meta.ts MADE_BLOCK).
  return o ? liftInline(rooted(await o.text())).html.replace(MADE_BLOCK, '') : null;
}

const readable = (type: string | null): boolean => !!type && (/^text\//.test(type) || /(?:json|xml|javascript)$/.test(type));

/** One piece of a page's html, of one of its text files, or of its data. The caller has checked whose page it is. */
export async function sourceOf(env: Env, row: Row & { link_gen: number }, origin: string, file?: string, offset = 0): Promise<Source | { error: 'NOT_FOUND' | 'NO_FILE' | 'NOT_TEXT' | 'BAD_OFFSET'; url?: string }> {
  if (await childHeld(env.DB, row.id)) return { error: 'NOT_FOUND' };
  const at = origin + (await filesAt(env, row)), own = `pages/${row.id}/`;
  const data = (await (await env.R2.get(own + 'data.json'))?.text()) ?? 'null';
  let whole: string | null;
  if (!file) whole = await sourceHtml(env.R2, row.id);
  else if (file === DATA) whole = data;
  else {
    const path = fileOf(file), o = path ? await env.R2.get(`${own}assets/${path}`) : null;
    if (!o) return { error: 'NO_FILE' };
    if (!readable(kindOf(path))) return { error: 'NOT_TEXT', url: `${at}assets/${path}` };
    whole = await o.text();
  }
  if (whole === null) return { error: 'NOT_FOUND' };
  if (!Number.isInteger(offset) || offset < 0 || (offset > 0 && offset >= whole.length)) return { error: 'BAD_OFFSET' };
  let to = Math.min(whole.length, offset + PIECE);
  // Never between the two halves of one character.
  if (to < whole.length && /[\ud800-\udbff]/.test(whole[to - 1]!)) to--;
  const files: Source['files'] = [];
  for (let cursor: string | undefined, more = true; more;) {
    const l = await env.R2.list({ prefix: own + 'assets/', ...(cursor ? { cursor } : {}) });
    for (const o of l.objects) { const path = o.key.slice((own + 'assets/').length); files.push({ path, bytes: o.size }); }
    more = l.truncated; cursor = l.truncated ? l.cursor : undefined;
  }
  return { title: row.title, url: at + SOURCE_FILE, filesUrl: `${at}assets/`, files, dataChars: data.length, what: file ?? 'html', text: whole.slice(offset, to), from: offset, to, of: whole.length };
}

/** Where the html is served whole, as text, under the page's own files address (bundle.ts). No file of a page is .html. */
export const SOURCE_FILE = 'source.html';
