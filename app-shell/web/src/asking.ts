import { AGENT_LINKS, type AgentLink } from './agents.js';
import { ago } from './living.js';
import { nameOf } from './madeby.js';
import { modelName, runsOn } from './modelname.js';

/*
 * An ask on the stage (CONTEXT.md Ask, src/ask/asks.ts): what is said of it, and where it is handed to an AI of the person's.
 * Every word here is of something that happened: an ask no app has called for is said to wait, and one an app took and has not
 * been heard from since is said to be that. DOM-free.
 */
export type AskState = 'waiting' | 'taken' | 'done' | 'failed' | 'stopped';
/** Another work, as it is shown beside the one that plays (src/ask/second.ts). */
export interface Second { page: string; title: string; color: string; cover?: string }
/** A picture or a file given with words (src/ask/says.ts), and one thing said over an ask since its first words: the person's own, or by the app that has it. */
export interface Given { n: number; name: string; image?: true; src: string }
export interface Say { id: number; app?: string; said: string; at: number; files?: Given[] }
export interface Ask { id: string; says?: Say[]; files?: Given[]; /** What the AI that has it asks back, and the answers to press, till it is answered. */ asking?: { said: string; answers: string[]; at: number }; page: string; as: string; /** The other work they put with it. */ with?: Second; words: string; /** The work proposed the words, and the person sent them (src/ask/proposed.ts). */ proposed?: true; /** The work's own name for the control the person pressed (tiffin.ask words, label). */ label?: string; at: number; state: AskState; /** What the AI that took it said it runs on (src/ask/asks.ts). */ model?: string; thinking?: string; /** The AI of theirs it was said to, by the name it connected with. */ for?: string; /** While it waits: the app of theirs that has it, and since when. */ told?: { app: string; at: number }; app?: string; taken?: number; heard?: number; /** What that app last said of how its work goes, while it has it (take_ask with working), and when. */ working?: { said: string; at: number }; made?: { page: string; version: number | null; before?: number | string; check?: 'yours' | 'waits' | 'no'; /** Its name, while it waits for their word and is the one they are shown. */ change?: string }; said?: string; ended?: number; seen?: true;
  /** Of theirs: the maker of the work it was made from, and what came back once it was shown to them. */ to?: { name: string; shown?: number; seen?: true; liked?: true };
  /** Someone else's, shown to this person as the maker of the work it was made from. */ by?: { name: string; picture: string } }
export interface Beside { name: string; picture: string; app: string; since: number; /** It is their own work, and changes in place; anyone else's comes to a spin-off. */ maker: number }
/** A change of their own page that they alone see until they keep it, whoever sent it (src/page/confirm.ts): its name, what it says, whose it is, and what it is seen against. */
/** The change that waits in a work of Mine, as its cover has it: for where the work itself has not been asked. */
export const heldIn = (covers: readonly { id: string; waits?: { at: number; picture?: string; said?: string } }[], page: string): Kept | null => {
  const w = covers.find((c) => c.id === page)?.waits;
  return w ? { change: `${page} ${w.at}`, at: w.at, before: 0, ready: false, ...(w.said ? { said: w.said } : {}), ...(w.picture ? { picture: w.picture } : {}) } : null;
};
export interface Kept { change: string; said?: string; app?: string; model?: string; thinking?: string; at?: number; /** Its own front. */ picture?: string; before: number | string; ready: boolean }
/** tiffin's look at a page, on each kind of screen (src/page/checks.ts lookOn): it plays there, something was found there, or it has not been looked at there. */
export interface Look { is: 'waiting' | 'passed' | 'failed' | 'stuck'; on: Record<'phone' | 'tablet' | 'web', 'ok' | 'fix' | 'unchecked'> }
/** What an AI of theirs noticed in a page of theirs (src/ask/notice.ts), in the words of what it would do. `at`: the point on the page, on the screen it was seen on, in px. */
export interface Noticed { app: string; words: string; at?: { x: number; y: number; w: number; h: number } }
export interface AsksOn { may: boolean; mine: Ask[]; beside: Beside[]; shown: Ask[]; held?: Kept; /** Of their own page: the AIs it has been in the hands of, each from the version it took it over at, and tiffin's last look at it: what it found, by code, and how it stands. */ hands?: { v: number; app: string }[]; fixes?: string[]; look?: Look; noticed?: Noticed[] }
export type Told = Ask & { title: string; color: string; cover?: string };
/** What someone showed this person, wherever they are: of which work of theirs, and its picture. */
export type Sent = Told & { of: string };
/** Everything the stage speaks of: what they said, and what others showed them. */
export const allOf = (on: AsksOn): Ask[] => [...on.mine, ...on.shown];
/** In the order it reached them, the last last. */
export const inTurn = (on: AsksOn): Ask[] => { const at = (a: Ask): number => (a.by ? a.ended ?? a.at : a.at); return allOf(on).sort((a, b) => at(a) - at(b)); };

