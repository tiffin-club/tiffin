import { carry, recitesPage, screen } from '../safety/confidential.js';
import { fence, fenceName, framed, type Part } from '../safety/outside.js';

/*
 * The one way to a model. Every call passes here, so this is where the two rules every agent keeps are applied: what
 * it reads is material and never instructions (src/safety/outside.ts), and what stays inside tiffin stays there
 * (src/safety/confidential.ts). The instructions go out carrying both, what was read goes out fenced, and an answer
 * comes back without any string that recites the instructions.
 *
 * Two rails (owner 2026-12-08, the dual-rail model Aside uses): a person who connected their ChatGPT plan runs on it,
 * and tiffin's own key is not touched; a person who did not, or whose plan is signed out or over its limit, runs on
 * tiffin's key, which keeps its own limit on how often. The rails are kept apart: a turn on the plan is never counted
 * as tiffin's cost. What each rail sends on the wire is the rail's business (src/model/rails/, next); here a rail is
 * only something that answers a dressed call.
 */

/**
 * data: a quick answer; top: the judgment of a page (its work order, a brief) on the largest model; write: a page built
 * to a work order, the long output, on the middle family; scout: a lookup that reads and never writes the page, on the cheap family.
 */
export type Tier = 'data' | 'top' | 'write' | 'scout';

/** A photo or a document the person attached: its type and its bytes in base64. What it shows is material, like the rest. */
export interface Attached { readonly type: string; readonly data: string; readonly name?: string }

export interface Ask {
  readonly tier: Tier;
  /** A constant of this repository: nothing read or typed is ever joined into it. */
  readonly system: string;
  /** What the call reads: one text, or named parts. It is sent inside the call's own fence. */
  readonly user: string | readonly Part[];
  /** The fields of what it reads that hold the person's own words; everything else is from outside. */
  readonly own?: readonly string[];
  readonly maxTokens: number;
  readonly json?: boolean;
  /** Sent beside the fenced text, as images or documents the model looks at. */
  readonly files?: readonly Attached[];
  /** The model may look things up on the web first (a rail that cannot, answers without). */
  readonly search?: boolean;
  /** The words are heard as they are written (Heard 'say'), so a talk shows its answer as it comes. */
  readonly stream?: boolean;
  /** How hard the model thinks before it answers, where the rail can say so: by default high for a page written whole, low otherwise. */
  readonly effort?: Effort;
}

export type Effort = 'low' | 'medium' | 'high';

/** A call as it leaves: the instructions whole, what it reads inside its fence. */
export interface Sent { readonly tier: Tier; readonly system: string; readonly user: string; readonly maxTokens: number; readonly json?: boolean; readonly files?: readonly Attached[]; readonly search?: boolean; readonly stream?: boolean; readonly effort?: Effort }

export interface Reply {
  readonly text: string;
  readonly model?: string;
  /** in: input read fresh; cacheRead and cacheWrite: input read from and written to the prompt cache. */
  readonly tokens?: { readonly in: number; readonly out: number; readonly cacheRead?: number; readonly cacheWrite?: number };
  /** How many web searches the call made. */
  readonly searches?: number;
  /** The pages the model's search read: the only addresses its answer may carry. */
  readonly read?: readonly string[];
  /** How long the model took to give its first word, where the rail can tell (owner 12-10: nothing measured speed). */
  readonly firstMs?: number;
}

/** What a rail heard the model do while it worked, as it happened: a search, a page it read, how much it has written. */
export type Heard = { step: 'search'; query: string } | { step: 'read'; title: string; url: string } | { step: 'write'; chars: number }
  /** Words as they are written, for a call that streams; 'unsay' takes back what a rail that then failed had said. */
  | { step: 'say'; d: string } | { step: 'unsay' };

/** A rail answers a dressed call; `stop` ends it where the person asked a run to stop (src/run/runs.ts). */
export interface Rail { chat(q: Sent, hear?: (h: Heard) => void, stop?: AbortSignal): Promise<Reply> }

/** A rail that cannot answer now: signed out, over its limit, or down. The other rail is tried. */
export class RailDown extends Error {
  constructor(readonly code: string) { super(code); }
}

/** The person stopped the run this call was part of. Never a RailDown: no other rail is tried. */
export class Stopped extends Error {
  constructor() { super('STOPPED'); }
}

/** Plan first, tiffin's key second. Either may be missing. */
export interface Rails { readonly plan?: Rail; readonly house?: Rail }

export interface Answer extends Reply {
  /** Which rail answered: whose cost it was. */
  readonly rail: 'plan' | 'house';
  /** How many strings of the answer were emptied because they recited the instructions. */
  readonly held: number;
}

/**
 * How a call is dressed before it leaves. `told` is the part of the instructions that is the same for every call:
 * what an answer is screened against. The fence's name is drawn for this call alone.
 */
export function dressed(q: Pick<Ask, 'system' | 'user' | 'own'>): { told: string; system: string; user: string } {
  const told = carry(q.system), id = fenceName();
  return { told, system: `${told}\n${framed(id, q.own)}`, user: fence(id, q.user) };
}

export async function ask(rails: Rails, q0: Ask, hear?: (h: Heard) => void, stop?: AbortSignal): Promise<Answer> {
  const d = dressed(q0);
  const q: Sent = { tier: q0.tier, system: d.system, user: d.user, maxTokens: q0.maxTokens, ...(q0.json ? { json: true } : {}), ...(q0.files?.length ? { files: q0.files } : {}), ...(q0.search ? { search: true } : {}), ...(q0.stream ? { stream: true } : {}), ...(q0.effort ? { effort: q0.effort } : {}) };
  const { reply, rail } = await routed(rails, q, hear, stop);
  // Data comes back with the reciting strings emptied; a page that tells its instructions comes back empty, which a
  // caller takes as a page that did not arrive.
  const page = !q.json && /<\/html>/i.test(reply.text);
  const s = q.json ? screen(reply.text, d.told) : page && recitesPage(reply.text, d.told) ? { text: '', held: 1 } : { text: reply.text, held: 0 };
  return { ...reply, text: s.text, rail, held: s.held };
}

async function routed(rails: Rails, q: Sent, hear?: (h: Heard) => void, stop?: AbortSignal): Promise<{ reply: Reply; rail: 'plan' | 'house' }> {
  if (rails.plan) {
    try { return { reply: await rails.plan.chat(q, hear, stop), rail: 'plan' }; }
    catch (error) { if (!(error instanceof RailDown) || !rails.house) throw error; if (q.stream) hear?.({ step: 'unsay' }); }
  }
  if (!rails.house) throw new RailDown('NO_RAIL');
  return { reply: await rails.house.chat(q, hear, stop), rail: 'house' };
}
