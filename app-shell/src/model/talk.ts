import { personOf, type Person } from '../account/auth.js';
import { ask, RailDown } from './ask.js';
import type { Part } from '../safety/outside.js';
import { chatgptCallback, chatgptDisconnect, chatgptLogout, chatgptOn, chatgptStart, chatgptView, planRailOf, useChatgpt, type PlanEnv } from './chatgpt.js';
import { houseOn, houseRail, type HouseEnv } from './rails/house.js';

/*
 * The talk in the curtain, and the rails it runs on (ledger step 3). It goes the one way to a model (ask.ts): a
 * person's own ChatGPT plan first, tiffin's key when there is none or it cannot answer now. What goes wrong comes back
 * as one code the app says plainly, never a provider's text and never a made-up answer in place of a reply.
 */
export interface TalkEnv extends PlanEnv, HouseEnv {}

const json = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const back = (env: TalkEnv, query: string): Response => new Response(null, { status: 302, headers: { location: `${env.APP_ORIGIN ?? ''}/?${query}`, 'cache-control': 'no-store' } });

/** Who the agent is and how it talks: a constant. Who the person is and what was said come as material. */
export const TALK = [
  'You are the tiffin agent, the concierge curator inside tiffin.',
  'tiffin keeps a tiffin for each person: a small magazine of playable pages on what they follow, refilled as things happen. Pages turn sideways like a magazine and each has a back face.',
  'You talk with the person in the curtain that drops over their pages. The material holds their first name ("name"), what they said they would like more of ("likes"), and the talk so far ("talk"), where their lines start with "Them:" and yours with "You:". Reply to their last line.',
  'Write one to three short sentences of plain US English, warm and exact. No lists, no markdown, no emoji, no exclamation marks, and no "You:" in front.',
  'When they want pages on something, say in one line what you would put in them. You cannot make pages from talk yet, so never say a page was made, saved or sent.',
  'Never make up facts, figures, names or sources. When you are not sure, say so. Do not mention dates.',
].join('\n');

/** What the app sent of the talk so far: the last turns, each cut short, ending with the person. */
export function talkOf(body: unknown): string | null {
  const said = (body as { said?: unknown } | null)?.said;
  if (!Array.isArray(said)) return null;
  const lines: string[] = [];
  let last: unknown = null;
  for (const s of said.slice(-16)) {
    const who = (s as { who?: unknown }).who, text = String((s as { text?: unknown }).text ?? '').replace(/\s+/g, ' ').trim().slice(0, 1200);
    if (!text || (who !== 'me' && who !== 'agent')) continue;
    lines.push((who === 'me' ? 'Them: ' : 'You: ') + text);
    last = who;
  }
  return last === 'me' ? lines.join('\n') : null;
}

function material(p: Person, talk: string): Part[] {
  return [
    { name: 'name', text: p.name.split(/\s+/)[0] || 'there' },
    { name: 'likes', text: p.topics.length ? p.topics.join(', ') : 'not told yet' },
    { name: 'talk', text: talk },
  ];
}

/** Answers the talk and rail routes; null for anything else. */
export async function rails(request: Request, env: TalkEnv): Promise<Response | null> {
  const url = new URL(request.url), path = url.pathname;
  if (!/^\/(auth\/chatgpt\/(start|callback|logout)|api\/(talk|rail|plan))$/.test(path)) return null;
  if (!env.DB) return json({ error: 'NOT_HERE' }, 404);

  // OpenAI's server, with no cookie and no app header: the notice proves itself by its signature.
  if (path === '/auth/chatgpt/logout') {
    if (request.method !== 'POST' || !chatgptOn(env)) return json({ error: 'NOT_FOUND' }, 404);
    const ok = await chatgptLogout(env, new URLSearchParams(await request.text().catch(() => '')));
    return new Response(null, { status: ok ? 200 : 400, headers: { 'cache-control': 'no-store' } });
  }
  if (request.method === 'POST' && request.headers.get('x-tiffin') !== '1') return json({ error: 'FORBIDDEN' }, 403);
  const p = await personOf(request, env.DB);

  if (path === '/auth/chatgpt/start' && request.method === 'GET') {
    if (!chatgptOn(env)) return back(env, 'chatgpt=OFF');
    if (!p) return back(env, 'chatgpt=SIGN_IN');
    try { return new Response(null, { status: 302, headers: { location: await chatgptStart(env, p.id), 'cache-control': 'no-store' } }); }
    catch { return back(env, 'chatgpt=FAILED'); }
  }
  if (path === '/auth/chatgpt/callback' && request.method === 'GET') {
    if (!chatgptOn(env)) return json({ error: 'NOT_FOUND' }, 404);
    return back(env, 'chatgpt=' + await chatgptCallback(env, url, p?.id ?? null));
  }
  if (!p) return json({ error: 'SIGN_IN' }, 401);

  if (path === '/api/rail' && request.method === 'GET') return json({ chatgpt: await chatgptView(env, p.id), house: houseOn(env) });
  if (path === '/api/plan' && request.method === 'POST') {
    const b = await request.json().catch(() => ({})) as { use?: unknown; off?: unknown };
    if (b.off === true) await chatgptDisconnect(env, p.id);
    else if (typeof b.use === 'boolean') await useChatgpt(env, p.id, b.use);
    return json({ chatgpt: await chatgptView(env, p.id) });
  }
  if (path === '/api/talk' && request.method === 'POST') {
    const talk = talkOf(await request.json().catch(() => null));
    if (!talk) return json({ error: 'NOTHING_SAID' }, 400);
    try {
      const a = await ask({ plan: await planRailOf(env, p.id), house: houseRail(env, p.id) }, { tier: 'data', system: TALK, user: material(p, talk), own: ['name', 'likes', 'talk'], maxTokens: 4000 });
      if (!a.text.trim()) return json({ error: 'MODEL_FAILED' }, 502);
      return json({ text: a.text.trim().replace(/^You:\s*/, ''), rail: a.rail });
    } catch (e) {
      const why = e instanceof RailDown ? (e.code === 'NO_RAIL' ? 'MODEL_OFF' : e.code) : 'MODEL_FAILED';
      if (!(e instanceof RailDown)) console.error(JSON.stringify({ level: 'error', event: 'talk.failed', message: e instanceof Error ? e.message.slice(0, 200) : 'unknown' }));
      return json({ error: why }, /LIMIT|FULL|BUSY/.test(why) ? 429 : why === 'MODEL_OFF' ? 503 : 502);
    }
  }
  return json({ error: 'NOT_FOUND' }, 404);
}
