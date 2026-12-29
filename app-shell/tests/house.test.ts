import { afterEach, describe, expect, it, vi } from 'vitest';
import { RailDown } from '../src/model/ask.js';
import { LATEST } from '../src/model/family.js';
import { houseRail, type HouseEnv } from '../src/model/rails/house.js';
import { d1 } from './d1.js';

/*
 * Owner 12-11: the house's share per person is two. Chat (the `data` tier, a quick answer on the small model) is 100 calls
 * a day; making (`scout`, `write`, `top`: looking up, and writing the page) is 20, about three to five pages. A chat that
 * spends its share leaves the making one whole, and the other way round. The whole house's day share counts both.
 */
const ev = (type: string, data: object): string => `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;
const message = { id: 'm', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content: [{ type: 'text', text: 'ok' }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } };
/** The provider as it answers: a streamed call as events, a plain one as a message. Gives the model each call was made on. */
function provider(): string[] {
  const models: string[] = [];
  vi.stubGlobal('fetch', async (_u: unknown, init: RequestInit) => {
    const sent = JSON.parse(String(init.body)) as { stream?: boolean; model: string };
    models.push(sent.model);
    if (!sent.stream) return Response.json(message);
    return new Response([
      ev('message_start', { message: { ...message, content: [], stop_reason: null } }),
      ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }), ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: 'ok' } }), ev('content_block_stop', { index: 0 }),
      ev('message_delta', { delta: { stop_reason: 'end_turn', stop_sequence: null }, usage: { output_tokens: 1 } }), ev('message_stop', {}),
    ].join(''), { headers: { 'content-type': 'text/event-stream' } });
  });
  return models;
}
afterEach(() => vi.unstubAllGlobals());

const TIERS = { chat: 'data', look: 'scout', write: 'write', top: 'top' } as const;
const say = (env: HouseEnv, tier: (typeof TIERS)[keyof typeof TIERS], person = 'p1'): Promise<unknown> => houseRail(env, person)!.chat({ tier, system: 's', user: 'u', maxTokens: 1000 });
const code = async (p: Promise<unknown>): Promise<string> => p.then(() => 'ok', (e) => (e instanceof RailDown ? e.code : String(e)));
const seeded = (raw: ReturnType<typeof d1>['raw'], key: string, n: number): void => { raw.prepare("INSERT INTO spend (key, day, n) VALUES (?, date('now'), ?)").run(key, n); };

describe('the model of each tier', () => {
  it('is the one the owner set, or the code\'s own', async () => {
    const models = provider(), { db } = d1(), env: HouseEnv = { DB: db, ANTHROPIC_API_KEY: 'k' };
    for (const tier of ['top', 'write', 'data'] as const) await say(env, tier);
    expect(models.splice(0)).toEqual([LATEST.opus, LATEST.sonnet, LATEST.haiku]);
    for (const tier of ['top', 'write', 'data'] as const) await say({ ...env, HOUSE_MODEL_TOP: 'set-top', HOUSE_MODEL_WRITE: 'set-write', HOUSE_MODEL_DATA: 'set-data' }, tier);
    expect(models).toEqual(['set-top', 'set-write', 'set-data']);
  });
});

describe('the house share per person, chat and making apart', () => {
  it('is 100 chat calls and 20 making calls a day', async () => {
    provider();
    const { db, raw } = d1();
    const env: HouseEnv = { DB: db, ANTHROPIC_API_KEY: 'k' };
    seeded(raw, 'p:p1', 99); seeded(raw, 'pm:p1', 19);
    expect(await code(say(env, 'data'))).toBe('ok');
    expect(await code(say(env, 'data'))).toBe('HOUSE_LIMIT');
    expect(await code(say(env, 'top'))).toBe('ok');
    expect(await code(say(env, 'top'))).toBe('HOUSE_MAKE_LIMIT');
  });

  it('counts the scout, the writing and the page written whole as making, and only the quick answer as chat', async () => {
    provider();
    const { db, raw } = d1();
    const env: HouseEnv = { DB: db, ANTHROPIC_API_KEY: 'k', HOUSE_PER_MAKE: '3' };
    for (const t of ['scout', 'write', 'top'] as const) expect(await code(say(env, t))).toBe('ok');
    expect(await code(say(env, 'write'))).toBe('HOUSE_MAKE_LIMIT');
    expect(raw.prepare("SELECT n FROM spend WHERE key = 'pm:p1'").get()).toEqual({ n: 4 });
    expect(await code(say(env, 'data'))).toBe('ok');
    expect(raw.prepare("SELECT n FROM spend WHERE key = 'p:p1'").get()).toEqual({ n: 1 });
  });

  it('a chat that has spent its share leaves the making one whole, and the other way round', async () => {
    provider();
    const { db } = d1();
    const env: HouseEnv = { DB: db, ANTHROPIC_API_KEY: 'k', HOUSE_PER_PERSON: '1', HOUSE_PER_MAKE: '1' };
    await say(env, 'data');
    expect(await code(say(env, 'data'))).toBe('HOUSE_LIMIT');
    expect(await code(say(env, 'top'))).toBe('ok');
    expect(await code(say(env, 'top'))).toBe('HOUSE_MAKE_LIMIT');
    expect(await code(say(env, 'data', 'p2'))).toBe('ok');
  });

  it('is lifted by HOUSE_UNLIMITED for both shares, and the whole house\'s day share still counts them', async () => {
    provider();
    const { db } = d1();
    const env: HouseEnv = { DB: db, ANTHROPIC_API_KEY: 'k', HOUSE_PER_PERSON: '1', HOUSE_PER_MAKE: '1', HOUSE_UNLIMITED: '*', HOUSE_PER_DAY: '5' };
    for (const t of ['data', 'data', 'top', 'top', 'write'] as const) expect(await code(say(env, t))).toBe('ok');
    expect(await code(say(env, 'data'))).toBe('HOUSE_FULL');
  });
});
