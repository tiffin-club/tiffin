/*
 * One string of a work as it is looked up in a translation. The words read from its files, the words heard as it plays
 * and the words on a person's screen all come through here (it is built into the page's own script too), so the same words
 * have the same key wherever they are read: spaces as one, and each number a place ({0}, {1}), so a count that runs is
 * translated once.
 */
import type { Tongue } from './which.js';

export interface Keyed { key: string; nums: string[] }
/** Longer than this is a text file, not a line on a screen. */
const LONGEST = 1200;
const PLACE = /\{(\d+)\}/g;

/*
 * A count is often written with a word for its size, and tongues cut sizes at different places: 100만 is 1 million. The word
 * goes with the number, as one number, and it is written again as the tongue it is read in writes it.
 */
const TENS: Record<string, number> = { 십: 10, 十: 10, 백: 100, 百: 100, 천: 1e3, 千: 1e3 };
const GREAT: Record<string, number> = { 만: 1e4, 万: 1e4, 萬: 1e4, 억: 1e8, 億: 1e8, 亿: 1e8, 조: 1e12, 兆: 1e12, 万亿: 1e12, 萬億: 1e12 };
const SAID: Record<string, number> = { thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12 };
const PART = /( ?)(\d+(?:,\d{3})*(?:\.\d+)?)(?![\d.,:]*\d)([십백천十百千]?)(万亿|萬億|[만억조万萬億亿兆])?/y, ENGLISH = /(\d+(?:,\d{3})*(?:\.\d+)?)[ -](thousand|million|billion|trillion)\b/iy;
const MONEY = /^ ?(?:\d|원|달러|유로|엔|위안|円|元|ドル|ユーロ|ウォン)/, COUNTED = /^ ?(?:명|원|개|人|円|元)/;
/** The count that begins at `at`, and where it ends; null for a number with no such word. */
function sized(s: string, at: number): { end: number; value: number } | null {
  const num = (d: string): number => Number(d.replace(/,/g, ''));
  ENGLISH.lastIndex = at;
  const e = ENGLISH.exec(s);
  if (e) return { end: at + e[0].length, value: num(e[1]!) * SAID[e[2]!.toLowerCase()]! };
  let total = 0, section = 0, great = Infinity, ten = Infinity, end = at;
  for (;;) {
    PART.lastIndex = end;
    const m = PART.exec(s), first = end === at;
    if (!m || (first && m[1])) break;
    const n = num(m[2]!), t = m[3] ? TENS[m[3]]! : 1, g = m[4] ? GREAT[m[4]]! : 1, to = end + m[0].length, after = s.slice(to);
    if (g === 1 && t === 1) { // What is left under the last word: 1억 2,345만 6,789명.
      if (!first && n < Math.min(great, ten) && (!m[1] || m[2]!.includes(',') || COUNTED.test(after))) { section += n; end = to; }
      break;
    }
    // A word that only begins like one, and 만 after a whole amount, where it says "only".
    if (n >= 1e4 || g >= great || (g === 1 && t >= ten) || (g === 1 && first && t < 1e3) || (g === 1e4 && (/^[큼료]/.test(after) || (first && s[at - 1] === '₩' && m[2]!.includes(',')))) || (g === 1e12 && !MONEY.test(after)) || (g === 1 && /^[米克瓦卡赫]/.test(after))) break;
    section += n * t; end = to; ten = t > 1 ? t : ten;
    if (g > 1) { total += section * g; section = 0; great = g; ten = Infinity; }
  }
  return end === at ? null : { end, value: total + section };
}
const SIZES: Partial<Record<Tongue, readonly (readonly [string, number])[]>> = { ko: [['조', 1e12], ['억', 1e8], ['만', 1e4]], ja: [['兆', 1e12], ['億', 1e8], ['万', 1e4]], 'zh-Hans': [['万亿', 1e12], ['亿', 1e8], ['万', 1e4]], 'zh-Hant': [['兆', 1e12], ['億', 1e8], ['萬', 1e4]], en: [[' trillion', 1e12], [' billion', 1e9], [' million', 1e6]] };
/** A number of a string as `to` writes it: as it came, but for a count with a word for its size. */
function written(n: string, to: Tongue): string {
  // Read by itself, a sum of money has lost the word after it.
  const c = sized(n + '원', 0);
  if (!c) return n;
  const of = (v: number): string => v.toLocaleString('en-US', { maximumFractionDigits: 2 });
  for (const [word, size] of SIZES[to] ?? []) { const v = Math.round((c.value / size) * 100) / 100; if (v >= 1 && Math.abs(v * size - c.value) < 0.5) return of(v) + word; }
  return of(c.value);
}

export function keyOf(text: string): Keyed | null {
  const s = text.normalize('NFC').replace(/[\u00ad\u200b\ufeff]/g, '').replace(/\s+/g, ' ').trim();
  if (!s || s.length > LONGEST || !/\p{L}/u.test(s)) return null;
  const nums: string[] = [];
  let key = '', from = 0;
  for (const m of s.matchAll(/\d+(?:[.,:]\d+)*/g)) {
    const at = m.index, end = at + m[0].length;
    // A number inside a name is part of it: H2O, A4, 3D.
    if (at < from || /[A-Za-z_#{]/.test(s[at - 1] ?? '') || /^D(?![a-z])/.test(s.slice(end))) continue;
    const to = sized(s, at)?.end ?? end;
    key += `${s.slice(from, at)}{${nums.push(s.slice(at, to)) - 1}}`; from = to;
  }
  return { key: key + s.slice(from), nums };
}

/** A string as it was read, with its own numbers in it and its spaces as one: a translation that holds for it alone is kept by this. */
export const rawOf = ({ key, nums }: Keyed): string => key.replace(PLACE, (m, i: string) => nums[Number(i)] ?? m);

/**
 * A translation made of a string with its numbers in it, with a place for each again, so that it holds for any other: null
 * where a number is not found in it as it was, for a month or a count is a word in some tongues, or where another one is.
 */
export function placed(words: string, { key, nums }: Keyed, to: Tongue): string | null {
  const digits = (s: string): string => (s.replace(PLACE, ' ').match(/\d+/g) ?? []).sort().join();
  let out = words;
  for (const [i, n] of nums.entries()) {
    const said = [written(n, to), n].find((v) => at(out, v) >= 0);
    if (said === undefined) return null;
    const from = at(out, said), tail = /^[A-Za-zªº]*/, ends = tail.exec(out.slice(from + said.length))![0];
    // 1st and 2nd are not one word with a place in it.
    if (ends && ends !== tail.exec(key.split(`{${i}}`)[1] ?? '')![0]) return null;
    out = `${out.slice(0, from)}{${i}}${out.slice(from + said.length)}`;
  }
  return digits(out) === digits(key) ? out : null;
}
/** Where a number stands in a text by itself, not as a part of a longer one or of a place. */
const at = (s: string, n: string): number => new RegExp(`(?<![\\d{]|\\d[.,:])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\d}]|[.,:]\\d)`).exec(s)?.index ?? -1;

/** The words with this screen's own numbers in their places, as `to` writes them. */
export const filled = (words: string, nums: readonly string[], to: Tongue): string => words.replace(PLACE, (m, i: string) => { const n = nums[Number(i)]; return n === undefined ? m : written(n, to); });

/** Whether a translation keeps every number of its string, and names no other. */
export function sameNumbers(key: string, words: string): boolean {
  const of = (s: string): string => [...s.matchAll(PLACE)].map((m) => m[1]!).sort().join();
  return of(key) === of(words);
}
