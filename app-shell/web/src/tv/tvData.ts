/*
 * What Tiffin TV reads and how it lays out a set: the overscan-safe box (5% on each side, in the screen's own units, so a
 * portrait set on a rotating stand gets it as rightly as a landscape one), the address it was opened at, the Lounge and
 * Mine feeds, a page asked for by its link, the pairing code on the gate, the paired session (src/tv/tv.ts) and the
 * phone's remote calls. DOM-free but for fetch, so it is tested in Node.
 */
import { untilSaid, type Closed } from '../arrive.js';

/** 5% overscan: a set that crops its edges still shows every word the TV draws. Landscape 1920×1080 → 96/54; portrait 1080×1920 → 54/96. */
export const SAFE = { top: 54, right: 96, bottom: 54, left: 96 } as const;
export const safeFor = (w: number, h: number): { top: number; right: number; bottom: number; left: number } => ({
  top: Math.round(h * 0.05), right: Math.round(w * 0.05), bottom: Math.round(h * 0.05), left: Math.round(w * 0.05),
});

/** The page's own reading of the same box (src/play/bridge.client.js `?tfsafe=top,right,bottom,left`). */
export const safeQuery = (s: { top: number; right: number; bottom: number; left: number } = SAFE): string => [s.top, s.right, s.bottom, s.left].join(',');

/** A page's id, as the app names pages (web/src/arrive.ts). */
export const PAGE = /^pg_[a-z0-9]{12,32}$/;
export const isPageId = (v: string | null | undefined): v is string => !!v && PAGE.test(v);
/** A link's key, as the app reads it (src/page/link.ts). */
export const LINK_KEY = /^[0-9a-z]{1,12}\.[A-Za-z0-9_-]{43}$/;
export const PAIR_CODE = /^\d{4}$/;

/*
 * Where the API and the play frames live. Served by the app itself (/tv on staging.tiffin.club) it is this origin ('').
 * The packaged local bundle (tv/tizen/.wgt, loaded from file://, scripts/build-tv-wgt.mjs) is handed the app's origin at
 * build time: its files are local, its API is the app's.
 */
declare const __TV_API_ORIGIN__: string | undefined;
export const API_ORIGIN: string = typeof __TV_API_ORIGIN__ === 'string' ? __TV_API_ORIGIN__ : '';
/** An address of the app: this origin's, or the app's own from the packaged bundle. */
export const apiUrl = (path: string): string => API_ORIGIN + path;

export interface TvPage {
  id: string;
  title: string;
  tiffin: string;
  color: string;
  cover?: string;
  maker?: string;
  /** When it last changed: the page's version in its address, as the app plays it (inplace.ts versionOf). */
  changed?: number;
  /** The link's key, for a page opened by its link. */
  key?: string;
  /** A page that leans on the GPU (a scene, a canvas, a game, a big bundle): the shell lets go of its blur while it plays. */
  heavy?: boolean;
}

/** What the TV was opened with: `/tv?p=<id>&k=<key>&code=<4 digits>&guide=1&tv=1`. */
export interface TvQuery { p: string | null; k: string | null; code: string | null; guide: boolean }

export function parseTvQuery(search: string): TvQuery {
  const q = new URLSearchParams(search), p = q.get('p'), k = q.get('k'), code = q.get('code');
  return {
    p: isPageId(p) ? p : null,
    k: k && LINK_KEY.test(k) ? k : null,
    code: code && PAIR_CODE.test(code) ? code : null,
    guide: q.get('guide') === '1',
  };
}

/** A colour the TV may paint a card with: a plain hex, else the app's own ground. */
export const hexOf = (v: unknown): string => (typeof v === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(v) ? v : '#0f0f10');

/** Four digits from four random bytes: the code on the gate, and the phone's half of the pair link. */
export function pairCodeOf(random: ArrayLike<number>): string {
  const n = (((random[0] ?? 0) << 24) | ((random[1] ?? 0) << 16) | ((random[2] ?? 0) << 8) | (random[3] ?? 0)) >>> 0;
  return String(n % 10000).padStart(4, '0');
}
export function randomPairCode(): string {
  const b = new Uint8Array(4);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') crypto.getRandomValues(b);
  else for (let i = 0; i < 4; i++) b[i] = Math.floor(Math.random() * 256);
  return pairCodeOf(b);
}

/** The address the gate's QR carries: the phone's half of the pair (the controller page, web/src/tv/PairPage.tsx). */
export const pairUrl = (origin: string, code: string): string => `${origin.replace(/\/+$/, '')}/tv/pair?c=${code}`;

