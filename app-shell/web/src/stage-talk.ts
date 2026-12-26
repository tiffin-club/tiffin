import { sayOf, type Moved } from './living.js';

/*
 * What is said over a page playing in Focus (StageTalk.tsx): the last few words between the person and Hermes about this one
 * page, with what each of them came to in it, and what last moved it. Not its history: that is in its Details (More.tsx).
 * DOM-free, and its shapes are its own: api.ts reads the browser's.
 */
type Change = { id: number; at: number; by: string; via: string; version: number | null; data_sha: string | null; line: string; moved?: readonly Moved[] | null };
type Version = { version: number; at: number; change_id?: number | null };
type Made = { id: string; title: string; color: string; tiffin: string };
type Line = { n: number; who: string; text: string; at: number; thread?: string | null; next?: string[]; page?: Made };
/** What brings a page back to where it was after a change. */
export type Way = { version: number } | { data_sha: string };

/** One thing said or done, oldest first. `now`: it is what plays, and `way` undoes it; else `way` brings it back. */
export type Beat = { key: string; at: number } & (
  | { is: 'ask'; text: string }
  | { is: 'words'; text: string; next: string[]; made: Made | null }
  | { is: 'change'; text: string; by: string; /** Worth asking Hermes about: nobody in this talk did it. */ why: boolean; now: boolean; way: Way | null });

/** How long what was said stays: the talk is about the page as it is now. */
export const TALK_MS = 24 * 3600_000;
/** How long an ask outlives the next thing that moves the page. */
const FRESH_MS = 15 * 60_000;
/** The asks shown, each with what came of it. */
export const ASKS = 2;

const own = (by: string): boolean => !['person', 'pipe', 'tiffin', 'worker'].includes(by);

/** An agent has worked on it since it was made. */
export const workedOn = (changes: readonly { by: string }[]): boolean => changes.some((c) => own(c.by));

/** A change in words. One brought back says which change it took away, where that is what it did. */
function wordsOf(c: Change, i: number, all: readonly Change[]): string {
  const said = sayOf(c.line, c.moved), to = c.via === 'restore' ? Number(/^판 (\d+)로 되돌림$/.exec(c.line)?.[1]) : NaN;
  if (!to) return said;
  const before = all[i + 1], was = all.slice(i + 2).find((x) => x.version !== null), at = all.find((x) => x.version === to);
  if (before && before.via !== 'restore' && was?.version === to) return `“${sayOf(before.line, before.moved)}” undone`;
  return at && at.via !== 'restore' ? `Back to “${sayOf(at.line, at.moved)}”` : said;
}

/** The changes as they will stand once `way` is taken: said as the finger lifts, while the server does it. */
export const withBack = (changes: readonly Change[], way: Way, now = Date.now()): Change[] => {
  const top = changes[0]; if (!top) return [];
  return [{ id: top.id + 1, at: Math.max(now, top.at + 1), by: 'person', via: 'restore', version: null, data_sha: null, line: 'version' in way ? `판 ${way.version}로 되돌림` : '데이터 되돌림' }, ...changes];
};

