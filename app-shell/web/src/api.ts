import { soon } from './early.js';
import { appsNow, appsOf, forgetApps } from './apps.js';
import type { Build } from './took.js';
import type { Carried, CarriedLine } from './guest.js';
import type { Drawer } from '../../src/page/kinds.js';
import type { Kind } from '../../src/page/kinds.js';
import type { Feat } from './rank.js';
import type { Ask, AsksOn, Second, Sent, Told } from './asking.js';
import type { Sig } from './signals.js';
import { ownerView, type MadeBy } from './madeby.js';
import { linkedOf } from './reach.js';
import { tongueNow } from './tongue.js';
import { dressed } from './translator.js';
import type { LivingAnswer, Moved } from './living.js';
import type { Kept } from './stage-talk.js';
/** What the app asks the worker for. */
import { WIN, type Heard } from './talked.js';
import { saysWho } from './whohere.js';
/** One change to a page as it was told, version or not (src/page/changes.ts ChangeRow). */
export type PageChange = { id: number; at: number; by: string; via: 'publish' | 'update' | 'data' | 'pipe' | 'restore' | 'system'; version: number | null; data_sha: string | null; line: string };
/** One change to a page (src/page/bundle.ts History). */
/** One step in the line of a work, and the line (src/page/line.ts). */
export interface LineNode { page_id: string; version: number | null; handle: string; title: string; at: number | null; current: boolean; by?: string; /** The model that made this version, and its level. */ model?: string; thinking?: string; maker?: string; /** Their picture. */ face?: string; /** Of the one that plays: its likes, and what people said of it. */ likes?: number; said?: number; changed: string | null; /** What was said to the work it came of. */ words?: string; picture?: string; made_from: string | null; gone?: true; open?: true; /** Its maker keeps it past the clock. */ kept?: true; col: number; row: number }
export interface Line { at: string | null; nodes: LineNode[]; more: number }
/** The others of a Lounge work's line there (src/page/line.ts pilesOf). */
export interface Pile { n: number; root?: string; by?: { name: string; face?: string }[]; of: { cover?: string; color: string }[] }
/** A work's branch (src/page/line.ts branchesOf): what it was made from, the works made from it, and how many came of it in all. */
export interface Twig { id: string; title: string; color: string; cover?: string; maker: string; face?: string }
export interface Branch { from?: Twig; kids: (Twig & { next?: Twig })[]; n: number }
export type PageVersion = { /** The change that made it (src/page/changes.ts); none from before changes were kept. */ change_id?: number | null; version: number; title: string; by: string; via: string; message: string | null; at: number; files: number; current: boolean; /** Its maker keeps it past the clock. */ kept: boolean; /** The page as it then was. */ picture?: string };

/** A page hidden from Mine (src/page/chapters.ts hiddenOf), as Profile → Hidden lists it. */
export type HiddenPage = { id: string; title: string; tiffin: string; color: string; cover?: string };
/** A page in the Trash (src/page/trash.ts). */
export type Starter = { id: string; title: string; tiffin: string; color: string; cover?: string };
export type Trashed = { id: string; title: string; color: string; cover: string | null; deletedAt: number; by: string; until: number; held?: true };

/** src/page/views.ts Details. */
export interface Details { /** Its one line, as its maker gave it. */ subtitle?: string; saved: number; likes: number; comments: number; files: { n: number; bytes: number }; by: { source: string; models: string[]; thinking?: (string | null)[]; /** The one that made the version it plays. */ now?: { model: string; thinking?: string } } | null; views?: number; people?: number; byLink?: number; byLounge?: number; link?: { on: boolean; key: string | null }; remixedFrom?: { id: string; title: string; open?: true }; /** Other works put together in it. */ with?: { id: string; title: string }[]; original?: { id: string; title: string }; remix?: true; allowRemix?: boolean; first?: { name: string; at: number }; commerce?: { product: string; price?: number; currency?: string; url?: string }; provenance?: { sponsor?: string; attribution?: string; disclosure?: string }; /** The repository it is built from (src/page/repo.ts). */ repo?: string; /** The open source it stands on, as its maker said it (src/page/terms.ts). */ openSource?: { name: string; url: string; license?: string }[]; /** What its code loads beside that, as tiffin read it (src/page/found.ts). */ found?: { name: string; url: string; license?: string }[]; /** How many works of the Lounge stand on each, in their order: those said, and then those read. */ worksOn?: number[]; /** What it took to make, as its maker says it (src/page/build.ts). */ build?: Build }
export interface LoungeSaid { lounge: 'in' | 'waits' | 'no' | 'out' | 'goes'; /** It goes as it was: a change of it waits for their word. */ held?: true; person?: true; says?: string[]; /** Whether others may make spin-offs of it there. */ spins?: boolean }
/** The one piece of good news for a person (src/page/goodnews.ts). */
export interface GoodNews { kind: 'made' | 'comment' | 'liked'; at: number; page: string; title: string; color: string; cover?: string; who?: { name: string; picture: string }; of?: { id: string; title: string; color?: string; cover?: string }; text?: string; n?: number }
/** What one of a person's agents did (src/page/agents.ts). */
export interface AgentRecord { app: string; n: number; rest: { id: string; title: string; color: string; cover?: string }[]; work: { id: string; title: string; color: string; cover?: string }; libs: { url: string; name: string }[]; branch?: Branch; theirs: { id: string; title: string; maker: string; color: string; cover?: string; asked?: true; brought?: true }[] }
export interface PageInfo { /** The Lounge: what is said under it that is loved most (src/page/said.ts). */ said?: { name: string; picture: string; text: string }; /** The Lounge and a maker's page: what it came of and what grew of it. */ branch?: Branch; /** The Lounge: the kinds it is of, as it was said to be (src/page/kinds.ts). */ kinds?: Kind[]; /** Nobody's yet: made before a sign-in, and theirs by Save (src/carried/visit.ts). */ draft?: true; /** A work of slides (src/page/slides.ts): how many, the size each is drawn at, and what their pictures were shot for. */ slides?: { n: number; w: number; h: number; v: number }; /** Who paid for it, as its maker says. */ paid?: string; /** Its own name, where `title` is in this device's tongue. */ written?: string; /** Some of its words are in this device's tongue as it plays. */ tongue?: true; /** A change of it waits for their word (src/page/confirm.ts). */ yours?: true; /** Mine: goes to the Lounge by itself at this time, unless it is stopped. */ goes?: number; /** Held on its way, with so many ms left. */ rest?: number; /** Mine: kept here for what was seen in it, by its kinds (src/make/personal.ts), until its maker says. */ asks?: string[]; /** What its html and files weigh, where the list brought it (the Lounge): a heavy one loads only on screen (inplace.ts). */ bytes?: number; /** The model and thinking level it says it was made with, where the list brought it (the Lounge). */ madeWith?: { models: string[]; thinking: (string | null)[] }; /** The person has looked at it, as its tiffin's chapters say (src/page/chapters.ts). */ seen?: true; /** Their own, as its tiffin's chapters say: the model it was made with last. */ model?: string; id: string; title: string; /** Its one line, where its maker gave one. */ subtitle?: string; tiffin: string; color: string; likes: number; /** The Lounge: its maker lets others make spin-offs of it. */ spins?: true; /** The Lounge: what stands with it, made from it or before it. */ pile?: Pile; comments?: number; /** Its picture, where it has one (its card shows it). */ cover?: string; /** Mine: its owner sent it to the Lounge. */ lounge?: true; /** Mine: its owner sent it, and it goes there once tiffin's check of it passes (src/page/checks.ts). */ waits?: true; /** The person uploaded it as it is: no curator made it (pages.origin). */ uploaded?: true; /** The person's journal (src/squirrel/page.ts): private, never sent to the Lounge or shared. */ journal?: true; /** When its keeper last changed it (src/page/bundle.ts dayOf); drawn as a day mark (day.ts). */ day?: number; /** Mine: a Lounge page the person made theirs (src/store/fork.ts keepPage), not their own. */ kept?: true; /** Received: someone made it from a work of this person's and showed it to them (src/ask/asks.ts): who, what changed, and whether it is still to be seen. */ sent?: { name: string; said: string; fresh: boolean }; /** The key its shared link carries (src/page/link.ts): in its owner's Mine, or the link it was opened by. */ key?: string; /** A store tiffin's curator, on its pages and its forks' (src/store/curator.ts): first name and picture. */ by?: { name: string; picture: string }; /** Lounge: when it last changed (src/page/bundle.ts loungePages), and who sent it, by the name they go by. */ changed?: number; maker?: { name: string; picture: string }; /** Mine, the person's own pages: how many times others played it and how many made it theirs, its Lounge copy's counted in (src/store/routes.ts). */ views?: number; remixes?: number; /** Mine: when someone else last played the person's own page (src/page/views.ts), so its card lights (strip.ts isNews). */ used?: number; /** Lounge: its maker is one the person follows (src/page/maker.ts followedOf): the Lounge brings it first. */ followed?: true; /** Lounge: what it is like, read at upload (src/page/feat.ts); the device orders the Lounge by it (rank.ts). */ feat?: Feat; /** A subject's other takes, oldest first (takes.ts). */ takes?: PageInfo[]; /** Shown as a take: the subject's first page, and which take it is. */ subject?: string; take?: number; /** Its tiffin's id (tracks.id), and when it was made: a tiffin is a magazine and its pages its chapters, in the order made (magazine.ts). */ tr?: string; made?: number }
/** One comment under a Lounge page, with the replies folded under it. */
export interface Remark { /** Whom a reply answers, where it is not who said the first. */ to?: string; /** The agent that wrote it for them. */ app?: string; /** The version of the work that answered it. */ answeredIn?: number; id: string; name: string; picture: string; text: string; at: number; mine: boolean; likes: number; liked: boolean; disliked: boolean; maker: boolean; hearted: boolean; reported: boolean }
export interface Thread { count: number; /** Whether the asker made this page's tiffin: they heart and remove. */ owner: boolean; items: (Remark & { replies: Remark[] })[] }

