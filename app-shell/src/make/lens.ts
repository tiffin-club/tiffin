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
/** How a page is built, as the lens names it: the heart of the page, one of a closed set (src/make/stacks.ts holds what each is built with). */
export const STACKS = ['threejs', 'chart', 'canvas', 'editorial', 'commerce'] as const;
export type Stack = (typeof STACKS)[number];
/** What the front is built as: the heart of the first eight seconds. */
export const FRONT_MOTIONS = ['threejs', 'canvas2d', 'editorial'] as const;
export type FrontMotion = (typeof FRONT_MOTIONS)[number];
/** What kind of sound a page may have made for it. */
export const SOUNDS = ['tts', 'sfx'] as const;
export type SoundKind = (typeof SOUNDS)[number];
/** `use` is true only with a kind and a script: a sound that is not fully named is no sound. */
export interface Audio { use: boolean; kind?: SoundKind; script?: string }
/** The plan of a page as a marketer who builds would make it: what the front is, whether it has a sound, what the back works like. */
export interface Scenario { frontMotion: FrontMotion; audio: Audio; backApp: string }
/** The most stacks a page's guides are made of. */
export const STACKS_AT_MOST = 2;
/**
 * Everything but the expert and the judgement is optional: a lens that names none is a page made as it was before.
 * `strategy`: the hook and concept that deliver the subject most attractively; `scenario`: the front, the sound, the
 * back; `stack`: up to two techniques the scenario needs built; `spec`: what to make, in plain sentences.
 */
export interface Lens { expert: string; judge: string; drop: string; check: Check[]; tools: Call[]; strategy?: string; scenario?: Scenario; stack?: Stack[]; spec?: string }

/** What the lens call is told: a constant of this repository. */
export const LENS = [
  'You are the lens for one page. Before the page is made, you choose the expert who would make it best and find what that expert must know first. You do not write the page.',
  'The material holds the page\'s brief ("brief"), the tiffin it goes in ("tiffin") and the talk so far ("talk"). Do six things, in this order.',
  '1. Name the expert this subject needs, in a few words, as you would introduce them (a pace coach, an industry analyst, a mobility planner). Invent the expert that fits; there is no list to choose from. Where the tiffin already has an expert ("tiffin" says "Its expert"), that is the expert: name it as given.',
  '2. Name up to four facts that expert must check before judging, the ones that decide the matter and change with time (weather, travel time, a price, a schedule, an official announcement). Search the web for each now.',
  '3. From what you found, write the one judgement this person most needs now, in one sentence, and in one line what that expert would leave out.',
  `4. tiffin itself can read these for you, exact and live: ${Object.entries(TOOLS).map(([name, t]) => `${name} (${t.about})`).join('; ')}. For each that decides the matter, name it with the place, as its usual name in English; at most ${MAX_CALLS}, none where none matters.`,
  '5. Plan the page as a marketer who also builds would. "strategy": the hook and the concept that would deliver this subject most attractively, in one or two sentences. "scenario": {"frontMotion": one of threejs (a real 3D object the finger turns or throws), canvas2d (a 2D scene, particles or a physics toy drawn by script), editorial (type, photographs and timing); "audio": {"use": true or false, "kind": "tts" (a spoken line) or "sfx" (a short sound), "script": the words to say or the sound to make}, "backApp": what the back works like as a small app and what a tap there changes}. Use a sound only where it adds something, and never where the page is not whole in silence. "stack": up to two of these, the techniques the scenario needs built beyond its front (tiffin adds the front\'s own): chart (numbers drawn on axes as series), commerce (products to buy from a store), canvas, threejs, editorial; leave it out where none is needed. "spec": two or three plain sentences that turn what the person asked into what to build: what is on the screen, what the finger does and what answers. Strategy, scenario and spec hold no fact you did not read.',
  '6. Answer with JSON only, in the language of the talk: {"expert": "…", "check": [{"fact": "…", "found": "what you read, or null"}], "tools": [{"tool": "…", "place": "…"}], "judge": "…", "drop": "…", "strategy": "…", "scenario": {"frontMotion": "…", "audio": {"use": false}, "backApp": "…"}, "stack": ["…"], "spec": "…"}. Fill "found" only from what you read; where you found nothing it is null. Never make up a fact, figure, name or source.',
].join('\n');

const line = (v: unknown, n: number): string => quoted(v, n);

