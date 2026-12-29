/*
 * A change that waits for its owner's word is the front of its work in their Mine: what they see there is what they have to say yes or no
 * to, with the version everyone still plays behind it. Told to the owner alone; anyone else is given the work as it plays.
 */
import { rowOf, type PageEnv } from './bundle.js';
import type { Cover } from './chapters.js';
import { waitsFor, type Kept } from './confirm.js';

type Env = Required<Pick<PageEnv, 'DB' | 'R2'>> & PageEnv;
/** Most works of a Mine whose change is read; the rest say that one waits, and show it when they are opened. */
export const FRONTS = 24;

/** The cover as its owner is shown it while `k` waits. */
export function fronted(c: Cover, k: Pick<Kept, 'picture' | 'said' | 'at'>): Cover {
  const was = { color: c.color, ...(c.cover ? { cover: c.cover } : {}) }, one = c.count < 2 || c.lined, front = k.picture ? { cover: k.picture } : {};
  const { words: _, ...rest } = c, face = <T extends { id: string }>(f: T): T => (f.id === c.id ? { ...f, ...front } : f);
  return { ...rest, ...front, ...(k.said ? { words: k.said } : {}), waits: { at: k.at ?? c.latest, ...(k.picture ? { picture: k.picture } : {}), ...(k.said ? { said: k.said } : {}), plays: c.cover ?? null }, faces: c.faces.map(face), line: c.line.map(face),
    ...(one ? { lined: true as const, versions: (c.versions ?? 1) + 1, was: [was, ...(c.was ?? [])].slice(0, 4) } : {}) };
}
export async function waitingFirst(env: Env, covers: Cover[], place: string): Promise<Cover[]> {
  const due = covers.filter((c) => c.own && c.line.some((p) => p.id === c.id && p.yours)).sort((a, b) => b.latest - a.latest).slice(0, FRONTS);
  const got = new Map(await Promise.all(due.map(async (c) => { const row = await rowOf(env.DB, c.id, place); return [c.id, row && await waitsFor(env, row).catch(() => null)] as const; })));
  return covers.map((c) => { const k = got.get(c.id); return k ? fronted(c, k) : c; });
}
