import { nextFile, nextOf } from './next.js';
import { fileOf } from './paths.js';
import { base64Of, kindOf, type Row } from './bundle.js';
import { readable, sourceHtml, versionText } from './source.js';
import { latest, versionOf } from './versions.js';
import { plain } from '../safety/outside.js';

/*
 * A small change sent as itself, not as the whole page again: words that stand once in the page's html or in one of its text
 * files, and what stands there instead. An app reads only the part it needs (`finds`), so a word changed costs what a word
 * costs. The change is put into the page as get_page_source reads it, and goes on from there as a whole page sent would: as the
 * page's next version, or as a page of its own made from it.
 */
export const EDITS_MOST = 40, FINDS_MOST = 5;
const NEAR = 400, SHOWN = 12;
export interface Edit { file?: string; find: string; put: string }

/** `edits` as given, or null where it is not a list of them. */
export function editsOf(v: unknown): Edit[] | null {
  if (!Array.isArray(v) || !v.length || v.length > EDITS_MOST) return null;
  const all = v.map((e: Record<string, unknown> | null) => (e && typeof e === 'object' && typeof e.find === 'string' && e.find && typeof e.put === 'string' && (e.file === undefined || typeof e.file === 'string') ? { find: e.find, put: e.put, ...(e.file ? { file: e.file } : {}) } : null));
  return all.every((e) => e !== null) ? all : null;
}

const times = (whole: string, words: string): number => { let n = 0; for (let i = whole.indexOf(words); i >= 0; i = whole.indexOf(words, i + 1)) n++; return n; };

/** A text with one edit in it, in the one place its words stand. Or why not, in words for the app. */
export function placed(whole: string, e: Edit, at: string): { text: string } | { refused: string } {
  const n = times(whole, e.find);
  return n === 1 ? { text: whole.replace(e.find, () => e.put) } : { refused: `${at}: its find ${n ? `stands ${n} times there. Take in more of what is around it, so it stands once` : 'is not there, letter for letter. get_page_source with find reads that part as it is now'}. Nothing is changed.` };
}

type Env = { DB: D1Database; R2: R2Bucket };
/** The page with the edits in it: its html, and the files they changed. Or why not, in words for the app; then nothing is changed. */
export async function edited(env: Env, row: Row, edits: Edit[], /** The version they were made upon, where that is not the page as it is now. */ from: number | null = null, /** Somebody else's work, as its app reads it (source.ts studyOf): what plays, never a change that waits. */ theirs = false): Promise<{ html: string; assets: { name: string; base64: string }[] } | { refused: string }> {
  const next = from === null && !theirs ? (await nextOf(env.DB, row.id))?.name ?? null : null, then = from === null ? null : await versionOf(env.DB, row.id, from), now = then && await latest(env.DB, row.id);
  const as = (t: string | null): string | null => (theirs && t !== null ? plain(t) : t), read = async (file?: string): Promise<string | null> => as(await kept(file)), kept = async (file?: string): Promise<string | null> => {
    if (then && now) return versionText(env.R2, row.id, then, now, file);
    if (!file) return sourceHtml(env.R2, row.id, next);
    return (await (await nextFile(env.R2, row.id, next, `assets/${file}`))?.text()) ?? null;
  };
  const html = await read();
  if (html === null || (from !== null && !then)) return { refused: 'That page cannot be read to change a part of it: send its whole html.' };
  const texts = new Map<string, string>([['', html]]);
  for (const [i, e] of edits.entries()) {
    const file = e.file ? fileOf(e.file) : '', at = `Edit ${i + 1}${file ? ` (${file})` : ''}`;
    if (file === null || (file && !readable(kindOf(file)))) return { refused: `${at}: edits change the page's html and its text files, by their path. Nothing is changed.` };
    if (!texts.has(file)) { const t = await read(file); if (t === null) return { refused: `${at}: the page has no file of that path. Nothing is changed.` }; texts.set(file, t); }
    const now = placed(texts.get(file)!, e, at); if ('refused' in now) return now;
    texts.set(file, now.text);
  }
  return { html: texts.get('')!, assets: [...texts].filter(([f]) => f).map(([name, t]) => ({ name, base64: base64Of(new TextEncoder().encode(t)) })) };
}

/** The parts of a text that hold the words looked for, each with what is around it; parts that meet are one. */
export function finds(whole: string, words: readonly string[]): { at: string; more: number; none: string[] } {
  const low = whole.toLowerCase(), hits: [number, number][] = [], none: string[] = [];
  // Letters whose lower case is of another length would put every place after them out.
  const text = low.length === whole.length ? low : whole;
  for (const w of words) {
    const look = text === low ? w.toLowerCase() : w; let i = text.indexOf(look);
    if (i < 0) none.push(w);
    for (; i >= 0; i = text.indexOf(look, i + look.length)) hits.push([Math.max(0, i - NEAR), Math.min(whole.length, i + look.length + NEAR)]);
  }
  const parts: [number, number][] = [];
  for (const [a, b] of hits.sort((x, y) => x[0] - y[0])) { const last = parts.at(-1); if (last && a <= last[1]) last[1] = Math.max(last[1], b); else parts.push([a, b]); }
  return { at: parts.slice(0, SHOWN).map(([a, b]) => `[${a} to ${b}]\n${whole.slice(a, b)}`).join('\n\n'), more: Math.max(0, parts.length - SHOWN), none };
}

/** Of a page's text, only the parts that hold the words looked for, and what is said of them. */
export function lookedFor(s: { what: string; text: string; of: number }, words: readonly string[]): { said: string; at: string } {
  const f = finds(s.text, words);
  return { said: `${s.what}, ${s.of} characters in all: the parts that hold what you look for.${f.more ? ` ${f.more} more hold it: look for something rarer.` : ''}${f.none.length ? ` Not there: ${f.none.map((w) => JSON.stringify(w)).join(', ')}.` : ''}`, at: f.at };
}