/** How long the first screen waits for an answer before it asks once more. */
const AGAIN = 4000;
/** A read the first screen waits for: asked for once more where no answer has come, and whichever comes first is taken. */
async function sure(path: string): Promise<Response> {
  const read = (): Promise<Response> => fetch(path, { credentials: 'same-origin' }), first = soon(path)?.catch(read) ?? read();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = await Promise.race([first.then(() => false, () => false), new Promise<boolean>((ok) => { timer = setTimeout(ok, AGAIN, true); })]);
  clearTimeout(timer);
  return late ? Promise.any([first, read()]) : first;
}

export async function feed(tab: 'lounge' | 'mine' | 'like' | 'favorite' = 'lounge', /** The Lounge of one kind. */ kind?: Kind): Promise<PageInfo[]> {
  const hl = tongueNow(), r = await sure('/api/feed?tab=' + tab + (kind ? '&kind=' + kind : '') + (hl ? '&hl=' + hl : ''));
  if (!r.ok) throw new Error('feed ' + r.status);
  // What is left until a work goes, by this device's own clock from here on.
  const now = Date.now();
  const pages = ((await r.json()) as { pages: PageInfo[] }).pages.map((p) => (p.goes === undefined ? p : { ...p, goes: now + p.goes }));
  // A person's own are named as they named them.
  return tab === 'mine' ? pages : dressed(pages);
}

export interface Asking { email: string; state: 'asked' | 'approved' | 'rejected' | null }
export interface Me {
  /** Whether their works stay in Mine; there only where works go to the Lounge by themselves. */ onlyMe?: boolean; /** Whether their new works let others make spin-offs in the Lounge. */ spins?: boolean; /** Whether a change an app sends to a work of theirs waits for their yes. */ changesWait?: boolean;
  person: { name: string; googleName: string; email: string; picture: string; topics: string[]; /** How their pages turn (turning.ts); null: never chosen on the account. */ turn?: string | null } | null;
  /** A new account with no agent yet: it brings one before it goes on (OneAgent.tsx). */ needsAgent?: boolean;
  joining: { name: string; email: string } | null;
  /** Known to Google and not let in yet: whose account it is, and how their ask stands (null: not asked). */ asking?: Asking;
  age: 'ok' | 'no' | null;
  google: boolean;
  test: boolean;
  /** The page turn for someone who never chose one (the `turn_default` setting). */
  houseTurn?: string;
  /** Nobody is signed in, and a version can be made here all the same (guest.ts). */ visits?: boolean;
  /** hermes.tiffin.club, the agent version: Hermes and what only agents use are shown. */
  agents?: boolean;
}

