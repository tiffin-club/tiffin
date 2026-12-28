import { levelName, modelName } from './modelname.js';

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