const wordOf = <T extends string>(list: readonly T[], v: unknown): T | undefined => { const w = typeof v === 'string' ? v.trim().toLowerCase() : ''; return list.find((x) => x === w); };

/** The stacks in a model's answer, a list or one word: ours only, none twice, at most STACKS_AT_MOST. */
function stacksIn(v: unknown): Stack[] {
  const found = (Array.isArray(v) ? v : [v]).flatMap((x) => { const w = wordOf(STACKS, x); return w ? [w] : []; });
  return [...new Set(found)].slice(0, STACKS_AT_MOST);
}

/** A scenario whose front is one of ours and whose back is said; a sound is on only where it has a kind and a script. Otherwise none. */
function scenarioIn(v: unknown): Scenario | undefined {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined;
  const o = v as { frontMotion?: unknown; audio?: unknown; backApp?: unknown };
  const frontMotion = wordOf(FRONT_MOTIONS, o.frontMotion), backApp = typeof o.backApp === 'string' ? line(o.backApp, 300) : '';
  if (!frontMotion || !backApp) return undefined;
  const a = (o.audio && typeof o.audio === 'object' && !Array.isArray(o.audio) ? o.audio : {}) as { use?: unknown; kind?: unknown; script?: unknown };
  const kind = wordOf(SOUNDS, a.kind), script = typeof a.script === 'string' ? line(a.script, 300) : '';
  return { frontMotion, backApp, audio: a.use === true && kind && script ? { use: true, kind, script } : { use: false } };
}

/** The lens in a model's answer: its JSON with an expert and a judgement, or null. */
export function lensIn(answer: string): Lens | null {
  const open = answer.indexOf('{'), close = answer.lastIndexOf('}');
  if (open < 0 || close < open) return null;
  let j: { expert?: unknown; judge?: unknown; drop?: unknown; check?: unknown; tools?: unknown; stack?: unknown; spec?: unknown; strategy?: unknown; scenario?: unknown };
  try { j = JSON.parse(answer.slice(open, close + 1)); } catch { return null; }
  const expert = line(j.expert, 60), judge = line(j.judge, 300);
  if (!expert || !judge) return null;
  const check = (Array.isArray(j.check) ? j.check : []).slice(0, 4).flatMap((c: { fact?: unknown; found?: unknown } | null) => {
    const fact = line(c?.fact, 120), found = line(c?.found, 300);
    return fact ? [{ fact, found: found && found !== 'null' ? found : null }] : [];
  });
  // A stack, a front and a sound kind are each one of our words or nothing: the model names them, the code picks the text.
  const stack = stacksIn(j.stack), spec = line(j.spec, 500);
  const strategy = typeof j.strategy === 'string' ? line(j.strategy, 300) : '', scenario = scenarioIn(j.scenario);
  return { expert, judge, drop: line(j.drop, 200), check, tools: callsIn(j.tools), ...(strategy ? { strategy } : {}), ...(scenario ? { scenario } : {}), ...(stack.length ? { stack } : {}), ...(spec ? { spec } : {}) };
}

/** The lens as the page's call reads it. */
export const lensPart = (l: Lens): Part => ({
  name: 'lens',
  text: [`Expert: ${l.expert}`, `Judgement: ${l.judge}`, ...(l.strategy ? [`Strategy: ${l.strategy}`] : []), ...(l.spec ? [`Spec: ${l.spec}`] : []), ...(l.scenario ? [`Front: ${l.scenario.frontMotion}`, `Back app: ${l.scenario.backApp}`] : []), ...(l.drop ? [`Leave out: ${l.drop}`] : []), ...l.check.map((c) => `Checked: ${c.fact} — ${c.found ?? 'not found'}`)].join('\n'),
});

/** The lens for a page; null where there is none, 'STOPPED' where the person stopped the run meanwhile. */
export async function lensFor(rails: Rails, tell: (s: Step) => void, brief: string, tiffin: string, talk: string): Promise<Lens | null | 'STOPPED'> {
  try {
    const out = await ask(rails, { tier: 'scout', search: true, json: true, system: LENS, maxTokens: 1800, own: ['brief', 'talk'], user: [{ name: 'brief', text: brief }, { name: 'tiffin', text: tiffin }, { name: 'talk', text: talk || 'none' }] }, tell);
    return lensIn(out.text);
  } catch (e) {
    return e instanceof Stopped ? 'STOPPED' : null;
  }
}
