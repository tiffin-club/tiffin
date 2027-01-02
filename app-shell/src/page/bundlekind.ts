/*
 * What a tiffin of several is, so Mine lays each out at its own pace (web/src/Bundle.tsx): an arena, one subject made by several models
 * or made again from one another; a daily, an issue a day; or a series, parts to be played in order. Told by what the works hold: who
 * made them, what they came of, when they came, and the numbers and days in their names. DOM-free.
 */
export type BundleKind = 'arena' | 'daily' | 'series';
export interface Told { id: string; title: string; made: number; model?: string; from?: string | null }

const DAY = 86_400_000;
/** A name that says it comes by the day. */
const BY_DAY = /(?:^|[^\p{L}])(?:daily|briefs?|briefing)(?:$|[^\p{L}])|데일리|일보|브리프|브리핑/iu;
const DATE = /\b20\d\d[-./]\d{1,2}[-./]\d{1,2}\b/;
const NUMBERED = /(?:^|[^\p{L}\d])(?:part|no\.?|issue|ep(?:isode)?\.?|chapter|vol\.?|day|#|제)\s*\d{1,4}(?!\d)|\d{1,4}\s*(?:호|화|편|장|회|부|일차|권)/iu;
/** The number of an issue, not of a part. */
const ISSUE = /\d{1,4}\s*호|(?:^|[^\p{L}\d])(?:#|no\.?|issue|day)\s*\d{1,4}(?!\d)/iu;
/** A model said in a name, where none was recorded. */
const MODEL = /\b(?:claude|opus|sonnet|haiku|gpt|gemini|grok|llama|qwen|deepseek|kimi|glm|mistral)\b/i;

export function bundleKind(subject: string, works: readonly Told[]): BundleKind {
  const ids = new Set(works.map((w) => w.id)), most = (f: (w: Told) => boolean): boolean => works.filter(f).length * 2 > works.length;
  const made = works.map((w) => w.made).sort((a, b) => a - b), gaps = made.slice(1).map((t, i) => (t - made[i]!) / DAY).sort((a, b) => a - b), gap = gaps[Math.floor(gaps.length / 2)] ?? 0;
  const numbered = most((w) => NUMBERED.test(w.title));
  if (BY_DAY.test(subject) || most((w) => DATE.test(w.title)) || (works.length > 2 && most((w) => ISSUE.test(w.title)) && gaps[0]! > .5 && gap < 1.5)) return 'daily';
  if (numbered) return 'series';
  if (new Set(works.flatMap((w) => w.model ?? [])).size > 1 || works.some((w) => w.from && ids.has(w.from)) || most((w) => MODEL.test(w.title))) return 'arena';
  return 'series';
}
