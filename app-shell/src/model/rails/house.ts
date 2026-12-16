import Anthropic from '@anthropic-ai/sdk';
import type { BetaMessageStream } from '@anthropic-ai/sdk/lib/BetaMessageStream';
import { RailDown, Stopped, type Attached, type Heard, type Rail, type Reply, type Sent, type Tier } from '../ask.js';

/*
 * The house rail: tiffin's own Claude key, for people who have not connected a plan or whose plan cannot answer now.
 * It is counted before each call, per person and for everyone, per UTC day, so it cannot run away (Campsite #421 put a
 * cap on cost only after the fact). A quick call (tier data) thinks little; the making calls (top) think more.
 * A person's share is two (owner 12-11): chat, the quick answers (`data`), and making, the lookups and the writing of a
 * page (`scout`, `write`, `top`). One spent leaves the other whole, and each says which it was (HOUSE_LIMIT, HOUSE_MAKE_LIMIT).
 */
export interface HouseEnv { DB?: D1Database; ANTHROPIC_API_KEY?: string; MODEL_API_BASE?: string; HOUSE_PER_PERSON?: string; HOUSE_PER_MAKE?: string; HOUSE_PER_DAY?: string; HOUSE_UNLIMITED?: string; /** The owner's model per tier, from /admin (src/admin/settings.ts); held there to LATEST's names. */ HOUSE_MODEL_TOP?: string; HOUSE_MODEL_WRITE?: string; HOUSE_MODEL_DATA?: string }

import { LATEST } from '../family.js';

export const MODEL = LATEST.opus;
/** A person's calls a day: chat 100; making 20, about three to five pages. And the whole house's. */
const PER_PERSON = 100, PER_MAKE = 20, PER_DAY = 3000;

export const houseOn = (env: HouseEnv): boolean => Boolean(env.ANTHROPIC_API_KEY && env.DB);
const day = (now: number): string => new Date(now).toISOString().slice(0, 10);
const count = async (db: D1Database, key: string, d: string): Promise<number> =>
  (await db.prepare('INSERT INTO spend (key, day, n) VALUES (?, ?, 1) ON CONFLICT(key, day) DO UPDATE SET n = n + 1 RETURNING n').bind(key, d).first<{ n: number }>())?.n ?? 0;

/**
 * Whether this person's own share is lifted: HOUSE_UNLIMITED is `*` (everyone on this deployment: the
 * staging twin and Hermes set it in wrangler.toml) or addresses, comma-separated (the owner on production, set on the
 * Worker by hand and never in git). Only the person's own share is lifted: the whole house's day share still stops a run-away.
 */
async function lifted(env: HouseEnv, person: string): Promise<boolean> {
  const who = (env.HOUSE_UNLIMITED ?? '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
  if (!who.length) return false;
  if (who.includes('*')) return true;
  const row = await env.DB!.prepare('SELECT email FROM people WHERE id = ?').bind(person).first<{ email: string }>();
  return Boolean(row?.email) && who.includes(row!.email.toLowerCase());
}

/** Takes one call from today's shares, or says which share is used up. A refused call still counts: it was asked for. */
async function spend(env: HouseEnv, person: string, tier: Tier, now = Date.now()): Promise<void> {
  const d = day(now), making = tier !== 'data';
  if (!(await lifted(env, person)) && (await count(env.DB!, (making ? 'pm:' : 'p:') + person, d)) > Number(making ? env.HOUSE_PER_MAKE ?? PER_MAKE : env.HOUSE_PER_PERSON ?? PER_PERSON)) throw new RailDown(making ? 'HOUSE_MAKE_LIMIT' : 'HOUSE_LIMIT');
  if ((await count(env.DB!, 'all', d)) > Number(env.HOUSE_PER_DAY ?? PER_DAY)) throw new RailDown('HOUSE_FULL');
}

/** An attachment as Claude reads it: a PDF as a document, anything else as an image. */
const block = (f: Attached): Anthropic.Beta.BetaContentBlockParam => f.type === 'application/pdf'
  ? { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: f.data } }
  : { type: 'image', source: { type: 'base64', media_type: f.type as Anthropic.Beta.BetaBase64ImageSource['media_type'], data: f.data } };

