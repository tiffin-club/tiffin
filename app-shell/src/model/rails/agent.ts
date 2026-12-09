import { RailDown, Stopped, type Attached, type Heard, type Rail, type Reply, type Sent } from '../ask.js';

/*
 * A person's own agent as the model (owner 12-09): Hermes Agent's API server, or any gateway that speaks OpenAI's chat
 * completions, at an address the person gives with its key. The agent runs its own tools on its own side; tiffin sends
 * the dressed call (src/model/ask.ts) as the system line and the fenced material, and reads the streamed answer, so a
 * gateway that keeps the line quiet while its agent works still sends keep-alives. The key is never logged.
 */
export interface AgentSource { readonly base: string; readonly key: string; readonly model: string }

/**
 * The /v1 base of an address a person typed, or null where tiffin will not call it: plain http, an IP address, this
 * machine, or tiffin's own hosts.
 */
export function agentBase(typed: string): string | null {
  const t = typed.trim();
  if (!t || /^http:/i.test(t)) return null;
  let u: URL;
  try { u = new URL(/^https:\/\//i.test(t) ? t : 'https://' + t); } catch { return null; }
  const host = u.hostname.toLowerCase();
  if (u.protocol !== 'https:' || u.username || u.password || !host.includes('.')) return null;
  if (/^\[|^\d+(\.\d+){3}$/.test(host) || host === 'localhost' || host.endsWith('.localhost') || host === 'tiffin.club' || host.endsWith('.tiffin.club')) return null;
  const path = u.pathname.replace(/\/+$/, '');
  return `https://${u.host}${/\/v1$/.test(path) ? path : path + '/v1'}`;
}

/** The models the agent says it serves, read with the key: null when it does not answer or turns the key away. */
export async function agentModels(base: string, key: string): Promise<string[] | null> {
  const r = await fetch(base + '/models', { headers: { authorization: 'Bearer ' + key }, signal: AbortSignal.timeout(10_000) }).catch(() => null);
  const j = r?.ok ? await r.json().catch(() => null) as { data?: { id?: unknown }[] } | null : null;
  return Array.isArray(j?.data) ? j.data.map((m) => m.id).filter((id): id is string => typeof id === 'string').slice(0, 20) : null;
}

const image = (f: Attached): object => ({ type: 'image_url', image_url: { url: `data:${f.type};base64,${f.data}` } });

export function agentRail(src: AgentSource): Rail {
  return {
    async chat(q: Sent, hear?: (h: Heard) => void, stop?: AbortSignal): Promise<Reply> {
      if (stop?.aborted) throw new Stopped();
      // The chat completions carry images, not documents: a call with one goes to the next rail.
      if (q.files?.some((f) => f.type === 'application/pdf')) throw new RailDown('AGENT_NO_FILES');
      const ms = q.tier === 'top' ? 600_000 : 120_000;
      const content = q.files?.length ? [{ type: 'text', text: q.user }, ...q.files.map(image)] : q.user;
      let r: Response;
      try {
        r = await fetch(src.base + '/chat/completions', {
          method: 'POST', headers: { authorization: 'Bearer ' + src.key, 'content-type': 'application/json', accept: 'text/event-stream' },
          body: JSON.stringify({ model: src.model, messages: [{ role: 'system', content: q.system }, { role: 'user', content }], stream: true, stream_options: { include_usage: true } }),
          signal: stop ? AbortSignal.any([AbortSignal.timeout(ms), stop]) : AbortSignal.timeout(ms),
        });
      } catch {
        if (stop?.aborted) throw new Stopped();
        throw down(0);
      }
      if (!r.ok || !r.body) throw down(r.status);
      let text = '', buf = '', told = 0, finished = false, tokens: Reply['tokens'];
      const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (value) buf += value;
          let i: number;
          while ((i = buf.indexOf('\n\n')) >= 0) {
            const data = buf.slice(0, i).split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).join('');
            buf = buf.slice(i + 2);
            if (data === '[DONE]') { finished = true; continue; }
            if (!data) continue;
            let e: { choices?: { delta?: { content?: unknown } }[]; usage?: { prompt_tokens?: number; completion_tokens?: number }; error?: unknown };
            try { e = JSON.parse(data); } catch { continue; }
            if (e.error) throw down(200);
            const d = e.choices?.[0]?.delta?.content;
            if (typeof d === 'string') { text += d; if (hear && text.length - told >= 2000) { told = text.length; hear({ step: 'write', chars: told }); } }
            if (e.usage) tokens = { in: e.usage.prompt_tokens ?? 0, out: e.usage.completion_tokens ?? 0 };
          }
          if (done) break;
        }
      } catch (e) {
        if (stop?.aborted) throw new Stopped();
        throw e instanceof RailDown ? e : down(200);
      }
      // A stream that ends without its last line did not finish: what came is not an answer.
      if (!finished || !text.trim()) throw down(200);
      return { text: text.trim(), model: src.model, ...(tokens ? { tokens } : {}) };
    },
  };
}

function down(status: number): RailDown {
  console.error(JSON.stringify({ level: 'warn', event: 'model_call_failed', rail: 'agent', status }));
  return new RailDown(status === 401 || status === 403 ? 'AGENT_KEY' : 'AGENT_DOWN');
}
