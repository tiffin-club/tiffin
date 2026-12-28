/*
 * The tongues a work is translated into, and which of its strings need it for one of them. Told from the letters
 * themselves: many works in Korean say `lang="en"`, or nothing.
 */
export const TONGUES = ['ko', 'en', 'ja', 'zh-Hans', 'zh-Hant', 'es', 'fr', 'de'] as const;
export type Tongue = (typeof TONGUES)[number];
export const isTongue = (v: unknown): v is Tongue => (TONGUES as readonly unknown[]).includes(v);

/** The tongue a language tag asks for (RFC 4647 lookup, Chinese by its script or its place); null for one that is not kept. */
export function tongueOf(tag: string): Tongue | null {
  const [base, ...rest] = tag.toLowerCase().split(/[-_]/);
  if (base === 'zh') return rest.some((r) => r === 'hant' || r === 'tw' || r === 'hk' || r === 'mo') ? 'zh-Hant' : 'zh-Hans';
  return isTongue(base) ? base : null;
}

const HANGUL = /\p{Script=Hangul}/gu, KANA = /[\p{Script=Hiragana}\p{Script=Katakana}]/gu, HAN = /\p{Script=Han}/gu, LATIN = /\p{Script=Latin}/gu;
const has = (s: string, r: RegExp): boolean => s.search(r) >= 0;
const count = (s: string, r: RegExp): number => s.match(r)?.length ?? 0;
/** Letters only one of the two Chinese scripts writes, among the commonest. */
const HANS = /[们这说时对发会学国来过还没样个为从开关门问间东车见长书买卖话语请让谁边进远运动电视听写点热爱]/g, HANT = /[們這說時對發會學國來過還沒樣個為從開關門問間東車見長書買賣話語請讓誰邊進遠運動電視聽寫點熱愛]/g;
/** The small words each Latin tongue cannot do without. */
const SMALL: Record<'en' | 'es' | 'fr' | 'de', RegExp> = {
  en: /\b(?:the|and|of|to|is|in|for|with|your|you|on|it|this|that)\b/gi,
  es: /\b(?:el|los|las|una|que|del|con|por|para|es|en|y|su|más)\b/gi,
  fr: /\b(?:le|les|des|une|est|et|dans|pour|avec|sur|du|qui|vous|pas)\b/gi,
  de: /\b(?:der|die|das|und|ist|für|auf|ein|eine|nicht|von|zu|wir)\b/gi,
};
/** Fewer of them than this say nothing: a name, a licence, a word borrowed. */
const TELLING = 4;

/** What a work speaks: the tongue most of it is in, and the one its Latin letters are in, wherever they stand. */
export interface Speech { main: Tongue; latin: Tongue }
export function speechOf(texts: readonly string[], declared: string | null = null): Speech {
  const all = texts.join('\n'), said = declared ? tongueOf(declared) : null;
  let latin: Tongue = said === 'es' || said === 'fr' || said === 'de' ? said : 'en', best = Math.max(count(all, SMALL[latin]), TELLING - 1);
  for (const [t, r] of Object.entries(SMALL)) { const n = count(all, r); if (n > best) { best = n; latin = t as Tongue; } }
  // A syllable or a character says more than a letter does.
  const kana = count(all, KANA), han = count(all, HAN), n = { ko: count(all, HANGUL) * 2.5, ja: kana ? (kana + han) * 2 : 0, zh: kana ? 0 : han * 3, latin: count(all, LATIN) };
  const most = Math.max(n.ko, n.ja, n.zh, n.latin);
  if (!most) return { main: said ?? latin, latin };
  if (most === n.latin) return { main: latin, latin };
  if (most === n.zh) return { main: said === 'zh-Hant' || count(all, HANT) > count(all, HANS) ? 'zh-Hant' : 'zh-Hans', latin };
  return { main: most === n.ko ? 'ko' : 'ja', latin };
}

/** The tongue a work is taken to be in by its name and its one line, before any of it is read; and by what its html says, where those are in Latin letters. */
export function namedIn(names: readonly string[], declared: string | null = null): Tongue {
  const { main } = speechOf(names);
  return main === 'en' && declared ? tongueOf(declared) ?? main : main;
}
/** The first tongue a browser asks for that is kept here (Accept-Language), as the app takes the device's own (web/src/tongue.ts tongueHere). */
export const tongueWanted = (accept: string | null): Tongue | null => (accept ?? '').split(',').map((t) => tongueOf(t.split(';')[0]!.trim())).find((t) => t !== null) ?? null;

/**
 * Whether a string is to be put into `to`. Where that is the work's own tongue, the labels its maker set in Latin letters, or
 * in Chinese characters beside Korean or Japanese, stand as they are, and only what is in another tongue is put into it.
 */
export function needs(key: string, to: Tongue, speech: Speech): boolean {
  const { main, latin } = speech, latinOnly = isLatin(key);
  // One letter is a key, a note or a grade.
  if (latinOnly && count(key, LATIN) < 2) return false;
  const from = tongueIn(key, speech);
  if (from === to) return false;
  if (to === main) return !latinOnly && (from === 'ko' || from === 'ja' || from === null || main === latin);
  return true;
}
const isLatin = (key: string): boolean => ![KANA, HANGUL, HAN].some((r) => has(key, r)) && !/[^\P{L}\p{Script=Latin}]/u.test(key);
/** The tongue a string of a work is in, by its letters; null where they are of none that is kept. */
export function tongueIn(key: string, { main, latin }: Speech): Tongue | null {
  const chinese = main.startsWith('zh') || main === 'ja' ? main : count(key, HANT) > count(key, HANS) ? 'zh-Hant' : 'zh-Hans';
  return has(key, KANA) ? 'ja' : has(key, HANGUL) ? 'ko' : has(key, HAN) ? chinese : isLatin(key) ? latin : null;
}

/**
 * How translation plays on tiffin, as one platform fact for what agents are told (/mcp/skill, /llms.txt, get_model_guide):
 * what opens it in its viewer's tongue and what stays, never a rule for how a page's code is written (CONTEXT.md Translation).
 */
export const TRANSLATION_FACT = 'a work opens in its viewer\'s language, in every browser, where translations holds its lines in it (publish_page, update_page); in any other, a viewer\'s own browser may translate its DOM text; text in pictures, and what is under [translate="no"] or .notranslate, stays as written';