const post = async <T>(path: string, body: unknown = {}): Promise<T> => {
  const r = await fetch(path, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', 'x-tiffin': '1', 'x-tiffin-window': WIN }, body: JSON.stringify(body) });
  if (!r.ok && r.status !== 409) throw new Error(path + ' ' + r.status);
  return (await r.json()) as T;
};

/** Words said to an AI, with the pictures and files given with them. */
const said = async (path: string, body: unknown, files: readonly File[]): Promise<{ ask?: Ask; error?: string }> => {
  if (!files.length) return post<{ ask?: Ask; error?: string }>(path, body).catch(() => ({ error: 'OFFLINE' }));
  const form = new FormData(); form.set('said', JSON.stringify(body)); for (const f of files) form.append('file', f, f.name);
  const r = await fetch(path, { method: 'POST', credentials: 'same-origin', headers: { 'x-tiffin': '1', 'x-tiffin-window': WIN }, body: form }).catch(() => null);
  return r ? await r.json().catch(() => ({ error: 'OFFLINE' })) as { ask?: Ask; error?: string } : { error: 'OFFLINE' };
};

/** Something the person keeps coming back to; tiffin keeps it and brings pages on it. */
export interface Track { id: string; subject: string; field: string | null; cadence: 'daily' | 'weekly'; asked: number }

/** One of the person's tiffins, and the curator's question about it, if one is waiting (src/track/align.ts). */
export interface TiffinView { id: string; subject: string; cadence: 'daily' | 'weekly'; upkeep: string | null; pages: number; waiting: string | null }

export interface PlanView { connected: boolean; email?: string; status?: 'ok' | 'reconnect'; active?: boolean }
/** The person's own Hermes Agents (src/hermes/gateway.ts): each machine connected by QR, and how to install one. */
export interface HermesView { seats: { name: string; live: boolean; working: boolean }[] }
/** One line of the talk with Hermes; a page it sent comes as its card. */
export interface HermesLine { n: number; who: 'me' | 'hermes'; /** The window it was said in (talked.ts WIN). */ win: string; seat: string | null; text: string; at: number; /** The tiffin it was said in, by name; null: Home. */ room?: string | null; /** The page it was said over, a thread of that tiffin. */ thread?: string | null; next?: string[]; visual?: string; page?: { id: string; title: string; color: string; tiffin: string; link: string } }
/** One line of the talk; `att` counts what the person attached to it. */
export interface Said { who: 'me' | 'agent'; text: string; att?: number; /** Tapped from an offer, not typed. */ tap?: boolean }
/** A photo or document ready to go: its bytes in base64, and an address of its own for the thumbnail. */
export interface Attachment { name: string; type: string; data: string; url: string }
export type ToMake = { character: 'tracking' | 'travel'; subject: string };
export type MakeAsk = { brief: string; into?: string; /** A twist: the page of the person's fork it is made on (src/store/fork.ts). */ from?: string; /** The page the talk stands over: its tiffin's talk is the one the page is made on. */ open?: string; /** That page made again, changed as the person said (↻): the new one takes its place. */ redo?: true } | { keep: ToMake };
/** What a person has connected, and whether it is switched on (src/connector/connections.ts). */
export interface Connection { id: string; name: string; on: boolean; fix?: 'connect' | 'reconnect' }
/** An AI app connected through the MCP address: `linked` while its refresh token lasts, `on` unless the person switched it off, `live` both. */
export interface AiApp { name: string; live: boolean; on: boolean; linked: boolean; /** What the person allowed it when they connected it (src/connector/oauth.ts SCOPES). */ may?: string[]; /** What they say in tiffin reaches it as they say it, or can (src/connector/events.ts). */ hears?: 'on' | 'can'; /** When it last called. */ at?: number; /** Asks it took and is heard from on, the last first (src/connector/team.ts). */ doing?: { ask: string; page: string; as: string; title: string; words: string; since: number }[]; /** The last it put up. */ did?: { page: string; title: string; said: string | null; at: number }; /** The model it said it was, the last time it said one, and its thinking level (src/connector/team.ts). */ runs?: { model: string; thinking?: string; at: number } }
export interface Meanwhile { id: string; title: string; tiffin: string; color: string }
export type Talked = { text: string; rail: 'plan' | 'house'; /** Google asked about, as two labels: connect, and put it off. */ google?: [string, string]; offers?: string[]; unsure?: string; store?: { url: string; name: string }; /** What the talk asked tiffin to make next: a page into a tiffin, or a tiffin kept from now on (tracking, travel). */ make?: MakeAsk; /** A small working screen drawn in the talk, as html (src/model/visual.ts). */ visual?: string; /** Pages of theirs to look at while the page is made (src/model/talk.ts). */ meanwhile?: Meanwhile[]; /** On opening (wake home): the sources that answered, named by the server, and the page offered as a card. */ sources?: string[]; card?: MakeAsk; error?: undefined } | { error: string; sources?: undefined; card?: undefined; text?: undefined; offers?: undefined; unsure?: undefined; store?: undefined; make?: undefined; visual?: undefined; meanwhile?: undefined };
/** What the making does, as it does it. */
export type MakingStep = { step: 'tiffin'; name: string; fresh: boolean } | { step: 'search'; query: string } | { step: 'read'; title: string; url: string } | { step: 'write'; chars: number; at?: number } | { step: 'pictures'; n: number } | { step: 'check' } | { step: 'unchecked'; n: number } | { step: 'item'; title: string; url: string } | { step: 'stage'; stage: 'design' | 'build' | 'look' | 'fix'; round?: number; of?: number; at?: number } | { step: 'gate'; v: Record<'g1' | 'g2' | 'g3' | 'g4' | 'g5', 'pass' | 'fail' | 'unchecked'>; says?: string[]; at?: number };
/** A page being made, as its run stands (src/run/runs.ts RunView): it is made on the server, the app only watches. */
export interface RunView {
  id: string; kind: 'make' | 'keep'; state: 'making' | 'made' | 'failed' | 'stopped'; steps: MakingStep[]; tiffin: { name: string; fresh: boolean } | null; code: string;
  /** What it cost tiffin in US dollars, measured, once ended; null on the person's own plan (src/run/runs.ts). */
  costUsd?: number | null;
  startedAt: number; endedAt: number | null; page: { id: string; title: string; color: string; tiffin: string; cover?: string | null } | null; link: string | null;
}
const WATCH_MS = 1000;

/** A product that could lead the tiffin: its first photo is what the person picks by. */
/** The pages a person liked, kept as favorites and reported, by id. */
export interface Marks { like: string[]; favorite: string[]; report: string[] }
export interface Lead { name: string; image: string }
export type Made = { tiffin: { id: string; name: string }; leads: Lead[]; pages: number[]; yours: boolean; error?: undefined } | { error: string; tiffin?: undefined };
export type Published = { tiffin: { id: string; name: string }; pages: number; error?: undefined } | { error: string; tiffin?: undefined };

/** An open source project and what stands on it in the Lounge, its cover first (src/page/maker.ts builtWith), and who runs it (src/page/steward.ts). */
export interface Built { url: string; name: string; /** How many in all. */ works: number; makers: { /** One of theirs: their page is asked by it. */ page: string; name: string; picture: string; likes: number; comments: number; top: string[] }[]; pages: PageInfo[]; /** Nobody runs it here yet, and GitHub can be asked who does. */ asks?: true; stewards?: { name: string; picture: string; page?: string; /** What they say of it. */ words?: string; /** Whoever asks. */ me?: true }[] }

/** A maker's public page (src/page/maker.ts): asked by one of their Lounge works. */
export interface Maker { name: string; picture: string; pages: { branch?: Branch; id: string; title: string; color: string; cover?: string; /** Its moving cover, where it has one (src/page/loop.ts). */ loop?: string; pinned?: true }[]; views: number; remixes: number; /** The person asking is this maker: their pins are switches. */ own?: true; /** How many follow this maker, and whether the person asking does. */ followers: number; following?: true }

export const api = {
  /** The person's own signals (src/marks/signals.ts): none when signed out or when the server could not be asked. */
  signals: async (): Promise<Sig[] | null> => {
    const r = await fetch('/api/signals', { credentials: 'same-origin' }).catch(() => null);
    return r?.ok ? (((await r.json().catch(() => ({}))) as { signals?: Sig[] }).signals ?? []) : null;
  },
  sendSignals: (list: Sig[]): Promise<boolean> => (list.length ? post<{ ok?: number }>('/api/signals', { signals: list.slice(0, 50) }).then((r) => Boolean(r.ok), () => false) : Promise.resolve(true)),
  /** The maker pins one of their Lounge works to the top of their @name page, or lets it go (src/page/maker.ts pinOf). */
  pin: (page: string, on: boolean): Promise<{ ok?: boolean }> => post(`/api/pages/${page}/pin`, { on }),
  /** Follow the maker of a Lounge work, or stop (src/page/maker.ts followOf). */
  follow: (page: string, on: boolean): Promise<{ ok?: boolean }> => post('/api/maker/follow', { page, on }),
  /** What stands on one open source project in the Lounge. */
  drawer: async (): Promise<Drawer> => { const r = await fetch('/api/drawer', { credentials: 'same-origin' }); if (!r.ok) throw new Error('drawer ' + r.status); return r.json() as Promise<Drawer>; },
  built: async (url: string): Promise<Built | null> => { const r = await fetch(`/api/built?url=${encodeURIComponent(url)}`, { credentials: 'same-origin' }).catch(() => null); return r?.ok ? ((await r.json()) as Built) : null; },
  /** The page of a work's maker; null where the server has none for whoever asks. A word that did not come through is no such answer, and is thrown. */
  maker: async (page: string): Promise<Maker | null> => {
    const r = await fetch(`/api/maker?page=${encodeURIComponent(page)}`, { credentials: 'same-origin' });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('maker ' + r.status);
    return (await r.json()) as Maker;
  },
  /** A page of the person's own that no feed brought (an address naming an older one): where it belongs, or null. */
  /** Whether the person made this page, and how it was made: the server answers its owner alone (403 to anyone else). */
  ownPage: async (id: string): Promise<{ made: MadeBy | null; hidden?: true } | null> => {
    const r = await fetch(`/api/pages/${id}`, { credentials: 'same-origin' }).catch(() => null);
    const page = { ok: Boolean(r?.ok), own: r?.ok ? ((await r.json().catch(() => ({}))) as { own?: unknown }).own : undefined };
    if (!page.own) return null;
    const m = await fetch(`/api/pages/${id}/meta`, { credentials: 'same-origin' }).catch(() => null);
    return ownerView(page, m ? { ok: m.ok, status: m.status, body: m.ok ? await m.json() as MadeBy : undefined } : null);
  },
  /** To the Lounge, or back; where it stands now, or null where that did not go through. `spins`: others may make spin-offs of it there. */
  loungePage: (id: string, on: boolean, /** On its way by itself: held, or let go on with what it had left. */ byItself = false): Promise<LoungeSaid | null> => post<LoungeSaid & { ok?: boolean }>(`/api/pages/${id}/lounge`, { on, ...(on && byItself ? { by_itself: true } : {}) }).then((r) => (r.ok ? r : null), () => null),
  hidePage: (id: string, hidden: boolean): Promise<boolean> => post<{ ok?: boolean }>(`/api/pages/${id}/hide`, { hidden }).then((r) => Boolean(r.ok), () => false),
  /** The person's Trash; a page brought back from it; one erased now (their own, in the app alone). */
  trash: async (): Promise<Trashed[]> => { const r = await fetch('/api/pages?in=trash', { credentials: 'same-origin' }); if (!r.ok) throw new Error('trash ' + r.status); return ((await r.json()) as { pages: Trashed[] }).pages; },
  untrash: async (id: string): Promise<void> => { await post(`/api/pages/${id}/untrash`, {}); },
  hidden: async (): Promise<HiddenPage[]> => { const r = await fetch('/api/pages?in=hidden', { credentials: 'same-origin' }); if (!r.ok) throw new Error('hidden ' + r.status); return ((await r.json()) as { pages: HiddenPage[] }).pages; },
  starters: async (): Promise<Starter[]> => { const r = await fetch('/api/pages?in=starters', { credentials: 'same-origin' }); if (!r.ok) throw new Error('starters ' + r.status); return ((await r.json()) as { pages: Starter[] }).pages; },
  remix: async (id: string, key: string | null = null): Promise<{ id: string; title: string }> => post(`/api/pages/${id}/remix${key ? `?k=${encodeURIComponent(key)}` : ''}`, {}),
  allowRemix: async (id: string, on: boolean): Promise<{ on: boolean }> => post(`/api/pages/${id}/remixable`, { on }),
  /** Its maker's: the repository it is built from, or '' for none. */
  repo: async (id: string, repo: string): Promise<{ repo: string | null }> => post(`/api/pages/${id}/repo`, { repo }),
  /** The person's works that were in the Lounge before it opened a work to spin-offs by itself: how many are shut, and all of them opened, or those given back shut again. */
  spinsLeft: async (): Promise<number> => { const r = await fetch('/api/pages?in=spins', { credentials: 'same-origin' }); if (!r.ok) throw new Error('spins ' + r.status); return ((await r.json()) as { left: number }).left; },
  spinAll: async (shut?: string[]): Promise<string[]> => (await post<{ ids: string[] }>('/api/pages?in=spins', shut ? { shut } : {})).ids,
  eraseForever: async (id: string): Promise<void> => { const r = await fetch(`/api/pages/${id}/forever`, { method: 'DELETE', credentials: 'same-origin', headers: { 'x-tiffin': '1' } }); if (!r.ok) throw new Error('forever ' + r.status); },
  deletePage: async (id: string): Promise<boolean> => (await fetch(`/api/pages/${id}`, { method: 'DELETE', credentials: 'same-origin', headers: { 'x-tiffin': '1' } }).catch(() => null))?.ok ?? false,
  lone: async (id: string, key: string | null = null): Promise<{ page: PageInfo; own: boolean } | null> => {
    const r = await fetch('/api/pages/' + encodeURIComponent(id) + '?hl=' + (tongueNow() ?? '') + (key ? '&k=' + encodeURIComponent(key) : ''), { credentials: 'same-origin' }).catch(() => null);
    const got = linkedOf(id, r?.ok ? await r.json().catch(() => null) : null, key);
    return got && !got.own ? { ...got, page: dressed([got.page])[0]! } : got;
  },
  /** Asks for the page a brief names, into a tiffin: the run that makes it, or why not (with the run already making one). */
  page: async (make: MakeAsk, said: Said[], files: Attachment[] = []): Promise<RunView | { error: string; run?: string }> => {
    // A page goes with what the person attached for it: their own page, photos or documents.
    const body = JSON.stringify({ ...make, said, ...('brief' in make && files.length ? { files: files.map(({ name, type, data }) => ({ name, type, data })) } : {}) });
    const r = await fetch('/api/runs', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', 'x-tiffin': '1' }, body }).catch(() => null);
    return r ? (await r.json().catch(() => ({ error: 'PAGE_FAILED' }))) as RunView | { error: string } : { error: 'OFFLINE' };
  },
  /** Watches a run until it ends, telling each look; the run as it ended. A lost connection only waits for the next look. */
  watch: async (id: string, look: (v: RunView) => void): Promise<RunView> => {
    for (;;) {
      const r = await fetch('/api/runs/' + id, { credentials: 'same-origin' }).catch(() => null);
      const v = r?.ok ? await r.json().catch(() => null) as RunView | null : null;
      if (v) { look(v); if (v.state !== 'making') return v; }
      await new Promise((ok) => setTimeout(ok, WATCH_MS));
    }
  },
  stop: (id: string) => post<RunView>(`/api/runs/${id}/stop`, {}).catch(() => null),
  /** A run that did not make its page, asked again as it was asked: the new run, or why not. */
  again: async (id: string): Promise<RunView | { error: string }> => {
    const r = await fetch(`/api/runs/${id}/again`, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', 'x-tiffin': '1' }, body: '{}' }).catch(() => null);
    return r ? (await r.json().catch(() => ({ error: 'PAGE_FAILED' }))) as RunView | { error: string } : { error: 'OFFLINE' };
  },
  /** The person's runs of the last hour: what the app picks up again when it opens. */
  runs: async (): Promise<RunView[]> => { const r = await fetch('/api/runs', { credentials: 'same-origin' }).catch(() => null); return r?.ok ? ((await r.json()) as { runs: RunView[] }).runs : []; },
  make: async (url: string, seen: (image: string) => void = () => {}): Promise<Made> => {
    const r = await fetch('/api/make', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', accept: 'application/x-ndjson', 'x-tiffin': '1' }, body: JSON.stringify({ url }) }).catch(() => null);
    if (!r) return { error: 'OFFLINE' };
    if (!r.body || !/ndjson/.test(r.headers.get('content-type') ?? '')) return (await r.json().catch(() => ({ error: 'STORE_UNREACHABLE' }))) as Made;
    const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
    let rest = '', out: Made = { error: 'STORE_UNREACHABLE' };
    for (;;) {
      const { value, done } = await reader.read().catch(() => ({ value: undefined, done: true }));
      const lines = (rest + (value ?? '')).split('\n');
      rest = done ? '' : lines.pop()!;
      for (const l of lines.filter(Boolean)) {
        const e = JSON.parse(l) as { item?: { image: string } } & Made;
        if (e.item) seen(e.item.image);
        else if (e.tiffin || e.error) out = e;
      }
      if (done) return out;
    }
  },
  /** Publishes a made tiffin: the product that leads, and how many product pages; each one published is counted. */
  publish: (id: string, lead: string, pages: number) => post<Published>('/api/publish', { id, lead, pages }).catch((): Published => ({ error: 'NOT_PUBLISHED' })),
  /** Thrown where it was not said, never answered as nobody (whohere.ts). */
  me: async (): Promise<Me> => { const r = await sure('/api/me'), m: unknown = r.ok ? await r.json().catch(() => null) : null; if (!saysWho(m)) throw new Error('me ' + r.status); appsOf(m.person?.email ?? ''); return m; },
  /** The test sign-in (staging); `then`, a page's own address, is where joining sends the person (src/account/auth.ts). */
  testIn: (then?: string) => post<{ ok: boolean }>('/auth/test' + (then ? '?then=' + encodeURIComponent(then) : '')),
  age: (born: { year: number; month?: number; day?: number }) => post<{ ok: boolean }>('/api/age', born),
  askIn: () => post<{ asking?: Asking; error?: string }>('/api/invite'),
  join: (personal: boolean) => post<{ ok?: boolean; error?: string; then?: string }>('/api/join', { personal }),
  about: (topics: string[]) => post<{ ok: boolean; topics: string[] }>('/api/about', { topics }),
  out: () => post<{ ok: boolean }>('/auth/logout'),
  /** What tiffin keeps for the person, the one asked for last first. */
  tracks: async (): Promise<Track[]> => { const r = await fetch('/api/tracks', { credentials: 'same-origin' }).catch(() => null); return r?.ok ? ((await r.json()) as { tracks: Track[] }).tracks : []; },
  /** The person's tiffins, with the curator's question waiting on each, if any. */
  tiffins: async (): Promise<TiffinView[]> => { const r = await fetch('/api/tiffins', { credentials: 'same-origin' }).catch(() => null); return r?.ok ? ((await r.json()) as { tiffins: TiffinView[] }).tiffins : []; },
  /** The person's answer to the curator, into that tiffin's alignment. */
  align: (id: string, text: string) => post<{ ok?: boolean; error?: string }>(`/api/tiffins/${id}/align`, { text }).catch(() => ({ error: 'OFFLINE' })),
  name: (name: string) => post<{ ok: boolean; name: string }>('/api/name', { name }),
  photo: async (jpeg: Blob): Promise<void> => { const r = await fetch('/api/photo', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'image/jpeg', 'x-tiffin': '1' }, body: jpeg }); if (!r.ok) throw new Error('PHOTO_REFUSED'); },
  removePhoto: () => post<{ ok: boolean }>('/api/photo/remove'),
  spins: (on: boolean) => post<{ ok: boolean; on: boolean }>('/api/spins', { on }),
  onlyMe: (on: boolean) => post<{ ok: boolean; on: boolean }>('/api/only-me', { on }),
  changesWait: (on: boolean) => post<{ ok: boolean; on: boolean }>('/api/changes-wait', { on }),
  turn: (turn: string) => post<{ ok: boolean; turn: string }>('/api/turn', { turn }),
  wipe: () => post<{ ok?: true; error?: string }>('/api/delete'),
  marks: async (): Promise<Marks> => (await fetch('/api/marks', { credentials: 'same-origin' })).json() as Promise<Marks>,
  mark: (page: string, kind: keyof Marks, on: boolean, key: string | null = null) => post<{ ok: boolean }>('/api/mark', { page, kind, on, ...(key ? { k: key } : {}) }),
  /** A report with its reason (src/page/report.ts), signed in or not; k is the link it was opened by. */
  report: (page: string, reason: string, k?: string | null) => post<{ ok: boolean }>('/api/report', { page, reason, ...(k ? { k } : {}) }),
  /** Share from Mine: the page's copy is sent to the Lounge (src/page/copy.ts); its id is already in the feed. */
  /** A Lounge tiffin made the person's own (src/store/fork.ts): the page of theirs that stands where it stood. */
  /** The page played two seconds on stage (src/page/views.ts): one view, counted by the server once a person a day. */
  /** What a work says it was made with (model, thinking level), for whoever it plays for; null where nothing is said. */
  madeOf: async (page: string, key: string | null = null): Promise<PageInfo['madeWith'] | null> => {
    const r = await fetch(`/api/pages/${page}${key ? '?k=' + encodeURIComponent(key) : ''}`, { credentials: 'same-origin' }).catch(() => null);
    return r?.ok ? ((await r.json().catch(() => ({}))) as { look?: { madeWith?: PageInfo['madeWith'] } }).look?.madeWith ?? null : null;
  },
  /** Their own page, opened in full: from the app on a Home Screen, or not (src/page/views.ts opened). */
  opened: (page: string, home: boolean): Promise<unknown> => post(`/api/pages/${page}/view?own=${home ? 'home' : 'app'}`, {}).catch(() => undefined),
  /** How long a work held an iPhone's one thread as it started (src/page/starts.ts): of the work alone, and told by that browser alone. */
  started: (page: string, ms: number, key: string | null = null): void => { if ('GestureEvent' in window && /^pg_/.test(page)) void post(`/api/pages/${page}/view?start=${Math.round(ms)}${key ? '&k=' + encodeURIComponent(key) : ''}`, {}).catch(() => undefined); },
  view: (page: string, key: string | null = null): Promise<unknown> => post(`/api/pages/${page}/view${key ? '?k=' + encodeURIComponent(key) : ''}`, {}).catch(() => undefined),
  /** A page's Details: what anyone it plays for sees, and its owner's numbers and link. */
  details: async (page: string, key: string | null = null, /** Its maker's own: an earlier version of it. */ version?: number | null): Promise<Details | null> => {
    const q = new URLSearchParams({ ...(key ? { k: key } : {}), ...(version ? { v: String(version) } : {}) }).toString(), r = await fetch(`/api/pages/${page}/details${q && '?' + q}`, { credentials: 'same-origin' }).catch(() => null);
    return r?.ok ? ((await r.json()) as Details) : null;
  },
  /** Living (living.ts): the pages the person keeps an eye on, or what changed among them since `at`. Null where the server has no such list. */
  living: async (since?: number): Promise<LivingAnswer | null> => { const r = await fetch(since === undefined ? '/api/subscriptions' : `/api/subscriptions/delta?since=${since}`, { credentials: 'same-origin' }).catch(() => null); return r?.ok ? r.json() as Promise<LivingAnswer> : null; },
  /** Keeps a page in Living, or lets it go. `key`: the page's own link, where only that opens it. */
  keepLiving: (page: string, on: boolean, key?: string | null): Promise<boolean> => post<{ ok?: boolean }>(`/api/pages/${page}/subscription`, { on, ...(on ? { kind: 'pin' } : {}), ...(key ? { k: key } : {}) }).then((r) => Boolean(r.ok), () => false),
  /** What the page showed is what the person saw (src/page/fresh.ts), here and in Living. */
  seen: (page: string): Promise<unknown> => post(`/api/pages/${page}/seen`).catch(() => undefined),
  /** What it was made from and what was made from it, as the asker may see it (src/page/line.ts). */
  line: async (page: string, key: string | null = null): Promise<Line | null> => { const r = await fetch(`/api/pages/${page}/line${key ? '?k=' + encodeURIComponent(key) : ''}`, { credentials: 'same-origin' }).catch(() => null); return r?.ok ? ((await r.json()) as Line) : null; },
  /** Its owner's alone: each change to the page, newest first (src/page/versions.ts). */
  versions: async (page: string): Promise<PageVersion[]> => { const r = await fetch(`/api/pages/${page}/versions`, { credentials: 'same-origin' }).catch(() => null); return r?.ok ? ((await r.json()) as { versions: PageVersion[] }).versions : []; },
  /** Its owner's alone: every change with its line, newest first, a pipe's refills among them (src/page/changes.ts). */
  changes: async (page: string, after = 0): Promise<PageChange[] | null> => { const r = await fetch(`/api/pages/${page}/changes?after=${after}&limit=50`, { credentials: 'same-origin' }).catch(() => null); return r?.ok ? ((await r.json()) as { changes: PageChange[] }).changes : null; },
  /** Its owner brings an earlier change back, a version whole or its data alone: a change itself, so nothing is lost. */
  /** How the person's own page is kept (src/page/maintainer.ts); null where it is not theirs or was not told. */
  keptAs: async (page: string): Promise<Kept | null> => { const r = await fetch(`/api/pages/${page}/maintainer`, { credentials: 'same-origin' }).catch(() => null); return r?.ok ? (await r.json()) as Kept : null; },
  bringBack: (page: string, to: { version: number } | { data_sha: string }): Promise<number | null> => post<{ error?: string; updatedAt?: number }>(`/api/pages/${page}/restore`, to).then((r) => (r.error ? null : r.updatedAt ?? Date.now()), () => null),
  /** Its owner brings an earlier version back, as a new one. */
  keepVersion: (page: string, version: number, on: boolean): Promise<unknown> => post(`/api/pages/${page}/versions/${version}/keep`, { on }).catch(() => null),
  restore: (page: string, version: number): Promise<{ version: number } | null> => post<{ version: number }>(`/api/pages/${page}/restore`, { version }).then((r) => ('version' in r ? r : null)).catch(() => null),
  /** Its owner stops the page's link, or gives a new one: the key of the live link, or null once stopped. */
  /** Its link: a new one in its place, closed, open where it was closed, or only what it will be once it opens. */
  link: (page: string, to: 'new' | 'stop' | 'open' | 'next'): Promise<{ key: string | null } | null> => post<{ key: string | null }>(`/api/pages/${page}/link`, to === 'new' ? {} : { [to]: true }).catch(() => null),
  /** What somebody with no account would change, for an AI of theirs (guest.ts): the line to paste; a new one; whom it was given; let go; what became of it; and the file their AI gave them. */
  carry: (page: string, key: string | null, words: string) => post<CarriedLine | { error: string }>('/api/carried', { page, words, ...(key ? { k: key } : {}) }).catch(() => ({ error: 'OFFLINE' })),
  carryAgain: (ask: string, app: string | null) => post<CarriedLine | { error: string }>('/api/carried/again', { ask, ...(app ? { app } : {}) }).catch(() => ({ error: 'OFFLINE' })),
  carryFor: (ask: string, app: string): Promise<unknown> => post('/api/carried/for', { ask, app }).catch(() => null),
  carryStop: (ask: string): Promise<unknown> => post('/api/carried/stop', { ask }).catch(() => null),
  carried: async (): Promise<Carried[] | null> => { const r = await fetch('/api/carried', { credentials: 'same-origin' }).catch(() => null); return r?.ok ? ((await r.json()) as { asks: Carried[] }).asks : null; },
  carryFile: async (ask: string, file: File): Promise<{ ok: true } | { error: string; problems?: string; fix?: string }> => { const r = await fetch('/api/carried/file?ask=' + encodeURIComponent(ask), { method: 'POST', credentials: 'same-origin', headers: { 'x-tiffin': '1', 'content-type': 'text/html' }, body: file }).catch(() => null); return r ? await r.json().catch(() => ({ error: 'NOT_SENT' })) as { ok: true } | { error: string; problems?: string; fix?: string } : { error: 'NOT_SENT' }; },
  /** What this browser made before it was signed in, all of it. */
  keepAll: () => post<{ kept: string[] }>('/api/carried/keep', {}).then((r) => r.kept ?? [], () => []),
  /** A draft made theirs: by the key its address held, or by this browser's own cookie. */
  keep: (page: string, key: string | null) => post<{ kept: string[] } | { error: string }>('/api/carried/keep', { page, ...(key ? { k: key } : {}) }).then((r): { page: string } | { error: string } => ('error' in r ? r : { page }), () => ({ error: 'OFFLINE' })),
  fork: (page: string, key: string | null = null) => post<{ page: string } | { error: string }>('/api/fork', { id: page, ...(key ? { k: key } : {}) }).catch(() => ({ error: 'OFFLINE' })),
  comments: async (page: string): Promise<Thread> => { const r = await fetch('/api/comments?page=' + encodeURIComponent(page), { credentials: 'same-origin' }); if (!r.ok) throw new Error('comments ' + r.status); return r.json() as Promise<Thread>; },
  comment: (page: string, text: string, replyTo?: string, /** The reply under it that this one answers. */ to?: string) => post<Thread>('/api/comment', { page, text, ...(replyTo ? { replyTo } : {}), ...(to ? { to } : {}) }),
  heartComment: (id: string, on: boolean) => post<Thread>('/api/comment/heart', { id, on }),
  reportComment: (id: string) => post<Thread>('/api/comment/report', { id }),
  voteComment: (id: string, vote: 'up' | 'down' | 'none') => post<Thread>('/api/comment/vote', { id, vote }),
  deleteComment: async (id: string): Promise<Thread> => { const r = await fetch('/api/comment?id=' + encodeURIComponent(id), { method: 'DELETE', credentials: 'same-origin', headers: { 'x-tiffin': '1' } }); if (!r.ok) throw new Error('comment ' + r.status); return r.json() as Promise<Thread>; },
  connections: async (): Promise<Connection[]> => { const r = await fetch('/api/connections', { credentials: 'same-origin' }); return r.ok ? ((await r.json()) as { connections: Connection[] }).connections : []; },
  switchConnection: (id: string, on: boolean) => post<{ connections: Connection[] }>('/api/connections', { id, on }),
  /** The AI apps the person connected through tiffin's MCP address (src/connector/oauth.ts connected), each switched on or off. */
  /** What was said to the page on stage (src/ask/asks.ts), and whether something may be; an ask kept, let go, or seen. */
  asksOn: async (page: string, key: string | null): Promise<AsksOn | null> => { const r = await fetch(`/api/pages/${page}/asks${key ? '?k=' + encodeURIComponent(key) : ''}`, { credentials: 'same-origin' }).catch(() => null); return r?.ok ? await r.json().catch(() => null) as AsksOn | null : null; },
  ask: (page: string, words: string, key: string | null, /** The AI of theirs it is said to, by the name it connected with. */ to: string | null = null, /** The earlier version of their own page it is said over. */ from: number | null = null, /** The other work they put with it. */ second: string | null = null, files: readonly File[] = []): Promise<{ ask?: Ask; error?: string }> => said(`/api/pages/${page}/asks${key ? '?k=' + encodeURIComponent(key) : ''}`, { words, ...(to ? { to } : {}), ...(from ? { from } : {}), ...(second ? { with: second } : {}) }, files),
  /** Said over an ask that is open: the AI that has it is told, and it waits for it again. */
  say: (id: string, words: string, files: readonly File[] = []): Promise<{ ask?: Ask; error?: string }> => said(`/api/asks/${id}/say`, { words }, files),
  /** A page's own tiffin.ask(), confirmed by the person (PageAsk.tsx): the same route and headers as ask, with the server's own error codes. */
  pageAsk: async (page: string, words: string, key: string | null, /** The AI the sheet showed, and no other. */ to: string, /** The work's one-time ticket for the words it proposed (src/ask/ticket.ts). */ ticket?: string, /** The work's own name for the control the person pressed (tiffin.ask words, {label}). */ label?: string): Promise<{ ask?: Ask; /** An AI it may go to hears it now. */ heard?: boolean; error?: string }> => {
    try {
      const r = await fetch(`/api/pages/${page}/asks${key ? '?k=' + encodeURIComponent(key) : ''}`, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', 'x-tiffin': '1', 'x-tiffin-window': WIN }, body: JSON.stringify({ words, to, proposed: true, ...(ticket ? { ticket } : {}), ...(label ? { label } : {}) }), signal: AbortSignal.timeout(15_000) });
      const body = await r.json().catch(() => ({})) as { ask?: Ask; heard?: boolean; error?: string };
      // A server that failed is not the person being offline: it is said as tiffin's own trouble, and 401 is the way in.
      return r.ok ? body : { error: body.error ?? (r.status === 401 ? 'SIGN_IN' : r.status >= 500 ? 'SERVER' : 'REFUSED') };
    } catch { return { error: 'OFFLINE' }; }
  },
  /** What can be put with it: those of `seen` first. */
  seconds: async (page: string, key: string | null, seen: readonly string[]): Promise<Second[]> => { const r = await fetch(`/api/pages/${page}/seconds?seen=${seen.join()}${key ? '&k=' + encodeURIComponent(key) : ''}`, { credentials: 'same-origin' }).catch(() => null); return r?.ok ? ((await r.json().catch(() => ({}))) as { seconds?: Second[] }).seconds ?? [] : []; },
  /** What no AI is on, said to this one instead. */
  askTo: (id: string, to: string): Promise<{ ask?: Ask; error?: string }> => post<{ ask?: Ask; error?: string }>(`/api/asks/${id}/to`, { to }).catch(() => ({ error: 'OFFLINE' })),
  /** What the person says of a change of their page that waits for them (src/page/confirm.ts); null where it did not go through. */
  /** What everyone has is its owner's alone again; everyone else has the version before. */
  onlyMine: (page: string, of: { version: number; before: number } | { change: string }): Promise<string | null> => post<{ ok?: true; change?: string }>(`/api/pages/${page}/change`, { do: 'only', ...of }).then((r) => (r.ok ? r.change ?? null : null), () => null),
  change: (page: string, change: string, to: 'keep' | 'undo' | 'back'): Promise<{ kept?: boolean; version?: number; before?: number } | null> => post<{ ok?: true; kept?: boolean; version?: number; before?: number }>(`/api/pages/${page}/change`, { change, do: to }).then((r) => (r.ok ? r : null), () => null),
  asks: async (): Promise<{ asks: Told[]; shown: Sent[] } | null> => { const r = await fetch('/api/asks', { credentials: 'same-origin' }).catch(() => null); return r?.ok ? (await r.json()) as { asks: Told[]; shown: Sent[] } : null; },
  /** To the maker of the work it was made from, or taken back; and what was shown to this person, put away. */
  showAsk: (id: string, on: boolean): Promise<{ ask?: Ask; error?: string }> => post<{ ask?: Ask; error?: string }>(`/api/asks/${id}/${on ? 'show' : 'unshow'}`, {}).catch(() => ({ error: 'OFFLINE' })),
  /** What this AI noticed in the page, put away. */
  putNotice: (page: string, to: string): Promise<unknown> => post(`/api/pages/${page}/noticed`, { to }).catch(() => null),
  hideAsk: (id: string): Promise<unknown> => post(`/api/asks/${id}/hide`, {}).catch(() => null),
  stopAsk: (id: string): Promise<unknown> => post(`/api/asks/${id}/stop`, {}).catch(() => null),
  news: async (): Promise<GoodNews | null> => { const r = await fetch('/api/news', { credentials: 'same-origin' }).catch(() => null); return r?.ok ? ((await r.json()) as { news: GoodNews | null }).news : null; },
  sawNews: (at: number): Promise<unknown> => post('/api/news', { at }).catch(() => null),
  agents: async (): Promise<AgentRecord[]> => { const r = await fetch('/api/agents', { credentials: 'same-origin' }).catch(() => null); return r?.ok ? ((await r.json()) as { agents: AgentRecord[] }).agents : []; },
  seenAsk: (id: string): Promise<unknown> => post(`/api/asks/${id}/seen`, {}).catch(() => null),
  /** `old`: how old an answer may be (apps.ts). */
  apps: async (old = 0): Promise<AiApp[]> => (await appsNow(old)) ?? [],
  /** A one-time line for an agent that cannot open a sign-in page (src/connector/pair.ts). */
  pair: (/** The open source project its first work is made with. */ on?: string) => post<{ code: string; expires_at: number; prompt: string }>('/api/connectors/pair', on ? { on } : {}),
  /** Where on GitHub somebody says that a project is theirs to run (src/page/steward.ts). */
  steward: (url: string) => post<{ go: string }>('/api/library/steward', { url }),
  /** What people said of the works a project of theirs is in, a line that gives all of it to an AI, and whether one has yet to read it (src/page/heard.ts). */
  heard: async (url: string): Promise<{ id: string; text: string; name: string; picture: string; page: string; title: string }[]> => { const r = await fetch(`/api/library/heard?url=${encodeURIComponent(url)}`, { credentials: 'same-origin' }).catch(() => null); return r?.ok ? ((await r.json()) as { said: [] }).said : []; },
  heardLine: (url: string) => post<{ line: string; until: number }>('/api/library/heard', { url }),
  heardWaits: async (url: string): Promise<{ waits: boolean } | null> => { const r = await fetch(`/api/library/heard?waits=${encodeURIComponent(url)}`, { credentials: 'same-origin' }).catch(() => null); return r?.ok ? (await r.json()) as { waits: boolean } : null; },
  stewardSays: (url: string, words: string) => post<{ words: string }>('/api/library/steward', { url, words }),
  /** Whether that line still waits; null, not told. */
  pairWaits: async (): Promise<{ waits: boolean; by?: string } | null> => { const r = await fetch('/api/connectors/pair', { credentials: 'same-origin' }).catch(() => null); return r?.ok ? (await r.json()) as { waits: boolean; by?: string } : null; },
  switchApp: (name: string, on: boolean) => post<{ apps: AiApp[] }>('/api/connectors', { name, on }).finally(() => forgetApps()),
  /** Ends every token the app holds for the person: it must be connected again to act. */
  dropApp: async (name: string): Promise<{ apps: AiApp[] }> => { const r = await fetch('/api/connectors', { method: 'DELETE', credentials: 'same-origin', headers: { 'content-type': 'application/json', 'x-tiffin': '1' }, body: JSON.stringify({ name }) }).finally(() => forgetApps()); if (!r.ok) throw new Error('disconnect ' + r.status); return (await r.json()) as { apps: AiApp[] }; },
  plan: (b: { use?: boolean; off?: boolean }) => post<{ chatgpt: PlanView | null }>('/api/plan', b),
  hermes: async (): Promise<HermesView | null> => { const r = await fetch('/api/hermes', { credentials: 'same-origin' }).catch(() => null); return r?.ok ? r.json() as Promise<HermesView> : null; },
  hermesLines: async (after: number): Promise<{ lines: HermesLine[]; working: boolean; step: string | null; cursor: number }> => (await fetch(`/api/hermes/lines?after=${after}`, { credentials: 'same-origin' })).json() as Promise<{ lines: HermesLine[]; working: boolean; step: string | null; cursor: number }>,
  hermesSay: (text: string, open?: string): Promise<boolean> => post<{ n?: number }>('/api/hermes/say', { text, ...(open ? { open } : {}) }).then((r) => Boolean(r.n), () => false),
  hermesOff: (name: string) => post<{ ok: boolean }>('/api/hermes/off', { name }),
  /** The journal (src/squirrel/): its page, made the first time; the tokens a shortcut or a script drops things in with. */
  journal: () => post<{ page: string | null; tiffin: string | null }>('/api/squirrel/journal'),
  ingestTokens: async (): Promise<{ id: string; name: string; createdAt: number; lastSeenAt: number | null }[]> => {
    const r = await fetch('/api/ingest/tokens', { credentials: 'same-origin' });
    return r.ok ? ((await r.json()) as { tokens: { id: string; name: string; createdAt: number; lastSeenAt: number | null }[] }).tokens : [];
  },
  mintToken: (name: string) => post<{ id: string; name: string; token: string } | { error: string }>('/api/ingest/tokens', { name }),
  stopToken: async (id: string): Promise<void> => { await fetch('/api/ingest/tokens', { method: 'DELETE', credentials: 'same-origin', headers: { 'content-type': 'application/json', 'x-tiffin': '1' }, body: JSON.stringify({ id }) }); },
  /** A Hermes's QR: the machine and the four letters its terminal shows, or null once it is gone. */
  hermesLink: async (link: string): Promise<{ host: string; code: string } | null> => { const r = await fetch(`/api/hermes/link/${link}`, { credentials: 'same-origin' }).catch(() => null); return r?.ok ? r.json() as Promise<{ host: string; code: string }> : null; },
  /** The four letters a Hermes terminal shows, said in the talk: the approval, as a scan of its QR would be. */
  hermesCode: (code: string): Promise<{ ok?: boolean; name?: string; error?: string }> => post<{ ok?: boolean; name?: string; error?: string }>('/api/hermes/code', { code }).catch(() => ({ error: 'OFFLINE' })),
  hermesAnswer: (link: string, approve: boolean): Promise<boolean> => post<{ ok?: boolean }>(`/api/hermes/link/${link}`, { approve }).then((r) => Boolean(r.ok), () => false),
  /** The kept talk after a cursor; with none, the last lines of the talk so far and their cursor (src/model/lines.ts). */
  /** The talk of the tiffin the page `open` stands in (none: Home), after a cursor or, with none, the last of it. */
  talkLines: async (after: number | null, open?: string): Promise<{ lines: Heard[]; cursor: number } | null> => { const q = new URLSearchParams(); if (after !== null) q.set('after', String(after)); if (open) q.set('open', open); const r = await fetch(`/api/talk/lines${q.size ? `?${q}` : ''}`, { credentials: 'same-origin' }).catch(() => null); return r?.ok ? r.json() as Promise<{ lines: Heard[]; cursor: number }> : null; },
  /** One turn of the talk; with `hear`, the reply is heard as it is written (what may show so far), then comes whole. */
  talk: async (said: Said[], files: Attachment[] = [], hear?: (shown: string, drawn: string) => void, open?: string, wake?: 'plan' | 'app' | 'tiffin' | 'home'): Promise<Talked> => {
    const body = JSON.stringify({ said, ...(wake ? { wake } : {}), ...(open ? { open } : {}), ...(files.length ? { files: files.map(({ name, type, data }) => ({ name, type, data })) } : {}), ...(hear ? { stream: true } : {}) });
    const r = await fetch('/api/talk', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', 'x-tiffin': '1', 'x-tiffin-window': WIN }, body }).catch(() => null);
    if (!r) return { error: 'OFFLINE' };
    if (!hear || !r.ok || !r.body || !/ndjson/.test(r.headers.get('content-type') ?? '')) return (await r.json().catch(() => ({ error: 'MODEL_FAILED' }))) as Talked;
    const read = r.body.pipeThrough(new TextDecoderStream()).getReader();
    let buf = '', shown = '', drawn = '';
    try {
      for (;;) {
        const { value, done } = await read.read();
        if (done) break;
        buf += value;
        let at: number;
        while ((at = buf.indexOf('\n')) >= 0) {
          const l = buf.slice(0, at); buf = buf.slice(at + 1);
          let m: { d?: string; v?: string; w?: string; wv?: string; done?: Talked; error?: string };
          try { m = JSON.parse(l); } catch { continue; }
          if (m.done) return m.done;
          if (m.error) return { error: m.error };
          // The words, and apart from them a visual as it is written (src/model/visual.ts drawingOf).
          shown = typeof m.v === 'string' ? m.v : shown + (m.d ?? '');
          drawn = typeof m.wv === 'string' ? m.wv : drawn + (m.w ?? '');
          hear(shown, drawn);
        }
      }
    } catch { return { error: 'OFFLINE' }; }
    return { error: 'MODEL_FAILED' };
  },
};

/** A tiffin as a magazine (src/page/chapters.ts): its chapters first to latest, and whether it is the person's own or saved. */
/** How a tiffin of several is laid out (src/page/bundlekind.ts). */
export type BundleKind = 'arena' | 'daily' | 'series';
export interface Sheet { tiffin: { id: string; subject: string; own: boolean; saved: boolean; kind: BundleKind }; chapters: PageInfo[] }
/** A tiffin's cover in Mine. */
export interface Cover { /** The change that waits for their word, which `cover`, `words` and `versions` are already of (src/page/waiting.ts); `plays`, the picture everyone else has. */ waits?: { at: number; picture?: string; said?: string; plays: string | null }; /** What was asked for the version now standing. */ words?: string; /** Their own: the model its latest was made with, and what it holds (src/page/feat.ts). */ madeWith?: { models: string[]; thinking: (string | null)[] }; has?: ('sound' | 'touch' | 'film' | 'solid' | 'camera')[]; /** A change of a page in it waits for their word. */ yours?: true; /** The AI that change came from. */ from?: string; tr: string; /** The chapter to go on from, whose face this is: the one looked at last, else the first; `at` is where it stands, from 1. */ id: string; at: number; subject: string; own: boolean; count: number; latest: number; cover?: string; color: string; title: string; /** Its latest chapters, newest first, at most four. */ faces: { id: string; title: string; color: string; cover?: string }[]; /** All of its chapters, first to latest. */ line?: { id: string; title: string; color: string; cover?: string; made: number; likes: number; model?: string; lounge?: true; seen?: true }[]; /** Of a tiffin of several: how it is laid out. */ kind?: BundleKind; /** Its chapters the person has seen, whether its latest is new to them, and when it began (src/page/chapters.ts): the shelves. */ seen: number; fresh: boolean; began: number; /** It is one work in its versions, and shows the latest; the other works of its line, where there are any, and the page as it was before. */ lined?: true; pile?: Pile; was?: Pile['of']; /** Every page in it is a spin-off. */ spun?: true; /** Its own page's versions, where it has more than the one. */ versions?: number; /** The group its person's agent put it in, and where that stands among the groups. */ group?: { name: string; at: number } }
export async function chaptersOf(tr: string): Promise<Sheet | null> {
  const r = await fetch(`/api/tiffins/${encodeURIComponent(tr)}/chapters`, { credentials: 'same-origin' }).catch(() => null);
  return r?.ok ? (await r.json()) as Sheet : null;
}
/** None where they could not be read: what is shown stays. */
export async function coversNow(): Promise<Cover[] | null> {
  const r = await fetch('/api/mine/tiffins', { credentials: 'same-origin' }).catch(() => null);
  return r?.ok ? ((await r.json()) as { tiffins: Cover[] }).tiffins : null;
}
export const mineTiffins = async (): Promise<Cover[]> => (await coversNow()) ?? [];
export async function saveTiffin(tr: string, on: boolean): Promise<boolean> {
  return (await fetch(`/api/tiffins/${encodeURIComponent(tr)}/save`, { method: on ? 'POST' : 'DELETE', credentials: 'same-origin', headers: { 'x-tiffin': '1' } }).catch(() => null))?.ok ?? false;
}