/** A page heavy on the GPU, as the app's own [data-game] rule reads a game (styles.css): a scene or canvas, a game, or a big bundle. */
export const heavyOf = (feat: { kind?: unknown; cat?: unknown; tags?: unknown } | null | undefined, bytes?: unknown): boolean => {
  if (feat && (feat.kind === 'scene' || feat.kind === 'canvas')) return true;
  if (feat && (feat.cat === 'game' || (Array.isArray(feat.tags) && feat.tags.some((t) => t === 'game' || t === 'webgl')))) return true;
  return typeof bytes === 'number' && bytes > 2_000_000;
};

/** Where the Lounge feed's pages come from, cut to what the TV shows; anything without a page's id is let go. */
export function pagesOf(body: unknown): TvPage[] {
  const list = (body as { pages?: unknown } | null)?.pages;
  if (!Array.isArray(list)) return [];
  const out: TvPage[] = [];
  for (const raw of list as Record<string, unknown>[]) {
    const id = raw?.id;
    if (!isPageId(typeof id === 'string' ? id : null)) continue;
    const cover = raw.cover, maker = raw.maker as { name?: unknown } | null | undefined;
    out.push({
      id: id as string,
      title: String(raw.title ?? ''),
      tiffin: String(raw.tiffin ?? ''),
      color: hexOf(raw.color),
      ...(typeof cover === 'string' && (cover.startsWith('/play/') || cover.startsWith('https://')) ? { cover: API_ORIGIN + cover } : {}),
      ...(typeof maker?.name === 'string' && maker.name ? { maker: maker.name } : {}),
      ...(typeof raw.changed === 'number' ? { changed: raw.changed } : {}),
      ...(heavyOf(raw.feat as Record<string, unknown> | undefined, raw.bytes) ? { heavy: true } : {}),
    });
  }
  return out;
}

type Get = (input: string, init?: { credentials?: 'same-origin' | 'include' | 'omit'; method?: string; headers?: Record<string, string>; body?: string }) => Promise<Response>;
/** Fetch, written so this module type-checks under both the page's DOM types and the worker's (tests/tv.test.ts). */
const call: Get = (input, init) => fetch(input, init as unknown as RequestInit);
const bearer = (token: string | undefined): Record<string, string> => (token ? { authorization: 'Bearer ' + token } : {});

/** The public Lounge, as the app's own feed answers it (web/src/api.ts feed): the channels anyone may watch. */
export async function loungeFeed(get: Get = call): Promise<TvPage[]> {
  const r = await get(apiUrl('/api/tv/feed?tab=lounge'), { credentials: API_ORIGIN ? 'omit' : 'same-origin' });
  if (!r.ok) throw new Error('feed ' + r.status);
  return pagesOf(await r.json());
}

/** Mine, for a paired TV alone (its bearer token); 403 UNPAIRED before a phone claimed the code. */
export async function mineFeed(token: string, get: Get = call): Promise<TvPage[]> {
  const r = await get(apiUrl('/api/tv/feed?tab=mine'), { credentials: 'omit', headers: bearer(token) });
  if (!r.ok) throw new Error('mine ' + r.status);
  return pagesOf(await r.json());
}

// ----- the paired session (src/tv/tv.ts) -----

export interface TvSession { code: string; tv: string; token: string; frame: string }
export type TvKind = 'next' | 'prev' | 'play' | 'pause' | 'again' | 'shelf' | 'openPage' | 'reloadCurrent';
export interface TvCommand { seq: number; kind: TvKind; page?: string }
export interface TvPlaying { id: string; title: string; paused: boolean; at: number; /** The page's latest version and waiting change: another means a new revision arrived. */ rev: string }
export interface TvState { paired: boolean; user: { name: string } | null; seq: number; commands: TvCommand[]; playing: TvPlaying | null }

const KINDS: readonly string[] = ['next', 'prev', 'play', 'pause', 'again', 'shelf', 'openPage', 'reloadCurrent'];

/** The gate asks the app for a 4-digit code and a session of its own; null where the service does not answer. */
export async function tvPair(get: Get = call): Promise<TvSession | null> {
  const r = await get(apiUrl('/api/tv/pair'), { method: 'POST', credentials: API_ORIGIN ? 'omit' : 'same-origin', headers: { 'content-type': 'application/json', 'x-tiffin': '1' }, body: '{}' }).catch(() => null);
  if (!r?.ok) return null;
  const b = await r.json().catch(() => null) as Partial<TvSession> | null;
  return b && typeof b.code === 'string' && PAIR_CODE.test(b.code) && typeof b.tv === 'string' && typeof b.token === 'string' && typeof b.frame === 'string'
    ? { code: b.code, tv: b.tv, token: b.token, frame: b.frame } : null;
}

