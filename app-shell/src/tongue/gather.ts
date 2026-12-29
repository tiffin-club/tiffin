import { strings } from '../make/personal.js';
import { keyOf } from './key.js';

/*
 * The words a work may show, read from its own files with nothing run: the text and the labels of its html, the strings in
 * its scripts that are words for people and not code, and its data. What only playing it shows is heard in C-Side
 * (hear.ts) and joins these. One key each (key.ts), in the order they stand.
 */
const NAMED: Record<string, string> = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", middot: '·', mdash: '—', ndash: '–', hellip: '…', copy: '©', reg: '®', trade: '™', times: '×', rarr: '→', larr: '←', uarr: '↑', darr: '↓', bull: '•', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»', deg: '°', eacute: 'é', egrave: 'è', agrave: 'à', ccedil: 'ç', uuml: 'ü', ouml: 'ö', auml: 'ä', szlig: 'ß', ntilde: 'ñ', thinsp: ' ', ensp: ' ', emsp: ' ', shy: '', zwnj: '' };
const point = (n: number): string => (n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '');
const plain = (s: string): string => s.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|([a-z]{2,8}));/gi, (m, hex?: string, dec?: string, name?: string) =>
  (hex ? point(parseInt(hex, 16)) : dec ? point(Number(dec)) : NAMED[name!.toLowerCase()] ?? m));

/** What a screen or a reader aloud says of an element beside its text. */
const LABELS = /\s(?:placeholder|aria-label|title|alt)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
const UNSEEN = /<!--[\s\S]*?-->|<(script|style|noscript|title)\b[\s\S]*?<\/\1\s*>/gi;
/** The texts of markup, each as the browser makes a text node of it, and its labels. */
export function textsIn(html: string): string[] {
  const out: string[] = [];
  html.replace(UNSEEN, '<i>').split(/(<[a-z!/][^>]*>)/i).forEach((s, i) => {
    if (i % 2 === 0) { if (s.trim()) out.push(plain(s)); return; }
    for (const m of s.matchAll(LABELS)) if ((m[1] ?? m[2])!.trim()) out.push(plain((m[1] ?? m[2])!));
  });
  return out;
}

