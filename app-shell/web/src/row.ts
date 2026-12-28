import { tiffinOf, workOf, type Chapter, type Magazine } from './magazine.js';

/*
 * The works the reel goes along, up and down, from wherever it was opened: the Lounge without its end, or a list's works as they stood
 * there (Mine, a person's page, the index). A series lies in it as one work, the one this person stopped at; opened from its card, or
 * from its line on the work's screen, all of it lies in its place and the works around it go on past its ends. No DOM here.
 */

/** A list's works, each itself. */
export const rowOf = <P extends Chapter>(works: readonly P[]): Magazine<P>[] => works.map((p) => ({ key: p.id, tr: tiffinOf(p), chapters: [p], at: 0 }));

/** The series gone through: where it lies, and the one of it that stood there. */
export type Through = { key: string; on: string };
const PART = '\n';
/** The card a place in the reel belongs to: a part of a series goes back into its one card. */
export const cardOf = (key: string): string => key.split(PART)[0]!;

/** The row with a series laid out where its card was. The one that stood there keeps its key, so the reel stays on it. */
export function throughRun<P extends Chapter>(row: Magazine<P>[], run: Through | null, parts: readonly P[]): Magazine<P>[] {
  const i = run ? row.findIndex((m) => m.key === run.key) : -1;
  if (!run || i < 0 || parts.length < 2) return row;
  const ids = new Set(parts.map((p) => p.id)), alone = (m: Magazine<P>): boolean => m.key !== m.chapters[0]?.id || !ids.has(m.key);
  return [...row.slice(0, i).filter(alone), ...parts.map((p, at) => ({ key: p.id === run.on ? run.key : run.key + PART + p.id, tr: row[i]!.tr, chapters: [...parts], at })), ...row.slice(i + 1).filter(alone)];
}

/** A series: a tiffin of several works that go on from one another. One work and what was made of it is no series. */
export function runIn<P extends Chapter>(parts: readonly P[]): readonly P[] {
  const lines = new Set(parts.map((p) => p.pile?.root ?? p.id));
  return lines.size > 1 ? parts : [];
}

/** Where the person stopped in a series is where its card stands. */
export const stoppedAt = <P extends Chapter>(mags: Magazine<P>[], stops: ReadonlyMap<string, string>): Magazine<P>[] => mags.map((m) => {
  const id = stops.get(m.tr), at = id && workOf(m).id !== id ? m.chapters.findIndex((c) => c.id === id) : -1;
  return at < 0 ? m : { ...m, at };
});

/** The key a part of the series has while it is gone through. */
export const partKey = (run: Through, id: string): string => (id === run.on ? run.key : run.key + PART + id);
