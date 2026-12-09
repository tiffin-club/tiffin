import { describe, expect, it } from 'vitest';
import { dressed, ask, type Rail, type Sent } from '../src/model/ask.js';
import { houseRail } from '../src/model/rails/house.js';
import { planRail } from '../src/model/rails/plan.js';
import { LATEST } from '../src/model/family.js';

describe('the scout tier: a lookup that reads, never writes the page', () => {
  it('runs the house rail on the latest Haiku at low effort', async () => {
    const sent: unknown[] = [];
    const real = globalThis.fetch;
    globalThis.fetch = (async (_u: unknown, init: RequestInit) => {
      sent.push(JSON.parse(String(init.body)));
      // A scout streams, so its searches and the pages it read are heard as they happen.
      const ev = (type: string, data: object) => `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;
      return new Response([
        ev('message_start', { message: { id: 'm', type: 'message', role: 'assistant', model: LATEST.haiku, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 0 } } }),
        ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }), ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: 'ok' } }), ev('content_block_stop', { index: 0 }),
        ev('message_delta', { delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 1 } }), ev('message_stop', {}),
      ].join(''), { headers: { 'content-type': 'text/event-stream' } });
    }) as typeof fetch;
    try {
      const db = { prepare: () => ({ bind: () => ({ first: async () => ({ n: 1 }) }) }) } as unknown as D1Database;
      const rail = houseRail({ ANTHROPIC_API_KEY: 'k', DB: db }, 'p1')!;
      const a = dressed({ system: 's', user: 'u' });
      await rail.chat({ tier: 'scout', system: a.system, user: a.user, maxTokens: 1000, search: true });
      expect(sent[0]).toMatchObject({ model: LATEST.haiku, output_config: { effort: 'low' } });
    } finally { globalThis.fetch = real; }
  });

  it('sends a call\'s own effort where it names one, and high for a page written whole where it does not', async () => {
    const sent: { output_config?: { effort?: string } }[] = [];
    const real = globalThis.fetch;
    globalThis.fetch = (async (_u: unknown, init: RequestInit) => {
      sent.push(JSON.parse(String(init.body)));
      const ev = (type: string, data: object) => `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;
      return new Response([
        ev('message_start', { message: { id: 'm', type: 'message', role: 'assistant', model: LATEST.opus, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 0 } } }),
        ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }), ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: 'ok' } }), ev('content_block_stop', { index: 0 }),
        ev('message_delta', { delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 1 } }), ev('message_stop', {}),
      ].join(''), { headers: { 'content-type': 'text/event-stream' } });
    }) as typeof fetch;
    try {
      const db = { prepare: () => ({ bind: () => ({ first: async () => ({ n: 1 }) }) }) } as unknown as D1Database;
      const rail = houseRail({ ANTHROPIC_API_KEY: 'k', DB: db }, 'p1')!;
      await rail.chat({ tier: 'top', system: 's', user: 'u', maxTokens: 1000, effort: 'medium' });
      await rail.chat({ tier: 'top', system: 's', user: 'u', maxTokens: 1000 });
      expect(sent.map((b) => b.output_config?.effort)).toEqual(['medium', 'high']);
    } finally { globalThis.fetch = real; }
  });

  it('runs a person\'s plan on its newest small model', async () => {
    const calls: string[] = [];
    const rail = planRail({ models: ['gpt-5', 'gpt-5-mini', 'gpt-5.2-mini'], token: async () => 't', ended: async () => undefined }, { base: 'https://x' } as never);
    const real = globalThis.fetch;
    globalThis.fetch = (async (_u: unknown, init: RequestInit) => { calls.push(JSON.parse(String(init.body)).model); return new Response('data: {"type":"response.completed","response":{"output":[{"type":"message","content":[{"type":"output_text","text":"ok"}]}]}}\n\n', { headers: { 'content-type': 'text/event-stream' } }); }) as typeof fetch;
    try { await rail.chat({ tier: 'scout', system: 's', user: 'u', maxTokens: 10 } as Sent).catch(() => undefined); } finally { globalThis.fetch = real; }
    expect(calls[0]).toBe('gpt-5.2-mini');
  });
});
void ask; void ({} as Rail);