const OTHER_LETTERS = /[^\P{L}\p{Script=Latin}]/u;
const SHADER = /\bgl_[A-Z]|\bvoid\s+main\b|=>|\bfunction\s*\w*\s*\(/;
const CODE = /[{}<>;=\\|`$^~*]|\/\/|::|\w\(|\w\.\w|_|^[#.@\-/%&]|\p{Ll}\p{Lu}/u;
const TERMS = /\b(?:function|return|undefined|null|nan|px|rgba?|webkit|https?|var|const|uniform|sampler\w*|webgl\w*|shader|texture|attribute|buffer|mesh|geometry|matrix|vertex|renderer)\b|THREE|GSAP/i;
/** Whether a string in a script is words for a person: any in letters no code is written in; in Latin letters, a name or a sentence. */
export function spoken(s: string): boolean {
  if (OTHER_LETTERS.test(s)) return !SHADER.test(s);
  if (CODE.test(s) || TERMS.test(s)) return false;
  const words = s.match(/\p{L}[\p{L}'’]*/gu) ?? [];
  if (!words.some((w) => w.length > 1)) return false;
  const capital = /^\P{L}*\p{Lu}/u.test(s);
  return words.length === 1 ? capital && s.trim().length > 2 : capital || words.length > 3 || /[.!?…,:]$/.test(s.trim());
}

const cooked = (s: string): string => s.replace(/\\(?:u\{([0-9a-f]{1,6})\}|u([0-9a-f]{4})|x([0-9a-f]{2})|(\r?\n)|([\s\S]))/gi, (_, a?: string, b?: string, c?: string, line?: string, one?: string) =>
  (a ?? b ?? c ? point(parseInt((a ?? b ?? c)!, 16)) : line ? '' : one === 'n' ? '\n' : /[tr]/.test(one!) ? ' ' : one!));
/** The lines of a string that breaks into more: a page sets each apart (a <br>, an element, a line of a canvas). */
const eachLine = (s: string): string[] => (/\S[^\S\n]*\n\s*\S/.test(s) ? s.split('\n').map((l) => l.trim()).filter((l) => /\p{L}/u.test(l)) : [s]);
/** The words in a script. Where a template takes a value, a number is what most often goes there. */
export function wordsInScript(js: string): string[] {
  return strings(js, '0').said.sort((a, b) => a.at - b.at).flatMap(({ s }) => (/\p{L}/u.test(s) ? (/<[a-z][^>]*>/i.test(s) ? textsIn(cooked(s)).filter(spoken) : [cooked(s)].filter(spoken).flatMap(eachLine)) : []));
}

function wordsInData(v: unknown, out: string[] = []): string[] {
  if (typeof v === 'string') { if (/<[a-z][^>]*>/i.test(v)) out.push(...textsIn(v).filter(spoken)); else if (spoken(v)) out.push(...eachLine(v)); }
  else if (v && typeof v === 'object') for (const x of Object.values(v)) wordsInData(x, out);
  return out;
}

/** A library's own file: its strings are for whoever writes code with it. */
const LIBRARY = /(?:^|[/.-])(?:three|gsap|pixi|d3|react|vue|lodash|tone|howler|matter|cannon|rapier|draco|babylon|p5|chart|lottie|swiper|jquery|ammo|basis)(?:[.-][\w.]*)?\.m?js$/i;
export interface Source { html: string; data?: unknown; files: readonly { name: string; text: string }[] }
/** Its words by where they stand: `shown` in its html, and `carried` by its scripts and its data, which it may show. */
export function wordsIn({ html, data, files }: Source): { shown: string[]; carried: string[] } {
  const carried: string[] = [];
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    if (/\bsrc\s*=|importmap/i.test(m[1]!)) continue;
    if (/type\s*=\s*["']?application\/(?:ld\+)?json/i.test(m[1]!)) { try { wordsInData(JSON.parse(m[2]!), carried); } catch { /* not JSON after all */ } continue; }
    carried.push(...wordsInScript(m[2]!));
  }
  if (data !== undefined && data !== null) wordsInData(data, carried);
  for (const f of files) {
    if (/\.json$/i.test(f.name)) { try { wordsInData(JSON.parse(f.text), carried); } catch { /* not JSON after all */ } }
    else if (!LIBRARY.test(f.name)) carried.push(...wordsInScript(f.text));
  }
  // A letter alone in its element in a row of them is a part of a line, which no file holds whole: playing it tells it (linesOf).
  const shown = textsIn(html.replace(/^[\s\S]*?<body\b[^>]*>/i, '')), alone = (s: string | undefined): boolean => s !== undefined && [...s.trim()].length === 1;
  return { shown: shown.filter((s, i) => !(alone(s) && (alone(shown[i - 1]) || alone(shown[i + 1])))), carried };
}

const close = (s: string): string => s.replace(/\s+/g, '');
/** A line of so few letters may be as many words: the days of a week. */
const FEW = 7;
/**
 * What was heard, with each line that stood one letter to an element (hear.ts LINE) as what it is: a line the work's files
 * hold whole is known already, a longer one is a line of its own, and a few letters that make none are each a word.
 */
export function linesOf(heard: readonly string[], known: readonly string[], line: string): string[] {
  const whole = new Set([...known, ...heard].filter((s) => !s.startsWith(line)).map(close));
  return heard.flatMap((s) => { if (!s.startsWith(line)) return [s]; const l = s.slice(line.length), of = [...l]; return whole.has(close(l)) ? [] : of.length > FEW ? [l] : of; });
}

/** The most strings and letters of one work that are translated: what it shows goes before what it only carries. */
export const MOST_STRINGS = 1500, MOST_LETTERS = 24_000;
/** Each string once by its key, those that come first kept first; and the numbers it was first seen with, where a template's 0 is none. */
export function keysOf(...lists: readonly (readonly string[])[]): { keys: string[]; nums: Record<string, string[]> } {
  const out = new Set<string>(), nums: Record<string, string[]> = {};
  let letters = 0;
  for (const s of lists.flat()) {
    const k = keyOf(s);
    if (!k) continue;
    if (!out.has(k.key)) {
      if (out.size >= MOST_STRINGS || (letters += k.key.length) > MOST_LETTERS) break;
      out.add(k.key);
    }
    if (!nums[k.key] && k.nums.some((n) => !/^0\D*$/.test(n))) nums[k.key] = k.nums;
  }
  return { keys: [...out], nums };
}