/** As the server has it (QUIET_MS): an app that has not called for this long is not said to be at it. */
export const QUIET_MS = 10 * 60_000;
export const isOpen = (a: Ask): boolean => a.state === 'waiting' || a.state === 'taken';
export const isQuiet = (a: Ask, now = Date.now()): boolean => a.state === 'taken' && !a.asking && now - (a.heard ?? a.at) > QUIET_MS;

/** An app that was sent one takes it by itself, in this long; after it, the ask is offered by hand again. */
export const TOLD_MS = 3 * 60_000;
/** What is said next goes with this ask: one is at it, or it was only just sent. One nobody took in that long is let be, and what is said is an ask of its own. */
export const takesMore = (a: Ask, now = Date.now()): boolean => a.state === 'taken' || (a.state === 'waiting' && now - Math.max(a.at, a.told?.at ?? 0) < TOLD_MS);
/** The asks to hand to an AI: what waits and was sent to none, or was not taken; and what one took and went quiet on. */
export const toHand = (asks: readonly Ask[], now = Date.now()): Ask[] => asks.filter((a) => (a.state === 'waiting' && !(a.told && now - a.told.at < TOLD_MS)) || isQuiet(a, now));

/** Who is at it, or made it: the model it said it is with its thinking level, where it said one; else the AI by its name. */
export const madeByOf = (a: Ask): string | undefined => runsOn(a.model, a.thinking) ?? (a.app && nameOf(a.app));
/** What came of it, in the line of the AI that made it. */
export const cameOf = (a: Ask): string => a.said ?? 'Changed';
/** What came back from the one it was shown to. */
export const backLine = (a: Ask): string => (!a.to?.shown ? '' : a.to.liked ? `${a.to.name} likes it` : a.to.seen ? `${a.to.name} has seen it` : `Shown to ${a.to.name}`);
/** An AI they have connected, and whether what they say reaches it by itself. */
export interface Hears { name: string; hears?: boolean }
/**
 * Where an open ask is, as far as tiffin saw: with none of them yet; asked, sent to one or in the moment before; on, that one is at it;
 * quiet, no word from the one that has it. An AI that does not hear by itself has it only once it calls for it, whatever the person has
 * said to it by then. `ais`: null until they are read.
 */
