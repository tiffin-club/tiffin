import { ask, Stopped, type Rails } from '../model/ask.js';
import type { Part } from '../safety/outside.js';
import { quoted } from '../safety/outside.js';
import type { Step } from '../run/runs.js';
import { callsIn, TOOLS, MAX_CALLS, type Call } from './tools.js';

/*
 * The lens (CONTEXT.md): before a page is made, a cheap call names the expert that subject needs, finds what that
 * expert must check first, and says the one judgement the page serves and what to leave out. The expert is the model's
 * own words, never one of a list, so a subject nobody listed still gets its expert. What the lens says is model-written
 * and read from the web: it goes to the page's call as material under its own name, never into instructions and never
 * as the person's words. No lens (the call failed, or answered with nothing usable) is a page made as it was before.
 */
export interface Check { fact: string; found: string | null }
export interface Lens { expert: string; judge: string; drop: string; check: Check[]; tools: Call[] }

/** What the lens call is told: a constant of this repository. */
export const LENS = [
  'You are the lens for one page. Before the page is made, you choose the expert who would make it best and find what that expert must know first. You do not write the page.',
  'The material holds the page\'s brief ("brief"), the tiffin it goes in ("tiffin") and the talk so far ("talk"). Do five things, in this order.',
  '1. Name the expert this subject needs, in a few words, as you would introduce them (a pace coach, an industry analyst, a mobility planner). Invent the expert that fits; there is no list to choose from. Where the tiffin already has an expert ("tiffin" says "Its expert"), that is the expert: name it as given.',
  '2. Name up to four facts that expert must check before judging, the ones that decide the matter and change with time (weather, travel time, a price, a schedule, an official announcement). Search the web for each now.',
  '3. From what you found, write the one judgement this person most needs now, in one sentence, and in one line what that expert would leave out.',
  `4. tiffin itself can read these for you, exact and live: ${Object.entries(TOOLS).map(([name, t]) => `${name} (${t.about})`).join('; ')}. For each that decides the matter, name it with the place, as its usual name in English; at most ${MAX_CALLS}, none where none matters.`,
  '5. Answer with JSON only, in the language of the talk: {"expert": "…", "check": [{"fact": "…", "found": "what you read, or null"}], "tools": [{"tool": "…", "place": "…"}], "judge": "…", "drop": "…"}. Fill "found" only from what you read; where you found nothing it is null. Never make up a fact, figure, name or source.',
].join('\n');

const line = (v: unknown, n: number): string => quoted(v, n);

/** The lens in a model's answer: its JSON with an expert and a judgement, or null. */
export function lensIn(answer: string): Lens | null {
  const open = answer.indexOf('{'), close = answer.lastIndexOf('}');
  if (open < 0 || close < open) return null;
  let j: { expert?: unknown; judge?: unknown; drop?: unknown; check?: unknown; tools?: unknown };
  try { j = JSON.parse(answer.slice(open, close + 1)); } catch { return null; }
  const expert = line(j.expert, 60), judge = line(j.judge, 300);
  if (!expert || !judge) return null;
  const check = (Array.isArray(j.check) ? j.check : []).slice(0, 4).flatMap((c: { fact?: unknown; found?: unknown } | null) => {
    const fact = line(c?.fact, 120), found = line(c?.found, 300);
    return fact ? [{ fact, found: found && found !== 'null' ? found : null }] : [];
  });
  return { expert, judge, drop: line(j.drop, 200), check, tools: callsIn(j.tools) };
}

/** The lens as the page's call reads it. */
export const lensPart = (l: Lens): Part => ({
  name: 'lens',
  text: [`Expert: ${l.expert}`, `Judgement: ${l.judge}`, ...(l.drop ? [`Leave out: ${l.drop}`] : []), ...l.check.map((c) => `Checked: ${c.fact} — ${c.found ?? 'not found'}`)].join('\n'),
});

/** The lens for a page; null where there is none, 'STOPPED' where the person stopped the run meanwhile. */
export async function lensFor(rails: Rails, tell: (s: Step) => void, brief: string, tiffin: string, talk: string): Promise<Lens | null | 'STOPPED'> {
  try {
    const out = await ask(rails, { tier: 'scout', search: true, json: true, system: LENS, maxTokens: 900, own: ['brief', 'talk'], user: [{ name: 'brief', text: brief }, { name: 'tiffin', text: tiffin }, { name: 'talk', text: talk || 'none' }] }, tell);
    return lensIn(out.text);
  } catch (e) {
    return e instanceof Stopped ? 'STOPPED' : null;
  }
}
