/*
 * What a page is about and who it is for, given at upload (owner 2026-12-20: "tiffin 카테고리는 mcp로 올릴때 자동으로 태그 달아서
 * 올리게 해주기 … 자체 평가 태그 효과적인 소비층을 노려서 … 카테고리 하나일 필요 없을듯 노출되는 건 하나일 수 있고").
 * The agent that uploads names one category, which is the one shown, and a few tags of its own: what the page is about and
 * who it is for. Where it names none, the category is read from the page's title and subject by plain code. Kept in the
 * page's feat (feat.ts), so the person's device can weigh them against their own signals (web/src/rank.ts): no agent.
 */

/** The categories a page is filed under, one shown on its card; the id is kept, the name is shown. */
export const CATEGORIES = {
  news: 'News', sports: 'Sports', style: 'Style', travel: 'Travel', food: 'Food', science: 'Science',
  tech: 'Tech', money: 'Money', culture: 'Culture', games: 'Games', learning: 'Learning', life: 'Life',
} as const;
export type Category = keyof typeof CATEGORIES;
export const isCategory = (v: unknown): v is Category => typeof v === 'string' && Object.hasOwn(CATEGORIES, v);

/** At most this many tags, and audiences, each this long. */
export const TAGS_MAX = 8, AUDIENCE_MAX = 3, TAG_LEN = 32;

/** Words that point to a category, in English and Korean, for a page whose agent named none. First match wins, in this order. */
const CLUES: [Category, RegExp][] = [
  ['sports', /\b(f1|formula ?1|grand prix|football|soccer|premier league|nba|mlb|baseball|tennis|golf|olympic|race|racing|league|match)\b|축구|야구|경기|리그|레이스|올림픽|선수/i],
  ['style', /\b(fashion|luxury|maison|couture|jewel|watch(es)?|beauty|style|wardrobe|runway)\b|패션|명품|럭셔리|하우스|주얼리|뷰티|브랜드/i],
  ['food', /\b(food|recipe|restaurant|coffee|wine|dish|menu|bakery|chef)\b|음식|맛집|요리|레시피|카페|와인|빵/i],
  ['money', /\b(market|stock|crude|oil|rates?|fx|dollar|price|economy|budget|invest)\b|주식|환율|유가|경제|가격|요금|혜택|지원금/i],
  ['travel', /\b(travel|trip|city|walk|beach|hotel|onsen|hot spring|tour|guide to)\b|여행|산책|바다|온천|코스|동네|지역/i],
  ['science', /\b(space|moon|planet|orbit|nasa|asteroid|quake|earthquake|aurora|climate|co2|physics|chemistry|molecule|meteor|star)\b|우주|달|행성|궤도|지진|오로라|기후|분자|유성|별/i],
  ['tech', /\b(ai|claude|gpt|model|chip|semiconductor|software|code|sdk|api|robot|app)\b|반도체|에이전트|코드|로봇/i],
  ['games', /\b(game|arcade|shooter|parkour|puzzle|play|racer)\b|게임|퍼즐/i],
  ['culture', /\b(art|painting|museum|music|film|movie|book|poem|photo|design|typography)\b|미술|그림|음악|영화|책|사진|디자인/i],
  ['news', /\b(news|today|latest|update|briefing|shipped)\b|뉴스|소식|오늘|업데이트/i],
  ['learning', /\b(learn|lesson|exam|study|how|why|explained)\b|공부|시험|복습|왜|원리/i],
];

/** A category from a page's own words, where its agent named none. */
export function categoryOf(...texts: (string | null | undefined)[]): Category {
  const t = texts.filter(Boolean).join(' ');
  return CLUES.find(([, re]) => re.test(t))?.[0] ?? 'life';
}

const tidy = (v: unknown): string | null => {
  if (typeof v !== 'string') return null;
  const s = v.normalize('NFKC').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, TAG_LEN);
  return s || null;
};
/**
 * An app that read publish_page's tools before tags were asked for sends them as text (staging 12-20, measured: a list
 * came as its JSON, and was lost): a JSON list or words between commas are read as the list.
 */
const asList = (v: unknown): unknown[] => {
  if (Array.isArray(v)) return v;
  if (typeof v !== 'string' || !v.trim()) return [];
  try { const j: unknown = JSON.parse(v); if (Array.isArray(j)) return j; } catch { /* words, not JSON */ }
  return v.split(',');
};
const list = (v: unknown, max: number): string[] => [...new Set(asList(v).map(tidy).filter((s): s is string => Boolean(s)))].slice(0, max);

/** What an upload says about itself: its category (given, or read from its words), its tags and the moment or need it serves. */
export type About = { cat: Category; tags?: string[]; aud?: string[] };
export function aboutOf(b: { category?: unknown; tags?: unknown; audience?: unknown }, title: string, subject?: string | null): About {
  const given0 = list(b.tags, TAGS_MAX), aud = list(b.audience, AUDIENCE_MAX);
  // None given: the tiffin's subject is its one tag, so the page still meets its kin by plain code.
  const tags = given0.length ? given0 : list([subject], 1);
  const given = typeof b.category === 'string' ? b.category.trim().toLowerCase() : '';
  const cat = isCategory(given) ? given : categoryOf(title, subject, tags.join(' '));
  return { cat, ...(tags.length ? { tags } : {}), ...(aud.length ? { aud } : {}) };
}

/** What a page is about, as an agent reads it back (publish_page's answer, tiffin_pages). */
export const aboutLine = (a: About): string => `category: ${a.cat}${a.tags?.length ? `; tags: ${a.tags.join(', ')}` : ''}${a.aud?.length ? `; audience: ${a.aud.join(', ')}` : ''}`;