/** What the TV is: who claimed it, the commands the phone sent since `after`, and the page it says it plays. */
export async function tvState(tv: string, token: string, after = -1, get: Get = call): Promise<TvState | null> {
  const r = await get(apiUrl(`/api/tv/state?tv=${encodeURIComponent(tv)}&after=${after}`), { credentials: 'omit', headers: bearer(token) }).catch(() => null);
  if (!r?.ok) return null;
  const b = await r.json().catch(() => null) as Partial<TvState> | null;
  if (!b || typeof b.paired !== 'boolean') return null;
  const commands = Array.isArray(b.commands) ? b.commands.filter((c): c is TvCommand => !!c && typeof c.seq === 'number' && KINDS.includes(String(c.kind))) : [];
  return { paired: b.paired, user: b.user && typeof b.user.name === 'string' ? { name: b.user.name } : null, seq: typeof b.seq === 'number' ? b.seq : 0, commands, playing: b.playing ?? null };
}

/** The TV says what it plays (and whether it is paused); what it answers is the page's revision as it stands. */
export async function tvPlaying(token: string, pageId: string, paused: boolean, get: Get = call): Promise<TvPlaying | null> {
  const r = await get(apiUrl('/api/tv/playing'), { method: 'POST', credentials: 'omit', headers: { 'content-type': 'application/json', ...bearer(token) }, body: JSON.stringify({ pageId, paused }) }).catch(() => null);
  if (!r?.ok) return null;
  const b = await r.json().catch(() => null) as { playing?: TvPlaying } | null;
  return b?.playing ?? null;
}

// ----- the phone's half (/tv/pair, PairPage.tsx) -----

export interface Me { person: { name: string } | null; google: boolean; test: boolean }

/** Who is signed in on this phone, and how they may sign in. */
export async function tvMe(get: Get = call): Promise<Me | null> {
  const r = await get('/api/me', { credentials: 'same-origin' }).catch(() => null);
  if (!r?.ok) return null;
  const b = await r.json().catch(() => null) as { person?: { name?: string } | null; google?: boolean; test?: boolean } | null;
  return b ? { person: b.person ? { name: b.person.name ?? '' } : null, google: Boolean(b.google), test: Boolean(b.test) } : null;
}

export type Claimed = { ok: true; tv: string; user: { name: string } | null; playing: TvPlaying | null } | { error: string };

