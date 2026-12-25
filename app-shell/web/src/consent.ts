/*
 * What a person let a page have of the phone, page by page. A yes is for the page as it was when they said it: a new version
 * asks again. A yes to where they are is kept on this device; any other yes, and every no, lasts till the app is closed.
 */
export type Asked = 'near' | 'exact' | 'camera' | 'mic';
/** The page that asks: `v` is the version its frame plays; without one nothing is kept past the app. */
export type Who = { id: string; v: string | null };
type Kept = Record<string, { v: string; yes: string[] }>;

const KEPT: readonly string[] = ['near', 'exact'], KEY = 'tiffin.may', SAID = new Map<string, boolean>();

export interface Answers { said(who: Who, of: Asked): boolean | undefined; say(who: Who, of: Asked, yes: boolean): void }
export function answers(store: () => Pick<Storage, 'getItem' | 'setItem'>, said: Map<string, boolean> = SAID): Answers {
  const read = (): Kept => { try { const k: unknown = JSON.parse(store().getItem(KEY) ?? '{}'); return k && typeof k === 'object' ? k as Kept : {}; } catch { return {}; } };
  const name = (who: Who, of: string): string => `${who.id}@${who.v ?? ''}:${of}`;
  const one = (who: Who, of: string): boolean | undefined => {
    const now = said.get(name(who, of)); if (now !== undefined) return now;
    const kept = read()[who.id];
    return who.v !== null && kept?.v === who.v && Array.isArray(kept.yes) && kept.yes.includes(of) ? true : undefined;
  };
  return {
    // Whoever may know the very spot may know the part of town.
    said: (who, of) => (of === 'near' && one(who, 'exact') ? true : one(who, of)),
    say(who, of, yes) {
      // A no to one is a no to what holds it too: the spot is not told where the part of town may not be.
      const all = !yes && of === 'near' ? ['near', 'exact'] : [of];
      for (const x of all) said.set(name(who, x), yes);
      if (who.v === null) return;
      const kept = read(), was = kept[who.id], had = (was?.v === who.v && Array.isArray(was.yes) ? was.yes : []).filter((x) => !all.includes(x));
      const now = yes && KEPT.includes(of) ? [...had, of] : had;
      if (now.length) kept[who.id] = { v: who.v, yes: now }; else delete kept[who.id];
      try { store().setItem(KEY, JSON.stringify(kept)); } catch { /* kept till the app is closed */ }
    },
  };
}
