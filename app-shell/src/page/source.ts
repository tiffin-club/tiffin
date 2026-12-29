import { plain } from '../safety/outside.js';
import { MADE_BLOCK } from './meta.js';
import { childHeld } from './report.js';
import { filesAt, sourceKey, type LinkEnv } from './link.js';
import { nextFile, nextFiles, nextOf } from './next.js';
import { fileOf } from './paths.js';
import { kindOf, liftInline, rooted, type Row } from './bundle.js';
import { bytesOf, type Version } from './versions.js';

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
/** The name `file` takes for what the page says line by line, and its words in other tongues (src/tongue/sent.ts). */
export const TRANSLATIONS = 'translations';

type Env = LinkEnv & { DB: D1Database; R2: R2Bucket };
export interface Source {
  title: string; /** Its html whole, by a key of its own; null without the secret that signs one. */ url: string | null;
  /** Every file it has (a page may have a thousand), each at `filesUrl` and its path. */
  filesUrl: string; files: { path: string; bytes: number }[]; dataChars: number;
  what: string; text: string; from: number; to: number; of: number;
}

// Who made it is said anew by whoever changes it: the block is not handed on (meta.ts MADE_BLOCK).
const handed = (html: string): string => liftInline(rooted(html)).html.replace(MADE_BLOCK, '');

/** The page's html as update_page takes it back. */
export async function sourceHtml(r2: R2Bucket, id: string, next: string | null = null): Promise<string | null> {
  const o = (await nextFile(r2, id, next, 'sent.html')) ?? (await nextFile(r2, id, next, 'index.html'));
  return o ? handed(await o.text()) : null;
}