/** The talk over a page, from its lines and its changes (newest first, as the server gives them). */
export function talkOf(lines: readonly Line[], page: string, changes: readonly Change[], versions: readonly Version[], now = Date.now()): Beat[] {
  const kept = new Set(versions.map((v) => v.version));
  const wayTo = (c: Change): Way | null => (c.version !== null ? (kept.has(c.version) ? { version: c.version } : null) : c.data_sha ? { data_sha: c.data_sha } : null);
  // Behind what plays: the change before it, or a version from before changes were kept.
  const top = changes[0], old = versions.filter((v) => v.version !== top?.version).sort((a, b) => b.version - a.version)[0];
  const back = changes.slice(1).map(wayTo).find((w) => w !== null) ?? (old && top ? { version: old.version } : null);
  // Something else has moved the page since, and the asks before it are old: the talk begins at that.
  const since = top && !own(top.by) && top.via !== 'restore' ? top.at : 0;
  const here = lines.filter((l) => l.thread === page && now - l.at < TALK_MS && (l.at >= since || now - l.at < FRESH_MS)).sort((a, b) => a.n - b.n);
  const from = here.filter((l) => l.who === 'me').slice(-ASKS)[0]?.at ?? Infinity;
  const beats: Beat[] = [
    ...here.filter((l) => l.at >= from).flatMap((l): Beat[] => (l.who === 'me' ? [{ key: 'l' + l.n, at: l.at, is: 'ask', text: l.text }]
      : l.text || l.page ? [{ key: 'l' + l.n, at: l.at, is: 'words', text: l.text, next: l.next ?? [], made: l.page && l.page.id !== page ? l.page : null }] : [])),
    // What an agent did to the page stands where it was asked; of all the rest, only what plays now.
    ...changes.flatMap((c, i): Beat[] => (i === 0 || (own(c.by) && c.at >= from) ? [{ key: c.via === 'restore' && changes[i + 1] ? 'b' + changes[i + 1]!.id : 'c' + c.id, at: c.at, is: 'change', text: wordsOf(c, i, changes), by: c.by, why: i === 0 && !own(c.by) && c.via !== 'restore', now: i === 0, way: i === 0 ? back : c.via === 'restore' ? null : wayTo(c) }] : [])),
  ];
  beats.sort((a, b) => a.at - b.at || a.key.localeCompare(b.key));
  // One way to one place: a change that only brought another back leads nowhere of its own; after an undo, the line that was undone brings it back; else what plays is what is undone.
  const same = (a: Way | null, b: Way | null): boolean => JSON.stringify(a) === JSON.stringify(b), last = beats.find((b) => b.is === 'change' && b.now);
  return beats.map((b) => {
    if (b.is !== 'change' || !b.way || last?.is !== 'change') return b;
    const twice = b === last ? top!.via === 'restore' && beats.some((o) => o !== b && o.is === 'change' && same(o.way, b.way)) : top!.via !== 'restore' && same(b.way, last.way);
    return twice ? { ...b, way: null } : b;
  });
}

/** The person's last words, where nothing has come of them yet. */
export function waitingOn(beats: readonly Beat[]): { text: string; at: number } | null {
  const i = beats.map((b) => b.is).lastIndexOf('ask'), ask = beats[i];
  return ask?.is === 'ask' && !beats.slice(i + 1).some((b) => b.is === 'words' || (b.is === 'change' && own(b.by))) ? { text: ask.text, at: ask.at } : null;
}

/** How a page is kept (GET /api/pages/:id/maintainer), of which this reads only what a person is told. */
export interface Kept { mode: 'keep' | 'agent' | 'both' | 'paused' | null; trigger?: string; every_s?: number; state?: string; keep: { host: string; every?: number } | null }
const span = (s: number): string => { const h = Math.round(s / 3600); return h < 1 ? `every ${Math.max(1, Math.round(s / 60))} minutes` : h === 1 ? 'every hour' : h % 168 === 0 ? (h === 168 ? 'every week' : `every ${h / 168} weeks`) : h % 24 === 0 ? (h === 24 ? 'every day' : `every ${h / 24} days`) : `every ${h} hours`; };

/** Why the page is alive, in one line: where its data comes from, and when its agent comes to it. */
export function howOf(k: Kept): string {
  if (k.mode === 'paused') return 'Resting until you say so';
  const fed = k.keep && k.mode !== 'agent' ? `${k.keep.every ? 'Live' : 'Kept up'} from ${k.keep.host}` : '';
  const comes = k.mode !== 'agent' && k.mode !== 'both' ? '' : k.state === 'breaker' ? 'Hermes stopped updating it' : k.trigger === 'schedule' ? `Hermes updates it ${span(k.every_s ?? 86_400)}` : k.trigger === 'source_changed' ? 'Hermes updates it when its source moves' : '';
  return [fed, comes].filter(Boolean).join('. ') || 'Changes when you ask';
}
