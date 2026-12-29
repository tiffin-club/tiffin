import type { Ask } from './asking.js';
import { nameOf } from './madeby.js';

/* What comes back to a person, as the hem of the cloth says it (News.tsx): who, and what it says. */
export type NewsKind = 'made' | 'changed' | 'asks';
export interface NewsItem {
  /** The work it is about: one line a work. */ work: string; /** Every page of it: with one of them on stage it has been looked at. */ on: string[];
  kind: NewsKind; say: string; said: string; title: string; color: string; cover?: string; who?: { name: string; picture: string }; app?: string;
  /** To the work, and with `change` to the line that says what to change. */ go: (change: boolean) => void; /** Looked at, and not opened. */ seen: () => void;
}
/** Null for what is no news, or is said as a passing notice. */
export function newsOf(a: Ask): Pick<NewsItem, 'kind' | 'say' | 'said'> | null {
  const ai = a.app ? nameOf(a.app) : 'Your AI', said = a.said ?? a.words;
  if (a.state === 'taken' && a.asking) return { kind: 'asks', say: `${ai} asks`, said: a.asking.said };
  if (a.state === 'failed') return { kind: 'asks', say: `${ai} stopped`, said };
  if (a.state !== 'done' || a.to?.liked) return null;
  return a.by ? { kind: 'made', say: `${a.by.name} made one from yours`, said } : { kind: 'changed', say: `${ai} changed it`, said };
}
export const inFront = <T extends { work: string }>(l: readonly T[], x: T): T[] => [x, ...l.filter((q) => q.work !== x.work)];
