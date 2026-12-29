/*
 * The kinds the Lounge is gone into by (web/src/Drawer.tsx). What a work is, is what the one who put it up and their AI said of it: its
 * tags, how many slides it has, the open source it lists. Nothing here opens a work, reads its words or guesses, and its category
 * (tags.ts), which may have been read from its title, is not asked.
 */
export const KINDS = { vfx: 'VFX', games: 'Games', architecture: 'Architecture', motion: 'Motion graphics', carousels: 'Carousels', opensource: 'Open source' } as const;
export type Kind = keyof typeof KINDS;
export const isKind = (v: unknown): v is Kind => typeof v === 'string' && Object.hasOwn(KINDS, v);

/** A tag is a kind's whole or not at all: "software architecture" is no building. */
const SAID: [Kind, RegExp][] = [
  ['vfx', /^(vfx|visual effects?|시각 ?효과)$/],
  ['games', /^((2d|3d|web|browser|video|arcade|puzzle|racing|driving|card|board|word) )?games?$|^게임$/],
  ['architecture', /^(architecture|건축)$/],
  ['motion', /^(motion (graphics?|design)|모션 ?(그래픽스?|디자인))$/],
];
export function kindsOf(of: { tags?: readonly string[]; slides?: boolean; sources?: boolean }): Kind[] {
  const tags = (of.tags ?? []).map((t) => t.normalize('NFKC').toLowerCase().replace(/[-_\s]+/g, ' ').trim());
  return [...SAID.filter(([, re]) => tags.some((t) => re.test(t))).map(([k]) => k), ...(of.slides ? ['carousels' as const] : []), ...(of.sources ? ['opensource' as const] : [])];
}

/** A work's picture, as a row of the drawer shows it. */
export interface Face { id: string; title: string; color: string; cover?: string; slides?: { n: number; w: number; h: number; v: number } }
export interface Drawer { /** The kinds that hold a work, in the order kept here, each with three of its own. */ kinds: { id: Kind; of: Face[] }[]; /** The projects most of the Lounge's works stand on. */ libs: { url: string; name: string }[]; /** Those followed first, then the makers of the latest works; each by a work of theirs. */ people: { page: string; name: string; picture: string }[] }

const FAN = 3;
/** Three to each kind, no work twice while another is there. */
export function fansOf<T extends { id: string; kinds?: readonly Kind[] }>(works: readonly T[]): { id: Kind; of: T[] }[] {
  const used = new Set<string>();
  return (Object.keys(KINDS) as Kind[]).flatMap((id) => {
    const all = works.filter((w) => w.kinds?.includes(id)), of = [...new Set([...all.filter((w) => !used.has(w.id)), ...all])].slice(0, FAN);
    of.forEach((w) => used.add(w.id));
    return of.length ? [{ id, of }] : [];
  });
}