export const readable = (type: string | null): boolean => !!type && (/^text\//.test(type) || /(?:json|xml|javascript)$/.test(type));

/** All of it as one piece, for a part to be looked for in. */
export const wholeOf = (whole: string): { text: string; from: number; to: number; of: number } => ({ text: whole, from: 0, to: whole.length, of: whole.length });

/** From `offset`, what one answer carries, never cut between the two halves of one character; null past the end. */
export function pieceOf(whole: string, offset: number): { text: string; from: number; to: number; of: number } | null {
  if (!Number.isInteger(offset) || offset < 0 || (offset > 0 && offset >= whole.length)) return null;
  let to = Math.min(whole.length, offset + PIECE);
  if (to < whole.length && /[\ud800-\udbff]/.test(whole[to - 1]!)) to--;
  return { text: whole.slice(offset, to), from: offset, to, of: whole.length };
}

/**
 * Another maker's page, as it plays: its html or one of its text files, with the paths of the rest. Never its data, its
 * brief, a change of it that waits, or an address of its files. The caller has checked that its maker allows it (remix.ts).
 */
export async function studyOf(r2: R2Bucket, id: string, file?: string, offset = 0, piece: typeof pieceOf = pieceOf): Promise<Pick<Source, 'files' | 'what' | 'text' | 'from' | 'to' | 'of'> | { error: 'NOT_FOUND' | 'NO_FILE' | 'NOT_TEXT' | 'BAD_OFFSET' }> {
  const path = file ? fileOf(file) : null, o = path ? await nextFile(r2, id, null, `assets/${path}`) : null;
  if (file && !o) return { error: 'NO_FILE' };
  if (file && !readable(kindOf(path!))) return { error: 'NOT_TEXT' };
  const whole = o ? await o.text() : await sourceHtml(r2, id);
  if (whole === null) return { error: 'NOT_FOUND' };
  const part = piece(plain(whole), offset);
  return part ? { files: await nextFiles(r2, id, null), what: file ?? 'html', ...part } : { error: 'BAD_OFFSET' };
}

/** One piece of a page's html, of one of its text files, or of its data. The caller has checked whose page it is. */
export async function sourceOf(env: Env, row: Row & { link_gen: number }, origin: string, file?: string, offset = 0, /** The piece an answer carries; all of it where a part is looked for. */ piece: typeof pieceOf = pieceOf): Promise<Source | { error: 'NOT_FOUND' | 'NO_FILE' | 'NOT_TEXT' | 'BAD_OFFSET'; url?: string }> {
  if (await childHeld(env.DB, row.id)) return { error: 'NOT_FOUND' };
  // A change that waits for its look, or did not pass, is what the next change is made upon (src/page/next.ts).
  const next = (await nextOf(env.DB, row.id))?.name ?? null;
  const at = origin + (await filesAt(env, row)) + (next ? `~n${next}/` : '');
  const data = (await (await nextFile(env.R2, row.id, next, 'data.json'))?.text()) ?? 'null';
  let whole: string | null;
  if (!file) whole = await sourceHtml(env.R2, row.id, next);
  else if (file === DATA) whole = data;
  else {
    const path = fileOf(file), o = path ? await nextFile(env.R2, row.id, next, `assets/${path}`) : null;
    if (!o) return { error: 'NO_FILE' };
    if (!readable(kindOf(path))) return { error: 'NOT_TEXT', url: `${at}assets/${path}` };
    whole = await o.text();
  }
  if (whole === null) return { error: 'NOT_FOUND' };
  const part = piece(whole, offset);
  if (!part) return { error: 'BAD_OFFSET' };
  const [files, k] = await Promise.all([nextFiles(env.R2, row.id, next), sourceKey(env, row)]);
  return { title: row.title, url: k && `${at}${SOURCE_FILE}?s=${k}`, filesUrl: `${at}assets/`, files, dataChars: data.length, what: file ?? 'html', ...part };
}

/**
 * The same of one version (node.ts), from what its history keeps: its html, a text file or its data as they then were, and
 * which of its files are the page's still. No address serves it: only the page as it is now has one.
 */
export async function versionSource(env: Env, id: string, v: Version, now: Version, file?: string, offset = 0, piece: typeof pieceOf = pieceOf): Promise<Pick<Source, 'what' | 'text' | 'from' | 'to' | 'of'> & { files: { path: string; same: boolean }[] } | { error: 'NOT_FOUND' | 'NO_FILE' | 'NOT_TEXT' | 'BAD_OFFSET' | 'VERSION_GONE' }> {
  if (await childHeld(env.DB, id)) return { error: 'NOT_FOUND' };
  const path = file && file !== DATA ? fileOf(file) : null, named = path ? v.files[path] : undefined;
  if (file && file !== DATA && !named) return { error: 'NO_FILE' };
  if (named && !readable(kindOf(path!))) return { error: 'NOT_TEXT' };
  const o = named ? await bytesOf(env.R2, id, `assets/${path}`, named, now)
    : file ? v.data && await env.R2.get(`pages/${id}/data/${v.data}.json`)
    : await bytesOf(env.R2, id, v.sent ? 'sent.html' : 'index.html', v.sent ?? v.html, now);
  if (!o && !(file === DATA && !v.data)) return { error: 'VERSION_GONE' };
  const read = o ? new TextDecoder().decode(await o.arrayBuffer()) : 'null', part = piece(file ? read : handed(read), offset);
  return part ? { files: Object.entries(v.files).map(([p, f]) => ({ path: p, same: now.files[p] === f })), what: file ?? 'html', ...part } : { error: 'BAD_OFFSET' };
}

/** The html or a text file of one version, whole; null where it is no longer kept. */
export async function versionText(r2: R2Bucket, id: string, v: Version, now: Version, file?: string): Promise<string | null> {
  const named = file ? v.files[file] : v.sent ?? v.html, o = named ? await bytesOf(r2, id, file ? `assets/${file}` : v.sent ? 'sent.html' : 'index.html', named, now) : null;
  return o && ((t) => (file ? t : handed(t)))(new TextDecoder().decode(await o.arrayBuffer()));
}

/** Where the html is served whole, as text, under the page's own files address, with its key (link.ts sourceKey, bundle.ts). No file of a page is .html. */
export const SOURCE_FILE = 'source.html';
