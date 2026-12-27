/*
 * One string of a work as it is looked up in a translation. The words read from its files, the words heard as it plays
 * and the words on a person's screen all come through here (it is built into the page's own script too), so the same words
 * have the same key wherever they are read: spaces as one, and each number a place ({0}, {1}), so a count that runs is
 * translated once.
 */
export interface Keyed { key: string; nums: string[] }
/** Longer than this is a text file, not a line on a screen. */
const LONGEST = 1200;
const PLACE = /\{(\d+)\}/g;

export function keyOf(text: string): Keyed | null {
  const s = text.normalize('NFC').replace(/[\u00ad\u200b\ufeff]/g, '').replace(/\s+/g, ' ').trim();
  if (!s || s.length > LONGEST || !/\p{L}/u.test(s)) return null;
  const nums: string[] = [];
  // A number inside a name is part of it: H2O, A4, 3D.
  const key = s.replace(/\d+(?:[.,:]\d+)*/g, (n, at: number) => {
    const after = s.slice(at + n.length);
    if (/[A-Za-z_#{]/.test(s[at - 1] ?? '') || /^D(?![a-z])/.test(after)) return n;
    return `{${nums.push(n) - 1}}`;
  });
  return { key, nums };
}

/** The words with this screen's own numbers in their places. */
export const filled = (words: string, nums: readonly string[]): string => words.replace(PLACE, (m, i: string) => nums[Number(i)] ?? m);

/** Whether a translation keeps every number of its string, and names no other. */
export function sameNumbers(key: string, words: string): boolean {
  const of = (s: string): string => [...s.matchAll(PLACE)].map((m) => m[1]!).sort().join();
  return of(key) === of(words);
}
