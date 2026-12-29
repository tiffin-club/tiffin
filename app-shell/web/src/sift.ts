/*
 * Finding one of hundreds in Mine: what is known of each work of theirs, the ways it is ordered and narrowed by, and which are
 * left. A work is one here, whatever versions it has: its numbers are those of all of it.
 */
import { modelsOf } from './models.js';

/* Its own shapes, not api.ts's: the worker's tsc reads this through its test and has no DOM fetch. */
interface CoverIn { id: string; own: boolean; latest: number; versions?: number; line?: { id: string; lounge?: true }[]; yours?: true; madeWith?: { models: string[]; thinking: (string | null)[] }; has?: string[] }
interface PageIn { id: string; /** Its link is open. */ key?: string; likes: number; views?: number; remixes?: number; comments?: number }

export const KINDS = ['sound', 'touch', 'film', 'solid', 'camera'] as const;
export type By = 'new' | 'loved' | 'played' | 'spun' | 'long';
/** What a work is narrowed by: one of each way to ask, and every one asked for holds. */
export interface Sifted { by: By; need: string[]; see: string[]; made: string[]; has: string[] }
export const GROUPS = ['need', 'see', 'made', 'has'] as const;
export type Group = (typeof GROUPS)[number];
export const CLEAR: Sifted = { by: 'new', need: [], see: [], made: [], has: [] };
export interface Fact<C = CoverIn> { c: C; loved: number; played: number; spun: number; long: number; need: string[]; see: string[]; made: string[]; has: string[] }

export const NAMES: Record<string, string> = { new: 'Recent', loved: 'Loved', played: 'Played', spun: 'Spin-offs', long: 'Versions', look: 'Your look', talk: 'Comments', all: 'Everyone', link: 'Link', me: 'Only you', sound: 'Sound', touch: 'Touch', film: 'Film', solid: '3D', camera: 'Camera' };
/** A model under its picture: Claude goes without saying beside its mark. */
export const nameOfWay = (v: string): string => NAMES[v] ?? v.replace(/^Claude (?=\w)/, '');

/** What is known of each of their own works, the latest changed first. */
export function factsOf<C extends CoverIn>(covers: readonly C[], own: readonly PageIn[]): Fact<C>[] {
  const by = new Map(own.map((p) => [p.id, p]));
  return covers.filter((c) => c.own).sort((a, b) => b.latest - a.latest).map((c) => {
    const pages = [...new Set([c.id, ...(c.line ?? []).map((p) => p.id)])].flatMap((id) => by.get(id) ?? []), sum = (of: (p: PageIn) => number | undefined): number => pages.reduce((n, p) => n + (of(p) ?? 0), 0), made = modelsOf(c.madeWith)[0];
    return { c, loved: sum((p) => p.likes), played: sum((p) => p.views), spun: sum((p) => p.remixes), long: Math.max(c.versions ?? 1, c.line?.length ?? 1),
      need: [...(c.yours ? ['look'] : []), ...(sum((p) => p.comments) ? ['talk'] : [])], see: [(c.line ?? []).some((p) => p.lounge) ? 'all' : pages.some((p) => p.key) ? 'link' : 'me'], made: made ? [made.name] : [], has: [...(c.has ?? [])] };
  });
}
/** Whether it is one of those asked for; the groups in `but` are left out, so that their own choices can be counted. */
export const fits = (x: Fact<unknown>, f: Sifted, ...but: Group[]): boolean => GROUPS.every((g) => but.includes(g) || !f[g].length || f[g].some((v) => x[g].includes(v)));
export const ordered = <C>(l: readonly Fact<C>[], by: By): Fact<C>[] => (by === 'new' ? [...l] : [...l].sort((a, b) => b[by] - a[by]));
/** Everything asked for, in the order it stands in a title. */
export const askedFor = (f: Sifted): string[] => [...(f.by === 'new' ? [] : [f.by]), ...GROUPS.flatMap((g) => f[g])];
/** The models their works were made with, the most used first. */
export function modelsIn(l: readonly Fact<unknown>[]): string[] {
  const n = new Map<string, number>();
  for (const x of l) for (const m of x.made) n.set(m, (n.get(m) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([m]) => m);
}
/** Of the groups of one way to ask, the one choice that is in the frame, or none. */
export const only = (f: Sifted, of: readonly Group[], g?: Group, v?: string): Sifted => ({ ...f, ...Object.fromEntries(of.map((x) => [x, x === g && v ? [v] : []])) });
export const works = (n: number): string => `${n.toLocaleString('en')} work${n === 1 ? '' : 's'}`;
/** The month something last changed in, by name; its year too where it is not the newest one's. */
export const monthOf = (at: number, newest: number): string => new Date(at).toLocaleString('en', { month: 'long', ...(new Date(at).getFullYear() === new Date(newest).getFullYear() ? {} : { year: 'numeric' }) });