export function standOf(a: Ask, ais: readonly Hears[] | null = null, now = Date.now()): 'unsent' | 'asked' | 'on' | 'quiet' {
  if (a.state !== 'waiting') return isQuiet(a, now) ? 'quiet' : 'on';
  if (a.told) return now - a.told.at < TOLD_MS ? 'asked' : 'quiet';
  return now - a.at < TOLD_MS && ais?.some((x) => x.hears && (!a.for || nameOf(x.name) === nameOf(a.for))) ? 'asked' : 'unsent';
}
/** An ask in one line. */
export function lineOf(a: Ask, ais: readonly Hears[] | null = null, now = Date.now()): string {
  const app = a.app ? nameOf(a.app) : 'Your AI', to = a.told?.app ?? a.for ?? (ais?.length === 1 ? ais[0]!.name : undefined), is = standOf(a, ais, now);
  switch (a.state) {
    case 'waiting': return a.told ? `${is === 'asked' ? 'Sent to' : 'No answer from'} ${nameOf(a.told.app)}` : is === 'asked' ? `Sending to ${to ? nameOf(to) : 'your AI'}` : to ? `Not with ${nameOf(to)} yet` : ais && !ais.length ? 'No AI connected yet' : 'Not with an AI yet';
    // What the AI that took it last said of how its work goes (take_ask with working), where it said one; else that it is on it.
    case 'taken': return a.asking ? a.asking.said : isQuiet(a, now) ? `No word from ${app} for ${ago(a.heard ?? a.at, now)}` : a.working?.said?.trim() || `${(a.model && modelName(a.model)) || app} is on it`;
    case 'done': return a.to?.liked ? `${a.to.name} likes it` : cameOf(a);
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
export const heldLine = (a: Ask): string => (a.made?.check === 'yours' ? 'Only you' : a.made?.check === 'waits' ? 'Only you until its check passes' : a.made?.check === 'no' ? 'Only you: its check did not pass' : '');

/** Words where they are only named: one line, and not all of a long one. */
export const short = (words: string, most = 80): string => { const all = [...words.replace(/\s+/g, ' ').trim()]; return all.length > most ? all.slice(0, most - 1).join('').trimEnd() + '…' : all.join(''); };
/** What the person's AI is told: which ask, and how it begins, for an address carries only so much. It reads the whole of it as it takes it. All that waits goes at once. */
export const handed = (asks: readonly Ask[]): string => `Take ask ${asks.map((a) => `${a.id} from tiffin${a.proposed ? ', proposed by a work' : ''}: "${short(a.words, 200)}"`).join(', then ask ')}`;
/** One of theirs that can be handed an ask, and the way to its chat where tiffin knows one. */
export interface Hand extends Hears { link?: AgentLink }
/** The way to it with the ask: its chat opened with the words in it, or the words copied where its address takes none, or where none is known. */
export function handTo({ link: app }: Hand, a: readonly Ask[]): { open: string | null; copy: string | null } {
  const q = encodeURIComponent(handed(a));
  return !app ? { open: null, copy: handed(a) } : app.id === 'claude' ? { open: `https://claude.ai/new?q=${q}`, copy: null } : app.id === 'chatgpt' ? { open: `https://chatgpt.com/?q=${q}`, copy: null } : { open: app.chat, copy: handed(a) };
}
/** The AIs the person has connected, each once: the one that called last first, then in the order they came. */
export function handsOf(apps: readonly { name: string; live: boolean; hears?: 'on' | 'can'; at?: number }[]): Hand[] {
  const hands: Hand[] = [];
  for (const x of apps.filter((y) => y.live && !/^google$/i.test(y.name.trim())).sort((a, b) => (b.at ?? 0) - (a.at ?? 0))) {
    const link = AGENT_LINKS.find((l) => l.seen.test(x.name)), name = link?.name ?? x.name;
    const same = hands.find((h) => h.name === name), hears = x.hears === 'on';
    if (same) { if (hears) same.hears = true; } else hands.push({ name, ...(link ? { link } : {}), ...(hears ? { hears } : {}) });
  }
  return hands;
}

/** The app that can hear what they say and does not yet: its chat, opened with what to ask it for. None while one hears already. */
export function toHear(apps: readonly { name: string; live: boolean; hears?: 'on' | 'can' }[]): { app: AgentLink; open: string } | null {
  const app = apps.some((x) => x.hears === 'on') ? undefined : AGENT_LINKS.find((l) => l.id === 'chatgpt' && apps.some((x) => x.live && x.hears === 'can' && l.seen.test(x.name)));
  return app ? { app, open: `https://chatgpt.com/?q=${encodeURIComponent('Make what waits for you in tiffin now (take_ask). Then watch tiffin for ask.created: each time I say something there, take it, make it, and send it back to tiffin.')}` } : null;
}

/** What was said signed out, kept in this tab until they are in: said once, it is not to be said again. */
const HELD = 'tiffin.ask', HELD_MS = 60 * 60_000;
export interface Held { page: string; key: string | null; words: string; /** How many pictures and files were given with them (given.ts). */ files?: number; at: number }
export const holdAsk = (store: Pick<Storage, 'setItem'>, h: Held): void => { try { store.setItem(HELD, JSON.stringify(h)); } catch { /* A tab that keeps nothing: they say it again. */ } };
export function heldAsk(store: Pick<Storage, 'getItem' | 'removeItem'>, now = Date.now()): Held | null {
  try { const h = JSON.parse(store.getItem(HELD) ?? 'null') as Held | null; store.removeItem(HELD); return h && now - h.at < HELD_MS ? h : null; } catch { return null; }
}

/** How often the stage asks after its page: while an ask of theirs is open, or someone else is at it, and while nothing is. */
export const paceOf = (on: AsksOn | null): number => (on && (on.mine.some(isOpen) || on.beside.length > 0 || on.look?.is === 'waiting') ? 3000 : 20_000);
