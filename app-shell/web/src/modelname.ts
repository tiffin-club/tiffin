/*
 * How a model is named to people (CONTEXT.md, Made with), wherever one is: in a page's Details and in its owner's menu.
 * An agent reports its model as it likes, an id or a name, and one model read as two: here it is one, by the name its
 * provider gives it. Known by the shape of an id and never by a list of models, so a new one is named the day it comes
 * out; a shape not known here is shown as its agent said it.
 */
const FAMILY: Record<string, string> = { claude: 'Claude', gemini: 'Gemini', grok: 'Grok', gpt: 'GPT' };
/** What an agent says when it names its app, or nothing: no model. */
const NO_MODEL = /^(claude|chatgpt|gpt|gemini|grok|unknown|none)$/i;
const cap = (w: string): string => w.charAt(0).toUpperCase() + w.slice(1);

/** One model's name, or null where what was said names none. */
export function modelName(said: string): string | null {
  // A setting it ran with, in brackets, is no part of its name: "[1m]", "(1M context)".
  const s = said.replace(/\s*[[(][^\])]*[\])]\s*$/, '').trim();
  if (!s || NO_MODEL.test(s)) return null;
  if (/\s/.test(s)) return s;
  // Where it was served from, and which build: "anthropic/", "us.anthropic.", ":free", "-v1:0", a date, "-latest".
  const id = s.replace(/^.*\//, '').replace(/^(?:[a-z]+\.)+(?=[a-z])/, '').replace(/[:@].*$/, '').replace(/-v\d+$/, '').replace(/-(?:20\d{6}|20\d\d-\d\d-\d\d|latest)$/, '');
  const [head = '', ...rest] = id.split('-');
  const family = FAMILY[head.toLowerCase()];
  if (!family) return id || s;
  if (!rest.length) return null;
  // A version's numbers are one: 5-6 is 5.6.
  const words = rest.join('-').replace(/(?<![\w.])(\d{1,2})-(\d{1,2})(?![\w.])/g, '$1.$2').split('-');
  if (family !== 'GPT') return [family, ...words.map(cap)].join(' ');
  // OpenAI joins the version, and Codex, by a hyphen, and writes its small sizes small.
  return `GPT-${words[0]}` + words.slice(1).map((w) => (/^codex$/i.test(w) ? '-Codex' : ' ' + (/^(mini|nano)$/i.test(w) ? w.toLowerCase() : cap(w)))).join('');
}

/** A thinking level as a reader reads it. */
export const levelName = (said: string): string => (/^x[- ]?high$/i.test(said) ? 'Extra high' : cap(said));

/** An AI as it said it runs, beside its own mark, where there is little room: "Claude Opus 5.6 · Medium". Null where it named no model. */
export function runsOn(model: string | undefined, thinking?: string): string | null {
  const name = model ? modelName(model) : null;
  return name && [name, ...(thinking ? [levelName(thinking)] : [])].join(' · ');
}

/**
 * What a page was made with: each model by name, once, the one that made it first, with the thinking level said with it
 * ("Claude Opus 5.6 · Thinking High"). What its agent did not know, or did not say, is not shown.
 */
export function madeWith(models: readonly string[], thinking: readonly (string | null)[] = []): string[] {
  const by = new Map<string, Set<string>>();
  models.forEach((m, i) => {
    const name = modelName(m);
    if (name === null) return;
    const levels = by.get(name) ?? by.set(name, new Set()).get(name)!;
    if (thinking[i] && !/^unknown$/i.test(thinking[i]!)) levels.add(levelName(thinking[i]!));
  });
  return [...by].map(([name, levels]) => (levels.size ? `${name} · Thinking ${[...levels].join(', ')}` : name));
}
