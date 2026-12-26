/*
 * What Tiffin TV reads and how it lays out a set: the overscan-safe box (5% on each side, in the screen's own units, so a
 * portrait set on a rotating stand gets it as rightly as a landscape one), the address it was opened at, the Lounge feed,
 * a page asked for by its link, and the pairing code on the gate. DOM-free but for fetch, so it is tested in Node.
 */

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

/** The address the gate's QR carries: the phone's half of the pair (Step 2's page, served under the same TV shell). */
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
      ...(typeof cover === 'string' && (cover.startsWith('/play/') || cover.startsWith('https://')) ? { cover } : {}),
      ...(typeof maker?.name === 'string' && maker.name ? { maker: maker.name } : {}),
      ...(typeof raw.changed === 'number' ? { changed: raw.changed } : {}),
      ...(heavyOf(raw.feat as Record<string, unknown> | undefined, raw.bytes) ? { heavy: true } : {}),
    });
  }
  return out;
}

type Get = (input: string, init?: { credentials?: 'same-origin' | 'include' | 'omit' }) => Promise<Response>;
/** Same-origin fetch, written so this module type-checks under both the page's DOM types and the worker's (tests/tv.test.ts). */
const sameOrigin: Get = (input, init) => fetch(input, init as unknown as RequestInit);

/** The public Lounge, as the app's own feed answers it (web/src/api.ts feed): the channels anyone may watch. */
export async function loungeFeed(get: Get = sameOrigin): Promise<TvPage[]> {
  const r = await get('/api/feed?tab=lounge', { credentials: 'same-origin' });
  if (!r.ok) throw new Error('feed ' + r.status);
  return pagesOf(await r.json());
}

export type Opened = { page: TvPage } | { closed: 'private' | 'missing' };

/** A page named by the address (`/tv?p=<id>&k=<key>`), or why it does not open: the app's own rule (web/src/arrive.ts). */
export async function arrival(id: string, key: string | null, get: Get = sameOrigin): Promise<Opened | null> {
  const r = await get('/api/pages/' + encodeURIComponent(id) + (key ? '?k=' + encodeURIComponent(key) : ''), { credentials: 'same-origin' }).catch(() => null);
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

/** The page's address on stage: the app's own play route, its safe box told, `tv=1` as a TV hint. */
export function playSrc(p: TvPage): string {
  const q = [`tfsafe=${safeQuery()}`, ...(p.changed ? [`v=${p.changed}`] : []), ...(p.key ? [`k=${encodeURIComponent(p.key)}`] : []), 'tv=1'];
  return `/play/${p.id}?${q.join('&')}`;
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
