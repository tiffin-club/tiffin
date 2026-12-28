import { nameOf } from './madeby.js';
import { levelName, modelName } from './modelname.js';

/** What a version was made with: the model that made it, at the level it thought at, and then every other the page was made with.
 *  Where nobody said which it was, the one there is, or only the app that sent it. */
export function madeBy(by: { source?: string; models: readonly string[]; thinking?: readonly (string | null)[] } | null | undefined, now?: { model?: string; thinking?: string; app?: string }): ReturnType<typeof modelsOf> {
  const all = modelsOf(by), said = now?.model ? modelsOf({ models: [now.model], thinking: [now.thinking ?? null] })[0] : undefined;
  if (!said) { if (all.length === 1 && !now?.app) return [{ ...all[0]!, levels: all[0]!.levels.slice(0, 1) }, ...(all[0]!.levels.length > 1 ? [{ ...all[0]!, levels: all[0]!.levels.slice(1) }] : [])]; const app = now?.app ?? (all.length ? by?.source : undefined); return app ? [{ app, name: nameOf(app), levels: [] }, ...all] : all; }
  return [said, ...all.map((m) => (m.name === said.name ? { ...m, levels: m.levels.filter((l) => !said.levels.includes(l)) } : m)).filter((m) => m.name !== said.name || m.levels.length)];
}
/** Its models by name, each once, with the levels it thought at. */
export function modelsOf(by: { models: readonly string[]; thinking?: readonly (string | null)[] } | null | undefined): { app: string; name: string; levels: string[] }[] {
  const m = new Map<string, { app: string; name: string; levels: string[] }>();
  by?.models.forEach((said, i) => {
    const name = modelName(said); if (!name) return;
    const e = m.get(name) ?? m.set(name, { app: name.split(/[\s-]/)[0]!, name, levels: [] }).get(name)!, l = by.thinking?.[i];
    if (l && !/^unknown$/i.test(l) && !e.levels.includes(levelName(l))) e.levels.push(levelName(l));
  });
  return [...m.values()];
}