/** tiffin's key, for one person: null where this deployment has none. Every way it fails is a RailDown with its code. */
export function houseRail(env: HouseEnv, person: string): Rail | undefined {
  if (!houseOn(env)) return undefined;
  return {
    async chat(q: Sent, hear?: (h: Heard) => void, stop?: AbortSignal): Promise<Reply> {
      if (stop?.aborted) throw new Stopped();
      await spend(env, person, q.tier);
      // A making call looks things up and writes a whole page: it is given minutes, not seconds.
      const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY!, maxRetries: 1, timeout: q.tier === 'top' || q.tier === 'write' ? 600_000 : q.tier === 'scout' ? 300_000 : 120_000, ...(env.MODEL_API_BASE ? { baseURL: env.MODEL_API_BASE.replace(/\/$/, '') + '/anthropic' } : {}) });
      const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: 'user', content: q.files?.length ? [...q.files.map(block), { type: 'text', text: q.user }] : q.user }];
      const said: string[] = [], read = new Set<string>();
      const t0 = Date.now();
      let firstMs: number | undefined;
      let r: Anthropic.Beta.BetaMessage | undefined, container: string | undefined, tokens = { in: 0, out: 0, cacheRead: 0, cacheWrite: 0 }, searches = 0;
      try {
        // A turn the search paused is sent back as it came, in the same container, and goes on; three times at most.
        for (let resumed = 0; ; resumed++) {
          const params = {
            // A quick answer and a lookup run on the small family; only a page written whole runs on the Opus.
            model: q.tier === 'top' ? env.HOUSE_MODEL_TOP ?? MODEL : q.tier === 'write' ? env.HOUSE_MODEL_WRITE ?? LATEST.sonnet : env.HOUSE_MODEL_DATA ?? LATEST.haiku,
            max_tokens: Math.max(q.maxTokens, 4000),
            output_config: { effort: q.effort ?? (q.tier === 'top' ? 'high' as const : q.tier === 'write' ? 'medium' as const : 'low' as const) },
            system: q.system,
            messages,
            ...(q.search ? { tools: [{ type: 'web_search_20260318' as const, name: 'web_search' as const, max_uses: 4 }] } : {}),
            ...(container ? { container } : {}),
            // The search loop reads its whole turn again at each step, and a paused turn is sent again: what was read
            // already comes from the prompt cache (one page cost $9.90 without it).
            cache_control: { type: 'ephemeral' as const },
            // A refusal on a safety classifier is re-run on the fallback the API picks for its category.
            betas: ['server-side-fallback-2026-07-01'],
            fallbacks: 'default' as const,
          };
          // A making call streams, so what the model does is heard as it does it, and so does a talk, word by word.
          if (q.tier !== 'data' || q.stream) {
            const s = client.beta.messages.stream(params, { signal: stop });
            s.once('text', () => { firstMs ??= Date.now() - t0; });
            r = await heard(s, hear, q.stream);
          } else {
            r = await client.beta.messages.create(params, { signal: stop });
            firstMs ??= Date.now() - t0;
          }
          if (r.container?.id) container = r.container.id;
          const u = r.usage;
          tokens = { in: tokens.in + u.input_tokens, out: tokens.out + u.output_tokens, cacheRead: tokens.cacheRead + (u.cache_read_input_tokens ?? 0), cacheWrite: tokens.cacheWrite + (u.cache_creation_input_tokens ?? 0) };
          searches += r.usage.server_tool_use?.web_search_requests ?? r.content.filter((b) => b.type === 'server_tool_use' && b.name === 'web_search').length;
          for (const b of r.content) {
            if (b.type === 'text') said.push(b.text);
            else if (b.type === 'web_search_tool_result' && Array.isArray(b.content)) for (const x of b.content) read.add(x.url);
          }
          if (r.stop_reason !== 'pause_turn' || resumed >= 3) break;
          messages.push({ role: 'assistant', content: r.content as Anthropic.Beta.BetaContentBlockParam[] });
        }
      } catch (e) {
        if (stop?.aborted) throw new Stopped();
        const status = e instanceof Anthropic.APIError ? e.status ?? 0 : 0;
        console.error(JSON.stringify({ level: 'warn', event: 'model_call_failed', rail: 'house', status }));
        if (e instanceof Anthropic.RateLimitError || status === 529) throw new RailDown('MODEL_BUSY');
        if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw new RailDown('MODEL_OFF');
        throw new RailDown('MODEL_FAILED');
      }
      if (r.stop_reason === 'refusal') throw new RailDown('MODEL_REFUSED');
      const text = said.join('').trim();
      if (!text) throw new RailDown('MODEL_FAILED');
      return { text, model: r.model, tokens, searches, ...(firstMs !== undefined ? { firstMs } : {}), ...(read.size ? { read: [...read] } : {}) };
    },
  };
}

/** A streamed answer, told step by step as its blocks close: each search, each page it read, and every so often how much is written. */
async function heard(stream: BetaMessageStream, hear?: (h: Heard) => void, say = false): Promise<Anthropic.Beta.BetaMessage> {
  if (hear && say) stream.on('text', (d: string) => hear({ step: 'say', d }));
  else if (hear) {
    let chars = 0, told = 0;
    stream.on('contentBlock', (b: Anthropic.Beta.BetaContentBlock) => {
      if (b.type === 'server_tool_use' && b.name === 'web_search') hear({ step: 'search', query: String((b.input as { query?: unknown } | null)?.query ?? '').slice(0, 200) });
      else if (b.type === 'web_search_tool_result' && Array.isArray(b.content)) for (const x of b.content) hear({ step: 'read', title: x.title.slice(0, 120), url: x.url });
      else if (b.type === 'text' && chars > told) { told = chars; hear({ step: 'write', chars }); }
    });
    stream.on('text', (d: string) => { chars += d.length; if (chars - told >= 2000) { told = chars; hear({ step: 'write', chars }); } });
  }
  return stream.finalMessage();
}
