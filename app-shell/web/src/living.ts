/*
 * Living (hermes.tiffin.club alone, CONTEXT.md): the pages a person keeps an eye on, apart from the Lounge's feed and from
 * Mine's shelves. Each says one thing, the line of its last change; one changed since they last looked stands out until
 * they look at it. The server keeps which pages and how far each was seen (`/api/subscriptions`); the screen moves first. DOM-free.
 */

/** One page as `/api/subscriptions` and its delta give it. */
export interface LivingItem {
  id: string; title: string; tr: string; tiffin: string; color: string; cover?: string | null;
  kind: 'pin' | 'subscribe'; at: number; muted: boolean;
  updated_at: number; changed_at: number | null; change_id: number | null; changelog_line: string; version: number | null;
  unread: boolean; unread_changes: number; /** The page's address, with its key where only a link opens it. */ link?: string | null;
}
export interface LivingAnswer { at: number; cursor: number | null; items: LivingItem[]; removed: { id: string; removed_at: number }[] }

/** How far this device has seen each page: ahead of the server until its answer catches up. */
export type SeenTo = Readonly<Record<string, number>>;

/** Changed since the person last looked: the server's word, unless they have looked since on this device. */
export const isFresh = (i: LivingItem, seen: SeenTo): boolean => i.unread && !i.muted && (i.change_id ?? 0) > (seen[i.id] ?? 0);

/** What changed, laid over what is known: a page changed takes its new line in its place, a new one joins, one let go leaves. */
export function fold(items: readonly LivingItem[], d: Pick<LivingAnswer, 'items' | 'removed'>): LivingItem[] {
  const next = new Map(d.items.map((i) => [i.id, i])), known = new Set(items.map((i) => i.id));
  const gone = new Set(d.removed.filter((r) => !next.has(r.id)).map((r) => r.id));
  return [...items.filter((i) => !gone.has(i.id)).map((i) => next.get(i.id) ?? i), ...d.items.filter((i) => !known.has(i.id))];
}

/** The order they are read in: what changed first, then by when each last changed. Taken once a look, so nothing moves under a finger. */
export function orderOf(items: readonly LivingItem[], seen: SeenTo): string[] {
  const rank = (i: LivingItem): number => (i.muted ? 2 : isFresh(i, seen) ? 0 : 1);
  return [...items].sort((a, b) => rank(a) - rank(b) || b.updated_at - a.updated_at).map((i) => i.id);
}

/** The items in an order taken before; one that came since stands at its end. */
export function inOrder(items: readonly LivingItem[], order: readonly string[]): LivingItem[] {
  const at = new Map(order.map((id, i) => [id, i]));
  return [...items].sort((a, b) => (at.get(a.id) ?? order.length) - (at.get(b.id) ?? order.length));
}

/** The key a page's address carries, for a page only its link opens. */
export function keyIn(link?: string | null): string | undefined {
  try { return (link && new URL(link).searchParams.get('k')) || undefined; } catch { return undefined; }
}

/** The page as the stage plays it: `changed` names its version, so a phone never plays its copy of the old one (inplace.ts versionOf). */
export const pageOf = (i: LivingItem) => {
  const key = keyIn(i.link);
  return { id: i.id, title: i.title, tiffin: i.tiffin, tr: i.tr, color: i.color, likes: 0, changed: i.updated_at, ...(i.cover ? { cover: i.cover } : {}), ...(key ? { key } : {}) };
};

/** How long ago, as short as it reads. */
export function ago(at: number, now = Date.now()): string {
  const s = Math.max(0, (now - at) / 1000);
  return s < 60 ? 'now' : s < 3600 ? `${Math.floor(s / 60)}m` : s < 86400 ? `${Math.floor(s / 3600)}h` : `${Math.floor(s / 86400)}d`;
}

/**
 * A change's line on screen. What an agent or a person said of it stands as they said it; the words the server keeps for a
 * change nobody described (src/page/changes.ts LINES, in Korean) are said in the app's own language, with no version of ours
 * or name of a page's own data in them.
 */
const PLAIN: [RegExp, string][] = [[/^처음 올라감(?: — .*)?$/, 'Uploaded'], [/^(?:내용 수정(?: — 판 \d+)?|변경)$/, 'Changed'], [/^데이터 수정(?: — .*)?$/, 'New data'], [/^자동 갱신(?: — .*)?$/, 'Refreshed'],
  [/^판 (\d+)로 되돌림$/, 'Back to version $1'], [/^데이터 되돌림$/, 'Data brought back'], [/^tiffin이 다듬음$/, 'Made better by tiffin']];
export const lineOf = (line: string): string => { const p = PLAIN.find(([k]) => k.test(line)); return p ? line.replace(p[0], p[1]) : line; };