/** The signed-in phone binds the TV showing this code to itself. */
export async function tvClaim(c: string, get: Get = call): Promise<Claimed> {
  const r = await get('/api/tv/pair/claim', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', 'x-tiffin': '1' }, body: JSON.stringify({ c }) }).catch(() => null);
  const b = await r?.json().catch(() => null) as { ok?: boolean; tv?: string; user?: { name: string } | null; playing?: TvPlaying | null; error?: string } | null;
  if (!r || !b?.ok || typeof b.tv !== 'string') return { error: b?.error ?? (r ? 'ERROR' : 'OFFLINE') };
  return { ok: true, tv: b.tv, user: b.user ?? null, playing: b.playing ?? null };
}

/** The phone reads the TV it claimed (its own cookie): who it is, what plays, and the page's revision. */
export async function tvPhoneState(tv: string, get: Get = call): Promise<TvState | null> {
  const r = await get(`/api/tv/state?tv=${encodeURIComponent(tv)}`, { credentials: 'same-origin' }).catch(() => null);
  if (!r?.ok) return null;
  const b = await r.json().catch(() => null) as Partial<TvState> | null;
  return b && typeof b.paired === 'boolean' ? { paired: b.paired, user: b.user ?? null, seq: typeof b.seq === 'number' ? b.seq : 0, commands: [], playing: b.playing ?? null } : null;
}

/** The phone sends one remote command to its TV. */
export async function tvCommand(tv: string, kind: TvKind, page?: string, get: Get = call): Promise<boolean> {
  const r = await get('/api/tv/command', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', 'x-tiffin': '1' }, body: JSON.stringify({ tv, kind, ...(page ? { page } : {}) }) }).catch(() => null);
  return Boolean(r?.ok);
}

/** The phone's Mine list: the works it may send to the TV in one tap. */
export async function mineForPhone(get: Get = call): Promise<TvPage[]> {
  const r = await get('/api/tv/feed?tab=mine', { credentials: 'same-origin' }).catch(() => null);
  return r?.ok ? pagesOf(await r.json()) : [];
}

export type AskLite = { id: string; words: string; state: 'waiting' | 'taken' | 'done' | 'failed' | 'stopped'; said?: string; made?: { page: string; version: number | null; change?: string; check?: string }; for?: string; at: number };

/** An @agent ask on the page the TV is playing, as the app's own Ask line leaves it (src/ask/asks.ts). */
export async function tvAsk(page: string, words: string, get: Get = call): Promise<{ ask: AskLite } | { error: string }> {
  const r = await get(`/api/pages/${page}/asks`, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', 'x-tiffin': '1' }, body: JSON.stringify({ words }) }).catch(() => null);
  const b = await r?.json().catch(() => null) as { ask?: AskLite; error?: string } | null;
  return b?.ask ? { ask: b.ask } : { error: b?.error ?? 'OFFLINE' };
}

/** What has been asked on a page, newest first, and what came of it. */
export async function tvAsks(page: string, get: Get = call): Promise<AskLite[]> {
  const r = await get(`/api/pages/${page}/asks`, { credentials: 'same-origin' }).catch(() => null);
  if (!r?.ok) return [];
  const b = await r.json().catch(() => null) as { mine?: AskLite[] } | null;
  return Array.isArray(b?.mine) ? b.mine : [];
}

export type Opened = { page: TvPage } | { closed: Closed };

/** A page named by the address (`/tv?p=<id>&k=<key>`), or why it does not open: the app's own rule (web/src/arrive.ts). */
export async function arrival(id: string, key: string | null, get: Get = call, waits?: readonly number[]): Promise<Opened> {
  return (await untilSaid(() => answerOf(id, key, get), waits)) ?? { closed: 'unanswered' };
}
async function answerOf(id: string, key: string | null, get: Get): Promise<Opened | null> {
  const r = await get(apiUrl('/api/pages/' + encodeURIComponent(id) + (key ? '?k=' + encodeURIComponent(key) : '')), { credentials: API_ORIGIN ? 'omit' : 'same-origin' }).catch(() => null);
  if (!r) return null;
  if (r.status === 403) return { closed: 'private' };
  if (r.status === 404) return { closed: 'missing' };
  if (!r.ok) return null;
  const body = await r.json().catch(() => null) as { look?: { title?: unknown; tiffin?: unknown; color?: unknown }; own?: { title?: unknown; tiffin?: unknown; color?: unknown }; updatedAt?: unknown } | null;
  const look = body?.own ?? body?.look;
  if (!look) return null;
  return {
    page: {
      id,
      title: String(look.title ?? ''),
      tiffin: String(look.tiffin ?? ''),
      color: hexOf(look.color),
      ...(typeof body?.updatedAt === 'number' ? { changed: body.updatedAt } : {}),
      ...(key ? { key } : {}),
    },
  };
}

/** The page's address on stage: the app's own play route, its safe box told, `tv=1` as a TV hint; a paired TV adds its frame key. */
export function playSrc(p: TvPage, frame?: string | null): string {
  const q = [`tfsafe=${safeQuery()}`, ...(p.changed ? [`v=${p.changed}`] : []), ...(p.key ? [`k=${encodeURIComponent(p.key)}`] : []), ...(frame ? [`tvk=${encodeURIComponent(frame)}`] : []), 'tv=1'];
  return apiUrl(`/play/${p.id}?${q.join('&')}`);
}

/** Seconds as a clock on the HUD: `1:58`. */
export const clock = (s: number): string => {
  const t = Math.max(0, Math.floor(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

/** How far through the work the HUD's bar stands: its own reported time where it reports one, else the channel's place. */
export const progressOf = (time: { t: number; d: number } | null, index: number, total: number): number => {
  if (time && time.d > 0) return Math.max(0, Math.min(100, (time.t / time.d) * 100));
  return total > 0 ? Math.max(0, Math.min(100, ((index + 1) / total) * 100)) : 0;
};

/** Cards on a shelf row: two on a set standing upright (1080×1920), four lying down (1920×1080). */
export const colsFor = (w: number, h: number): number => (w < h ? 2 : 4);

/** The one line under the phone controller's header for an ask: what the stage says of it, in short. */
export function askStatus(a: AskLite): string {
  if (a.state === 'waiting') return '에이전트에게 전달됨 · 기다리는 중';
  if (a.state === 'taken') return '에이전트가 작업 중';
  if (a.state === 'done') return a.said ? `도착: ${a.said}` : '수정본이 도착했어요';
  if (a.state === 'failed') return a.said ? `실패: ${a.said}` : '에이전트가 하지 못했어요';
  return '멈춤';
}
