/*
 * What is said of each work in a tiffin laid out (Bundle.tsx): what they all begin with is said once, over them, and each says what is its
 * own, its number first. No DOM.
 */
export interface Named { /** As its name writes it: "2호", "Part 2". */ n?: string; name: string }

const EDGE = /[\s\-–—·:|,.()[\]/]/;
const TRIM = /^[\s\-–—·:|,./]+/;
const NUMBER = /^((?:part|no\.?|issue|ep(?:isode)?\.?|chapter|vol\.?|day|#|제)?\s*\d{1,4}\s*(?:호|화|편|장|회|부|일차|권)?)(?=$|[\s\-–—·:|,.])/i;

/** How much of the front of every title is the same, cut back to where a word ends. */
function shared(titles: readonly string[]): number {
  const [a = '', ...rest] = titles;
  let k = 0; while (k < a.length && rest.every((t) => t[k] === a[k])) k++;
  const ends = (i: number): boolean => i === 0 || titles.every((t) => i >= t.length || EDGE.test(t[i]!) || EDGE.test(t[i - 1]!));
  while (k > 0 && !ends(k)) k--;
  return k;
}

/** The titles of one tiffin, `subject` its name. One with nothing of its own left, or the same as another's, is said whole. */
export function namesIn(titles: readonly string[], subject = ''): Named[] {
  const k = titles.length > 1 ? shared(titles) : 0, under = (t: string): string => (subject && t.startsWith(subject) && (t.length === subject.length || EDGE.test(t[subject.length]!)) ? t.slice(subject.length) : t);
  const own = titles.map((t): Named => {
    const rest = (k ? t.slice(k) : under(t)).replace(TRIM, ''), m = NUMBER.exec(rest), name = m ? rest.slice(m[0].length).replace(TRIM, '') : rest;
    return m ? { n: m[1]!.trim(), name } : { name };
  });
  const key = (x: Named): string => `${x.n ?? ''}|${x.name}`, many = (x: Named): boolean => own.filter((o) => key(o) === key(x)).length > 1;
  return own.map((x, i) => ((!x.n && !x.name) || many(x) ? { name: titles[i]! } : x));
}

/** The one in front of an arena: what people liked most, and of those liked alike the latest. `works` first to latest. */
export const foremost = (works: readonly { likes?: number }[]): number => works.reduce((best, w, i) => ((w.likes ?? 0) >= (works[best]?.likes ?? 0) ? i : best), 0);
