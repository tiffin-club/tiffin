import catalog from '../../craft/catalog.json';
import { CODE } from './craft.gen.js';

/*
 * Recipes for making a page, as find_capabilities tells them (kind craft): which of twelve open sources and lists each
 * comes from, its licence, whether the finished page asks nothing of the network, and, where a recipe is code, the code
 * itself, ready to stand in one html file. The list is craft/catalog.json, which the plugin ships as it is; the code is
 * craft/code. Plain code picks from it: no model, no fetch.
 *
 * What is asked is read from the words after "craft:". A recipe's id gives that recipe whole. Only filter words (a stage,
 * a category, "tier a", "offline") give the recipes they fit; a stage alone gives the two to four it begins with, so an
 * agent holds what it needs now and no more. Anything else gives the index, one line a recipe.
 */
export type Recipe = (typeof catalog.recipes)[number] & { lead?: boolean };
export const RECIPES = catalog.recipes as readonly Recipe[];
export const STAGES = Object.keys(catalog.stages);
const CATEGORIES = [...new Set(RECIPES.map((r) => r.category))];

const row = ({ id, tier, stage, category, license, offlineSafe, threeCompat, bundleBudgetKb, whenToUse, avoidWhen }: Recipe) => ({ id, tier, stage, category, license, offlineSafe, threeCompat, bundleBudgetKb, whenToUse, avoidWhen });
const NEXT = 'Ask again with about "craft: <id>" for a recipe whole, with its code; "craft: pre", "craft: build" or "craft: polish" for what that stage begins with; and by category, "tier a" or "offline", alone or together.';

/** The filters the words name, or null where a word is none of them. */
function filtersOf(words: string): { stage?: string; tier?: string; category?: string; offline?: true } | null {
  const out: { stage?: string; tier?: string; category?: string; offline?: true } = {};
  const rest = words.replace(/\btier[\s-]*([abc])\b/, (_, t: string) => { out.tier = t.toUpperCase(); return ''; });
  for (const w of rest.split(/[\s,]+/).filter(Boolean)) {
    if (STAGES.includes(w)) out.stage = w;
    else if (CATEGORIES.includes(w)) out.category = w;
    else if (w === 'offline') out.offline = true;
    else return null;
  }
  return Object.keys(out).length ? out : null;
}

export function craftFor(subject: string) {
  const words = subject.trim().toLowerCase(), one = RECIPES.find((r) => r.id === words);
  if (one) {
    const { lead: _, code, ...recipe } = one;
    return {
      recipe, from: catalog.items.find((i) => i.id === one.item)!,
      ...(one.id === 'touch-effects' ? { ten: catalog.ten } : {}), ...(one.id === 'looks' ? { words: catalog.words } : {}),
      ...(code.length ? { code: Object.fromEntries(code.map((c) => [c, CODE[c]!])), code_how: 'Plain functions for one inline script, each file whole: paste what the page uses and keep its first lines, which are its credit. Change it freely.' } : {}),
    };
  }
  const f = filtersOf(words);
  if (!f) return { how: `Recipes to make a page with, each checked in its own repository; any other way is as welcome. ${NEXT}`, tiers: catalog.tiers, stages: catalog.stages, recipes: RECIPES.map(({ id, stage, tier, whenToUse }) => ({ id, stage, tier, whenToUse })) };
  const fits = RECIPES.filter((r) => (!f.stage || r.stage === f.stage) && (!f.tier || r.tier === f.tier) && (!f.category || r.category === f.category) && (!f.offline || r.offlineSafe));
  const first = f.stage && Object.keys(f).length === 1 ? fits.filter((r) => r.lead) : fits;
  return { how: NEXT, asked: f, recipes: first.map(row), ...(first.length < fits.length ? { also: fits.filter((r) => !r.lead).map((r) => r.id) } : {}) };
}
/** The same in a line, where the whole answer was asked for. */
export const CRAFT_LINE = `Recipes with working code for one html file (music on a recorded piano, played from its score, a touch that lands as a blast or a bolt, a drawn 3D look, effects by drag, springs): ask with about opening "craft:" (or kind craft), then a stage, ${STAGES.join(', ')}, or a recipe's id.`;
