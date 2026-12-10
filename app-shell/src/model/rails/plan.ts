import { newest } from '../family.js';
import { RailDown, Stopped, type Attached, type Heard, type Rail, type Reply, type Sent } from '../ask.js';

/*
 * A person's ChatGPT plan as the model (ported from Campsite agents/providers.ts planModels/planChat): the Responses API
 * at OpenAI's address with the plan's OAuth access token as the bearer, streamed and stored nowhere at OpenAI. The token
 * is never logged.
 */
export const PLAN_RESOURCE = 'https://api.openai.com/v1';
/** Tests point this at a stand-in. */
export interface Endpoints { readonly base?: string }
const planBase = (ep: Endpoints): string => (ep.base ? `${ep.base.replace(/\/$/, '')}/chatgpt` : PLAN_RESOURCE);

/** The slugs the plan serves this account through this route, in OpenAI's order (no Pro modes: they are refused). */
export async function planModels(token: string, ep: Endpoints = {}): Promise<string[]> {
  const r = await fetch(planBase(ep) + '/models', { headers: { authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(8_000) }).catch(() => null);
  const j = r?.ok ? await r.json().catch(() => null) as { models?: { slug?: unknown; visibility?: unknown; supported_in_api?: unknown }[] } | null : null;
  return (j?.models ?? []).filter((m) => m.visibility === 'list' && m.supported_in_api === true && typeof m.slug === 'string' && !/-pro$/.test(m.slug)).map((m) => String(m.slug)).slice(0, 20);
}

/** OpenAI's plan-usage error codes, as the person meets them. */
export function planFailure(status: number, code: string): RailDown {
  if (status === 401 || /^(subscription_sharing_invalid_user|chatpass_v2_scope_not_authorized|chatpass_v2_invalid_authorization_context)$/.test(code)) return new RailDown('CHATGPT_RECONNECT');
  if (/^subscription_sharing_(workplace_individual_)?usage_limit_exceeded$/.test(code) || status === 429) return new RailDown('CHATGPT_USAGE_LIMIT');
  if (code === 'subscription_sharing_user_not_eligible') return new RailDown('CHATGPT_NOT_ELIGIBLE');
  return new RailDown('MODEL_FAILED');
}

/** An attachment as the Responses API reads it, inline as a data address. */
const part = (f: Attached): object => f.type === 'application/pdf'
  ? { type: 'input_file', filename: f.name ?? 'attachment.pdf', file_data: `data:${f.type};base64,${f.data}` }
  : { type: 'input_image', image_url: `data:${f.type};base64,${f.data}` };

/** One answer on the plan. The route takes no token cap and no system message: the instructions go as `instructions`. */
export async function planChat(token: string, model: string, system: string, user: string, ep: Endpoints = {}, files: readonly Attached[] = [], ms = 60_000, hear?: (h: Heard) => void, stop?: AbortSignal, say = false): Promise<{ text: string; tokens?: { in: number; out: number } }> {
  let r: Response;
  try {
    r = await fetch(planBase(ep) + '/responses', {
      method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json', accept: 'text/event-stream' },
      body: JSON.stringify({ model, instructions: system, input: [{ role: 'user', content: files.length ? [{ type: 'input_text', text: user }, ...files.map(part)] : user }], store: false, stream: true }), signal: stop ? AbortSignal.any([AbortSignal.timeout(ms), stop]) : AbortSignal.timeout(ms),
    });
  } catch {
    if (stop?.aborted) throw new Stopped();
    console.error(JSON.stringify({ level: 'warn', event: 'model_call_failed', rail: 'chatgpt', status: 0 }));
    throw new RailDown('MODEL_FAILED');
  }
  if (!r.ok || !r.body) {
    const code = String((await r.json().catch(() => null) as { error?: { code?: unknown } } | null)?.error?.code ?? '');
    console.error(JSON.stringify({ level: 'warn', event: 'model_call_failed', rail: 'chatgpt', status: r.status, code: code.slice(0, 60), model }));
    throw planFailure(r.status, code);
  }
  let text = '', done = false, failed: string | null = null, buf = '', told = 0, tokens: { in: number; out: number } | undefined;
  const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
  for (;;) {
    const { value, done: end } = await reader.read().catch((e: unknown) => { if (stop?.aborted) throw new Stopped(); throw e; });
    if (value) buf += value;
    let i: number;
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const data = buf.slice(0, i).split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).join('');
      buf = buf.slice(i + 2);
      if (!data || data === '[DONE]') continue;
      let e: { type?: string; delta?: string; response?: { error?: { code?: string }; usage?: { input_tokens?: number; output_tokens?: number } }; error?: { code?: string } };
      try { e = JSON.parse(data); } catch { continue; }
      if (e.type === 'response.output_text.delta') { text += e.delta ?? ''; if (say && hear && e.delta) hear({ step: 'say', d: e.delta }); else if (hear && text.length - told >= 2000) { told = text.length; hear({ step: 'write', chars: told }); } }
      else if (e.type === 'response.completed' || e.type === 'response.incomplete') { done = true; const u = e.response?.usage; if (u) tokens = { in: u.input_tokens ?? 0, out: u.output_tokens ?? 0 }; }
      else if (e.type === 'response.failed' || e.type === 'error') failed = String(e.response?.error?.code ?? e.error?.code ?? 'unknown');
    }
    if (end) break;
  }
  if (failed !== null) {
    console.error(JSON.stringify({ level: 'warn', event: 'model_call_failed', rail: 'chatgpt', status: 200, code: failed.slice(0, 60), model }));
    throw planFailure(200, failed);
  }
  // A stream that ends without its last event did not finish: what came is not an answer.
  if (!done || !text.trim()) throw new RailDown('MODEL_FAILED');
  return { text: text.trim(), ...(tokens ? { tokens } : {}) };
}

/** What the plan rail needs from the connection (src/model/chatgpt.ts): the models it serves, and a working token. */
export interface PlanSource {
  readonly models: readonly string[];
  token(): Promise<string>;
  /** OpenAI ended the session: the connection waits for one tap. */
  ended(): Promise<void>;
}

/**
 * A person's plan as a rail. A session OpenAI ended, a used-up allowance or an account the plan does not cover is a
 * RailDown, so the house rail answers instead; anything else is a failure as it is.
 */
export function planRail(src: PlanSource, ep: Endpoints = {}): Rail {
  return {
    async chat(q: Sent, hear?: (h: Heard) => void, stop?: AbortSignal): Promise<Reply> {
      if (stop?.aborted) throw new Stopped();
      const make = src.models[0] ?? 'gpt-5';
      // A lookup and a quick answer run on the newest small model the plan has (Luna or a mini); a page, on its main one.
      const model = q.tier === 'top' || q.tier === 'write' ? make : newest(src.models, /luna|mini/i) ?? make;
      try {
        // A making call writes a whole page: it is given minutes. The plan's route has no search; the page keeps to what is known.
        return { ...(await planChat(await src.token(), model, q.system, q.user, ep, q.files, q.tier === 'top' || q.tier === 'write' ? 600_000 : 60_000, hear, stop, q.stream)), model };
      } catch (e) {
        if (e instanceof RailDown && e.code === 'CHATGPT_RECONNECT') await src.ended();
        throw e;
      }
    },
  };
}
