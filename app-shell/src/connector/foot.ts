import { aiFor, aisOf, fixesOf, handAt, lookSays, turnOf, wayOf } from '../../web/src/ais.js';
import { markFor } from '../../web/src/agents.js';
import { handed, isOpen, lineOf, standOf, type Look } from '../../web/src/asking.js';
import { nameOf } from '../../web/src/madeby.js';
import { askOf, asksOn, tellOf } from '../ask/asks.js';
import { putNotice } from '../ask/notice.js';
import { change } from '../page/confirm.js';
import { pictureKey, pressed, type LinkEnv } from '../page/link.js';
import { latest } from '../page/versions.js';
import { connected } from './oauth.js';

/*
 * What stands at the foot of a page on tiffin's card in a chat (card.ts), as it stands at the foot of the stage in the app: the
 * AIs its maker has connected, what is said of the last ask or of a change that waits for their word, the page as it was, and
 * what can be said in one press. It is read here by the stage's own rules (web/src/ais.ts), so the two never say two things of
 * one page. The AI this chat is with is one of them: it is spoken to in the chat, and any other by an ask.
 *
 * What someone else said, or made of the page, is told in the app alone.
 */
type Env = { DB: D1Database; R2: R2Bucket } & LinkEnv;
/** The app a card stands in, by the name it connected with, and where tiffin is. */
export interface Chat { app: string; origin: string }
export interface Face { name: string; /** What it is called. */ say: string; /** Its mark, a 24 x 24 path. */ face?: string }
export interface Foot {
  ais: (Face & { /** What is said to it reaches it by itself. */ hears?: true; has?: 'asked' | 'on'; /** The one this chat is with. */ here?: true; /** What it noticed in this page, in the words of what it would do. */ noticed?: string })[];
  /** Whom the next words go to, before they choose. */
  to: string | null;
  fixes: string[];
  is: 'idle' | 'waiting' | 'taken' | 'done' | 'failed' | 'held';
  /** `has`: where what they said is (asking.ts standOf), which the AI's mark over the row shows. */
  text?: string; by?: Face; has?: 'unsent' | 'asked' | 'on' | 'quiet'; /** It has what was said and is at it, and `said` of how it goes where it has said it. */ on?: { said?: true };
  /** Where it waits for an AI: the way to that AI, or the words for the one here. */
  open?: string; copy?: string; here?: string;
  /** The change that waits for their word, by its name. */
  change?: string;
  before?: { at: number | string; picture?: string; by?: Face };
  /** tiffin's look at it, screen by screen, and the same in words. */
  look?: Look & { says: string };
}

const faceOf = (name: string): Face => { const face = markFor(name); return { name, say: nameOf(name), ...(face ? { face } : {}) }; };

export async function footOf(env: Env, person: string, page: { id: string; link_gen: number }, place: string, chat: Chat): Promise<Foot | null> {
  const [apps, all] = await Promise.all([connected(env.DB, person), asksOn({ ...env, PLACE: place } as Env, page.id, person)]);
  if (!all.may) return null;
  const on = { ...all, beside: [], shown: [] }, ais = aisOf(apps, on), now = turnOf(on, new Set(), null);
  // What is done and up is told by the card it came to, once (view.ts `fresh`): one opened later has nothing to say of it.
  const { is, ask: a, held: k } = now.is === 'done' && !now.held ? { is: 'idle', ask: null, held: null } : now;
  const stands = a && isOpen(a) ? standOf(a, ais) : null, app = a?.app ?? a?.told?.app ?? a?.for ?? k?.app, way = a?.state === 'waiting' && (a.for ?? chat.app) === chat.app ? { here: handed([a]) } : a ? wayOf(a, ais) : null;
  const at = k ? k.before : a ? (a.state === 'done' && a.made?.page === page.id ? a.made.before : undefined) : ((await latest(env.DB, page.id))?.version ?? 1) - 1;
  const key = typeof at === 'number' ? await pictureKey(env, page, at) : null, hand = handAt(on, at);
  return {
    ais: ais.map((x) => ({ ...faceOf(x.name), ...(x.hears || x.name === chat.app ? { hears: true as const } : {}), ...(x.has ? { has: x.has } : {}), ...(x.name === chat.app ? { here: true as const } : {}), ...(x.noticed ? { noticed: x.noticed.words } : {}) })),
    to: aiFor(ais, apps, on), fixes: fixesOf(on), is: is as Foot['is'],
    ...(a ? { text: lineOf(a, ais) } : k ? { text: k.said ?? 'Changed' } : {}), ...(app ? { by: faceOf(app) } : {}),
    ...(stands ? { has: stands } : {}), ...(a?.state === 'taken' && !a.asking && stands !== 'quiet' ? { on: a.working?.said?.trim() ? { said: true as const } : {} } : {}),
    ...(way && 'here' in way ? way : { ...(way?.open ? { open: way.open } : {}), ...(way?.copy ? { copy: way.copy } : {}) }),
    ...(k ? { change: k.change } : {}), ...(on.look ? { look: { ...on.look, says: lookSays(on.look) } } : {}),
    ...(at ? { before: { at, ...(key ? { picture: `${chat.origin}/mcp/picture/${page.id}/${at}/${key}` } : {}), ...(hand ? { by: faceOf(hand) } : {}) } } : {}),
  };
}

/** What its maker pressed there: their yes to a change or its undoing, by its name; words for one of their AIs; or what one of them noticed, put away. Taken only with what the card was given beside the page. */
export async function onFoot(env: Env, person: string, page: { id: string; link_gen: number }, args: { keep?: unknown; undo?: unknown; ask?: unknown; to?: unknown; hide?: unknown; press?: unknown }, place: string, chat: Chat): Promise<{ foot: Foot | null; kept?: boolean } | { error: string }> {
  if (!(await pressed(env, page.id, person, chat.app, args.press))) return { error: 'PRESS' };
  const at = { ...env, PLACE: place } as Env, foot = (): Promise<Foot | null> => footOf(env, person, page, place, chat);
  if (args.ask !== undefined) {
    const out = await askOf(at, person, page.id, args.ask, null, args.to);
    if ('error' in out) return out;
    if (!out.existing) await tellOf(at, person, out.ask);
    return { foot: await foot() };
  }
  if (args.hide !== undefined) { await putNotice(env.DB, person, page.id, args.hide); return { foot: await foot() }; }
  const [out] = await change(at, page.id, args.keep !== undefined ? { change: args.keep, do: 'keep' } : { change: args.undo, do: 'undo' }, place);
  return 'error' in out ? out : { foot: await foot(), ...(out.kept === undefined ? {} : { kept: out.kept }) };
}
