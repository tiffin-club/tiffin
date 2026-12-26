import { AGENT_LINKS, type AgentLink } from './agents.js';
import { ago } from './living.js';
import { nameOf } from './madeby.js';

/*
 * An ask on the stage (CONTEXT.md Ask, src/ask/asks.ts): what is said of it, and where it is handed to an AI of the person's.
 * Every word here is of something that happened: an ask no app has called for is said to wait, and one an app took and has not
 * been heard from since is said to be that. DOM-free.
 */
export type AskState = 'waiting' | 'taken' | 'done' | 'failed' | 'stopped';
export interface Ask { id: string; page: string; as: string; words: string; at: number; state: AskState; app?: string; taken?: number; heard?: number; made?: { page: string; version: number | null; before?: number; check?: 'waits' | 'no' }; said?: string; ended?: number; seen?: true }
export interface Beside { name: string; picture: string; app: string; since: number; /** It is their own work, and changes in place; anyone else's comes to a spin-off. */ maker: number }
export interface AsksOn { may: boolean; mine: Ask[]; beside: Beside[] }
export type Told = Ask & { title: string; color: string };

/** As the server has it (QUIET_MS): an app that has not called for this long is not said to be at it. */
export const QUIET_MS = 10 * 60_000;
export const isOpen = (a: Ask): boolean => a.state === 'waiting' || a.state === 'taken';
export const isQuiet = (a: Ask, now = Date.now()): boolean => a.state === 'taken' && now - (a.heard ?? a.at) > QUIET_MS;

/** An ask in one line. */
export function lineOf(a: Ask, now = Date.now()): string {
  const app = a.app ? nameOf(a.app) : 'Your AI';
  switch (a.state) {
    case 'waiting': return 'Waiting for your AI';
    case 'taken': return isQuiet(a, now) ? `No word from ${app} for ${ago(a.heard ?? a.at, now)}` : `${app} is on it`;
    case 'done': return a.said ?? 'Changed';
    case 'failed': return a.said ?? `${app} could not make it`;
    case 'stopped': return 'Stopped';
  }
}

/** When what is said of it last moved. */
const moved = (a: Ask): number => a.ended ?? a.taken ?? a.at;
/** The one ask the stage speaks of: what moved last, of those open and those whose end is news here (`news`: it ended in front of them, or they have not seen it). */
export const nowOf = (mine: readonly Ask[], news: ReadonlySet<string>): Ask | null =>
  mine.filter((a) => isOpen(a) || ((a.state === 'done' || a.state === 'failed') && (!a.seen || news.has(a.id)))).sort((a, b) => moved(b) - moved(a))[0] ?? null;

/** Who else is at the work now. */
export const besideLine = (b: readonly Beside[]): string => (b.length > 1 ? `${b[0]!.name} and ${b.length - 1} more are at it` : b[0]!.maker ? `${b[0]!.name} is changing it` : `${b[0]!.name} is making a spin-off`);
/** Who sees what came, where that is not everyone it plays for. */
export const heldLine = (a: Ask): string => (a.made?.check === 'waits' ? 'Yours alone until its check passes' : a.made?.check === 'no' ? 'Yours alone: its check did not pass' : '');

/** What the person's AI is told, whole: they said it already, here. All that waits goes at once. */
export const handed = (asks: readonly Ask[]): string => `Take ask ${asks.map((a) => `${a.id} from tiffin: "${a.words}"`).join(', then ask ')}`;
/** The way to one of their apps with the ask: its chat opened with the words in it, or the words copied where its address takes none. */
export function handTo(app: AgentLink, a: readonly Ask[]): { open: string; copy: string | null } {
  const q = encodeURIComponent(handed(a));
  return app.id === 'claude' ? { open: `https://claude.ai/new?q=${q}`, copy: null } : app.id === 'chatgpt' ? { open: `https://chatgpt.com/?q=${q}`, copy: null } : { open: app.chat, copy: handed(a) };
}
/** The apps the person has connected that can be handed one, in the dial's order. */
export const handsOf = (apps: readonly { name: string; live: boolean }[]): AgentLink[] => AGENT_LINKS.filter((l) => apps.some((x) => x.live && !/^google$/i.test(x.name.trim()) && l.seen.test(x.name)));

/** What was said signed out, kept in this tab until they are in: said once, it is not to be said again. */
const HELD = 'tiffin.ask', HELD_MS = 60 * 60_000;
export interface Held { page: string; key: string | null; words: string; at: number }
export const holdAsk = (store: Pick<Storage, 'setItem'>, h: Held): void => { try { store.setItem(HELD, JSON.stringify(h)); } catch { /* A tab that keeps nothing: they say it again. */ } };
export function heldAsk(store: Pick<Storage, 'getItem' | 'removeItem'>, now = Date.now()): Held | null {
  try { const h = JSON.parse(store.getItem(HELD) ?? 'null') as Held | null; store.removeItem(HELD); return h && now - h.at < HELD_MS ? h : null; } catch { return null; }
}

/** How often the stage asks after its page: while an ask of theirs is open, or someone else is at it, and while nothing is. */
export const paceOf = (on: AsksOn | null): number => (on && (on.mine.some(isOpen) || on.beside.length > 0) ? 3000 : 20_000);
